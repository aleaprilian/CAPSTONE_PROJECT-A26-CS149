#!/usr/bin/env python3
"""Melatih dan membandingkan >=2 model/konfigurasi klasifikasi intent & user type
untuk RoyalStore AI Service (A26-CS149)."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.text_normalization import normalize_indonesian_text

PRIVACY_TERMS = {
    "harga",
    "harga_beli",
    "harga_modal",
    "harga_jual",
    "price",
    "cost",
    "margin",
    "laba",
    "profit",
    "omzet",
}

DATASET_PATH = ROOT_DIR / "data" / "intent_dataset.csv"
ARTIFACTS_DIR = ROOT_DIR / "artifacts"


def load_and_preprocess_dataset(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path)
    df["text"] = df["text"].astype(str).str.strip()
    df = df.drop_duplicates(subset=["text"]).reset_index(drop=True)

    # Validasi aturan privasi UMKM: tidak boleh ada istilah harga/laba
    lowered_all = " ".join(df["text"].str.lower().tolist())
    found_privacy = [t for t in PRIVACY_TERMS if f" {t} " in f" {lowered_all} "]
    if found_privacy:
        raise ValueError(f"Dataset mengandung istilah privasi terlarang: {found_privacy}")

    df["normalized_text"] = df["text"].apply(normalize_indonesian_text)
    return df


def benchmark_model(name: str, predict_fn, X_test, y_test) -> dict:
    start = time.perf_counter()
    preds = predict_fn(X_test)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    avg_ms = elapsed_ms / max(len(y_test), 1)

    macro_f1 = float(f1_score(y_test, preds, average="macro"))
    weighted_f1 = float(f1_score(y_test, preds, average="weighted"))
    acc = float(accuracy_score(y_test, preds))
    report = classification_report(y_test, preds, output_dict=True, zero_division=0)

    return {
        "model": name,
        "macro_f1": round(macro_f1, 4),
        "weighted_f1": round(weighted_f1, 4),
        "accuracy": round(acc, 4),
        "avg_latency_ms": round(avg_ms, 3),
        "per_class_f1": {
            label: round(metrics["f1-score"], 4)
            for label, metrics in report.items()
            if isinstance(metrics, dict) and label not in {"macro avg", "weighted avg"}
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-transformer", action="store_true", help="Lewati model embedding SentenceTransformer.")
    args = parser.parse_args()

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df = load_and_preprocess_dataset(DATASET_PATH)

    class_counts = df["intent"].value_counts().to_dict()
    user_counts = df["user_type"].value_counts().to_dict()
    imbalance_ratio = round(max(class_counts.values()) / max(min(class_counts.values()), 1), 2)

    print(f"Total dataset unik: {len(df)} baris")
    print(f"Distribusi intent: {class_counts} (rasio max/min = {imbalance_ratio}x)")
    print(f"Distribusi user_type: {user_counts}")

    X_train_raw, X_test_raw, X_train_norm, X_test_norm, y_train, y_test, ut_train, ut_test = train_test_split(
        df["text"].tolist(),
        df["normalized_text"].tolist(),
        df["intent"].tolist(),
        df["user_type"].tolist(),
        test_size=0.2,
        random_state=42,
        stratify=df["intent"],
    )

    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)
    results: list[dict] = []
    candidates: dict[str, object] = {}

    # ------------------------------------------------------------------
    # Model 1: Baseline TF-IDF (tanpa normalisasi slang & tanpa balancing)
    # ------------------------------------------------------------------
    m1 = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True)),
        ("clf", LogisticRegression(max_iter=1000, C=1.0, random_state=42)),
    ])
    m1.fit(X_train_raw, y_train)
    res1 = benchmark_model(
        "Model A: Baseline Raw TF-IDF + LogisticRegression",
        m1.predict,
        X_test_raw,
        y_test,
    )
    results.append(res1)
    candidates[res1["model"]] = ("raw_pipeline", m1)

    # ------------------------------------------------------------------
    # Model 2: Slang Normalization + Word+Char TF-IDF + Tuned LinearSVC (Balanced)
    # ------------------------------------------------------------------
    union = FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
    ])
    svc_base = Pipeline([
        ("features", union),
        ("clf", LinearSVC(class_weight="balanced", random_state=42, max_iter=3000)),
    ])
    grid2 = GridSearchCV(
        svc_base,
        param_grid={"clf__C": [0.5, 1.0, 2.0, 4.0]},
        scoring="f1_macro",
        cv=cv,
        n_jobs=-1,
    )
    grid2.fit(X_train_norm, y_train)
    calibrated_svc = CalibratedClassifierCV(grid2.best_estimator_, cv=3, method="sigmoid")
    calibrated_svc.fit(X_train_norm, y_train)

    res2 = benchmark_model(
        f"Model B: Slang-Norm + Word/Char TF-IDF + Calibrated LinearSVC (balanced, C={grid2.best_params_['clf__C']})",
        calibrated_svc.predict,
        X_test_norm,
        y_test,
    )
    results.append(res2)
    candidates[res2["model"]] = ("norm_pipeline", calibrated_svc)

    # ------------------------------------------------------------------
    # Model 3: Multilingual SentenceTransformer Embeddings + Balanced LR
    # ------------------------------------------------------------------
    if not args.skip_transformer:
        try:
            from sentence_transformers import SentenceTransformer

            emb_model_name = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
            st_encoder = SentenceTransformer(emb_model_name)
            X_train_emb = st_encoder.encode(X_train_norm, normalize_embeddings=True, show_progress_bar=False)
            X_test_emb = st_encoder.encode(X_test_norm, normalize_embeddings=True, show_progress_bar=False)

            lr_grid = GridSearchCV(
                LogisticRegression(class_weight="balanced", max_iter=2000, random_state=42),
                param_grid={"C": [1.0, 3.0, 8.0, 15.0]},
                scoring="f1_macro",
                cv=cv,
                n_jobs=-1,
            )
            lr_grid.fit(X_train_emb, y_train)
            best_emb_clf = lr_grid.best_estimator_

            res3 = benchmark_model(
                f"Model C: Multilingual-MiniLM Embeddings + Balanced LR (C={lr_grid.best_params_['C']})",
                best_emb_clf.predict,
                X_test_emb,
                y_test,
            )
            results.append(res3)
            candidates[res3["model"]] = ("embedding_clf", {"embedding_model": emb_model_name, "clf": best_emb_clf})
        except Exception as exc:
            print(f"[Peringatan] Model C dilewati karena gagal memuat SentenceTransformer: {exc}")

    # Pilih model terbaik berdasarkan Macro F1 (tie-breaker: latency lebih rendah)
    results_sorted = sorted(results, key=lambda r: (-r["macro_f1"], r["avg_latency_ms"]))
    winner = results_sorted[0]
    winner_kind, winner_obj = candidates[winner["model"]]

    # Latih juga User-Type Classifier (Owner vs Customer) dengan class_weight='balanced'
    user_type_clf = Pipeline([
        ("features", FeatureUnion([
            ("word", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
        ])),
        ("clf", LogisticRegression(class_weight="balanced", C=3.0, max_iter=1500, random_state=42)),
    ])
    user_type_clf.fit(X_train_norm, ut_train)
    ut_preds = user_type_clf.predict(X_test_norm)
    ut_macro_f1 = round(float(f1_score(ut_test, ut_preds, average="macro")), 4)
    ut_acc = round(float(accuracy_score(ut_test, ut_preds)), 4)

    # Simpan artefak model pemenang & cadangan TF-IDF
    joblib.dump(
        {"kind": winner_kind, "model_name": winner["model"], "artifact": winner_obj},
        ARTIFACTS_DIR / "intent_model.joblib",
    )
    # Selalu simpan juga model B ringan jika winner adalah embedding agar cold-start/offline tetap punya fallback
    joblib.dump(
        {"kind": "norm_pipeline", "model_name": res2["model"], "artifact": calibrated_svc},
        ARTIFACTS_DIR / "intent_fast_model.joblib",
    )
    joblib.dump(user_type_clf, ARTIFACTS_DIR / "user_type_model.joblib")

    summary = {
        "dataset": {
            "path": str(DATASET_PATH.relative_to(ROOT_DIR)),
            "total_samples": len(df),
            "train_samples": len(X_train_norm),
            "test_samples": len(X_test_norm),
            "intent_distribution": class_counts,
            "user_type_distribution": user_counts,
            "imbalance_ratio": imbalance_ratio,
            "imbalance_handling": "Stratified train-test split + class_weight='balanced' pada classifier.",
        },
        "intent_model_comparison": results_sorted,
        "selected_model": winner["model"],
        "user_type_classifier": {
            "macro_f1": ut_macro_f1,
            "accuracy": ut_acc,
        },
    }
    (ARTIFACTS_DIR / "intent_evaluation.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print("\n=== HASIL PERBANDINGAN MODEL (HELD-OUT TEST SET) ===")
    for r in results_sorted:
        print(
            f"- {r['model']} | Macro-F1={r['macro_f1']:.4f} | Weighted-F1={r['weighted_f1']:.4f} "
            f"| Acc={r['accuracy']:.4f} | Latency={r['avg_latency_ms']:.3f} ms"
        )
    print(f"\nModel Terpilih: {winner['model']}")
    print(f"User-Type Classifier (Owner vs Customer): Macro-F1={ut_macro_f1:.4f}, Acc={ut_acc:.4f}")


if __name__ == "__main__":
    main()

