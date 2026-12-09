#!/usr/bin/env python3
"""Fine-tune dan benchmark model pretrained Hugging Face Indonesia
pada held-out test set terpisah (termasuk uji kasus 'Pesan Flanel Oversize')."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_class_weight
from torch.utils.data import DataLoader, Dataset
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    get_linear_schedule_with_warmup,
)

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.text_normalization import normalize_indonesian_text

TRAIN_PATH = ROOT_DIR / "data" / "intent_dataset.csv"
TEST_PATH = ROOT_DIR / "data" / "intent_test.csv"
ARTIFACTS_DIR = ROOT_DIR / "artifacts"
CANDIDATES_DIR = ARTIFACTS_DIR / "candidates"

CANDIDATE_MODELS = [
    {
        "slug": "indobertweet-base-uncased",
        "hf_id": "indolem/indobertweet-base-uncased",
        "lr": 3e-5,
        "epochs": 6,
        "use_slang_norm": False,
        "notes": "Indonesian social-media & slang pretrained BERT (prioritas pertama).",
    },
    {
        "slug": "indobert-base-p1",
        "hf_id": "indobenchmark/indobert-base-p1",
        "lr": 3e-5,
        "epochs": 6,
        "use_slang_norm": True,
        "notes": "IndoNLU BERT-Base pretrained pada corpus Indo4B (~3.6B kata).",
    },
    {
        "slug": "indobert-lite-base-p1",
        "hf_id": "indobenchmark/indobert-lite-base-p1",
        "lr": 5e-5,
        "epochs": 8,
        "use_slang_norm": True,
        "notes": "ALBERT-style lightweight (~12M params) hemat disk/RAM untuk HF Spaces.",
    },
    {
        "slug": "distilbert-base-indonesian",
        "hf_id": "cahya/distilbert-base-indonesian",
        "lr": 4e-5,
        "epochs": 6,
        "use_slang_norm": True,
        "notes": "DistilBERT Indonesia (~66M params) untuk inferensi CPU lebih cepat.",
    },
]


class IntentTextDataset(Dataset):
    def __init__(self, texts: list[str], labels: list[int], tokenizer, max_len: int = 48):
        self.encodings = tokenizer(
            texts,
            truncation=True,
            padding="max_length",
            max_length=max_len,
            return_tensors="pt",
        )
        self.labels = torch.tensor(labels, dtype=torch.long)

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, idx: int) -> dict[str, torch.Tensor]:
        return {
            "input_ids": self.encodings["input_ids"][idx],
            "attention_mask": self.encodings["attention_mask"][idx],
            "labels": self.labels[idx],
        }


def set_seed(seed: int = 42) -> None:
    np.random.seed(seed)
    torch.manual_seed(seed)


def prepare_text(text: str, use_slang_norm: bool) -> str:
    if use_slang_norm:
        return normalize_indonesian_text(text)
    return text.strip().lower()


def fine_tune_and_evaluate(
    spec: dict,
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    label2id: dict[str, int],
    id2label: dict[int, str],
) -> dict:
    hf_id = spec["hf_id"]
    slug = spec["slug"]
    out_dir = CANDIDATES_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"\n>>> Benchmarking & Fine-tuning: {hf_id} (slang_norm={spec['use_slang_norm']}) <<<")
    set_seed(42)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    tokenizer = AutoTokenizer.from_pretrained(hf_id)
    model = AutoModelForSequenceClassification.from_pretrained(
        hf_id,
        num_labels=len(label2id),
        id2label=id2label,
        label2id=label2id,
    ).to(device)

    tr_texts = [prepare_text(t, spec["use_slang_norm"]) for t in train_df["text"].tolist()]
    va_texts = [prepare_text(t, spec["use_slang_norm"]) for t in val_df["text"].tolist()]
    te_texts = [prepare_text(t, spec["use_slang_norm"]) for t in test_df["text"].tolist()]

    tr_labels = [label2id[y] for y in train_df["intent"].tolist()]
    va_labels = [label2id[y] for y in val_df["intent"].tolist()]
    te_labels = [label2id[y] for y in test_df["intent"].tolist()]

    tr_ds = IntentTextDataset(tr_texts, tr_labels, tokenizer)
    va_ds = IntentTextDataset(va_texts, va_labels, tokenizer)
    tr_loader = DataLoader(tr_ds, batch_size=16, shuffle=True)
    va_loader = DataLoader(va_ds, batch_size=32, shuffle=False)

    class_weights = compute_class_weight(
        class_weight="balanced",
        classes=np.arange(len(label2id)),
        y=np.array(tr_labels),
    )
    loss_fn = torch.nn.CrossEntropyLoss(weight=torch.tensor(class_weights, dtype=torch.float32, device=device))

    optimizer = torch.optim.AdamW(model.parameters(), lr=spec["lr"], weight_decay=0.01)
    total_steps = len(tr_loader) * spec["epochs"]
    scheduler = get_linear_schedule_with_warmup(
        optimizer,
        num_warmup_steps=max(1, int(0.1 * total_steps)),
        num_training_steps=total_steps,
    )

    best_val_f1 = -1.0
    train_start = time.perf_counter()

    for epoch in range(1, spec["epochs"] + 1):
        model.train()
        total_loss = 0.0
        for batch in tr_loader:
            optimizer.zero_grad()
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            labels = batch["labels"].to(device)
            outputs = model(input_ids=input_ids, attention_mask=attention_mask)
            loss = loss_fn(outputs.logits, labels)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            total_loss += float(loss.item())

        model.eval()
        va_preds = []
        with torch.no_grad():
            for batch in va_loader:
                logits = model(
                    input_ids=batch["input_ids"].to(device),
                    attention_mask=batch["attention_mask"].to(device),
                ).logits
                va_preds.extend(logits.argmax(dim=-1).cpu().tolist())
        val_f1 = float(f1_score(va_labels, va_preds, average="macro"))
        print(f"  Epoch {epoch}/{spec['epochs']} | train_loss={total_loss/len(tr_loader):.4f} | val_macro_f1={val_f1:.4f}")
        if val_f1 >= best_val_f1:
            best_val_f1 = val_f1
            model.save_pretrained(out_dir)
            tokenizer.save_pretrained(out_dir)

    train_seconds = round(time.perf_counter() - train_start, 2)

    # Load best checkpoint and evaluate END-TO-END single-query latency + accuracy on unseen test_df
    best_model = AutoModelForSequenceClassification.from_pretrained(out_dir).to(device)
    best_model.eval()

    preds = []
    confs = []
    latencies_ms = []
    with torch.no_grad():
        for text in te_texts:
            t0 = time.perf_counter()
            enc = tokenizer(
                text,
                truncation=True,
                max_length=48,
                return_tensors="pt",
            ).to(device)
            logits = best_model(**enc).logits
            probs = torch.softmax(logits, dim=-1)[0]
            pred_id = int(probs.argmax().item())
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            preds.append(pred_id)
            confs.append(float(probs[pred_id].item()))

    pred_labels = [id2label[p] for p in preds]
    gold_labels = [id2label[y] for y in te_labels]

    macro_f1 = round(float(f1_score(gold_labels, pred_labels, average="macro")), 4)
    weighted_f1 = round(float(f1_score(gold_labels, pred_labels, average="weighted")), 4)
    acc = round(float(accuracy_score(gold_labels, pred_labels)), 4)
    avg_latency_ms = round(float(np.mean(latencies_ms)), 2)

    report = classification_report(gold_labels, pred_labels, output_dict=True, zero_division=0)
    per_class_f1 = {
        lbl: round(m["f1-score"], 4)
        for lbl, m in report.items()
        if isinstance(m, dict) and lbl not in {"macro avg", "weighted avg"}
    }

    # Check specific key edge cases
    key_cases = []
    for idx, row in test_df.iterrows():
        if row["note"] in {
            "user_reported_short_order_query",
            "short_order_query",
            "product_purchase_intent",
            "slang_order_how",
            "wrong_size",
        }:
            key_cases.append({
                "text": row["text"],
                "expected": row["intent"],
                "predicted": pred_labels[idx],
                "confidence": round(confs[idx], 4),
                "correct": pred_labels[idx] == row["intent"],
            })

    misclassified = [
        {
            "text": test_df.iloc[i]["text"],
            "expected": gold_labels[i],
            "predicted": pred_labels[i],
            "confidence": round(confs[i], 4),
        }
        for i in range(len(gold_labels))
        if pred_labels[i] != gold_labels[i]
    ]

    return {
        "slug": slug,
        "hf_id": hf_id,
        "use_slang_norm": spec["use_slang_norm"],
        "notes": spec["notes"],
        "train_seconds": train_seconds,
        "best_val_macro_f1": round(best_val_f1, 4),
        "test_macro_f1": macro_f1,
        "test_weighted_f1": weighted_f1,
        "test_accuracy": acc,
        "avg_e2e_latency_ms": avg_latency_ms,
        "per_class_f1": per_class_f1,
        "key_cases": key_cases,
        "misclassified_count": len(misclassified),
        "misclassified": misclassified,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--slug", default="", help="Opsional: hanya jalankan satu kandidat slug.")
    args = parser.parse_args()

    torch.set_num_threads(min(8, os.cpu_count() or 4))
    CANDIDATES_DIR.mkdir(parents=True, exist_ok=True)

    full_train_df = pd.read_csv(TRAIN_PATH).drop_duplicates(subset=["text"]).reset_index(drop=True)
    test_df = pd.read_csv(TEST_PATH).drop_duplicates(subset=["text"]).reset_index(drop=True)

    overlap = set(full_train_df["text"].str.lower().str.strip()) & set(test_df["text"].str.lower().str.strip())
    if overlap:
        raise ValueError(f"Kebocoran data antara train dan test: {overlap}")

    train_df, val_df = train_test_split(
        full_train_df,
        test_size=0.15,
        random_state=42,
        stratify=full_train_df["intent"],
    )

    labels_sorted = sorted(full_train_df["intent"].unique().tolist())
    label2id = {lbl: i for i, lbl in enumerate(labels_sorted)}
    id2label = {i: lbl for i, lbl in enumerate(labels_sorted)}

    selected_specs = [s for s in CANDIDATE_MODELS if not args.slug or s["slug"] == args.slug]
    results = []
    for spec in selected_specs:
        try:
            res = fine_tune_and_evaluate(spec, train_df, val_df, test_df, label2id, id2label)
            results.append(res)
        except Exception as exc:
            print(f"[ERROR] Gagal benchmark {spec['hf_id']}: {exc}")
            results.append({"slug": spec["slug"], "hf_id": spec["hf_id"], "error": str(exc)})

    out_file = ARTIFACTS_DIR / "finetune_benchmark.json"
    if args.slug and out_file.exists():
        existing = json.loads(out_file.read_text(encoding="utf-8")).get("results", [])
        merged = {r["slug"]: r for r in existing}
        for r in results:
            merged[r["slug"]] = r
        final_results = list(merged.values())
    else:
        final_results = results

    out_payload = {
        "train_samples": len(train_df),
        "val_samples": len(val_df),
        "test_samples": len(test_df),
        "labels": labels_sorted,
        "results": final_results,
    }
    out_file.write_text(json.dumps(out_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== RINGKASAN BENCHMARK FINE-TUNED MODELS (UNSEEN TEST SET) ===")
    for r in results:
        if "error" in r:
            print(f"- {r['hf_id']}: ERROR ({r['error']})")
        else:
            pesan_flanel = next((k for k in r["key_cases"] if k["text"] == "Pesan Flanel Oversize"), None)
            pf_str = f"{pesan_flanel['predicted']} ({pesan_flanel['confidence']:.2f})" if pesan_flanel else "-"
            print(
                f"- {r['hf_id']} | Macro-F1={r['test_macro_f1']:.4f} | Acc={r['test_accuracy']:.4f} "
                f"| E2E Latency={r['avg_e2e_latency_ms']:.2f} ms | 'Pesan Flanel Oversize'->{pf_str} "
                f"| Errors={r['misclassified_count']}/{len(test_df)}"
            )


if __name__ == "__main__":
    main()

