from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

try:
    import joblib
except ImportError:
    joblib = None  # type: ignore[assignment]

try:
    import torch
except ImportError:
    torch = None  # type: ignore[assignment]

from app.schemas import IntentLabel, UserType
from app.services.rag_store import NON_CATALOG_ITEM_PHRASES
from app.services.text_normalization import normalize_indonesian_text

_PRODUCT_INQUIRY_NOUNS = {
    "blouse", "cardigan", "kemeja", "dress", "rok", "celana",
    "flanel", "denim", "rajut", "plisket", "satin", "hoodie", "kaos",
    "celana dalam", "pakaian dalam", "kaos kaki", "sepatu", "sandal", "tas", "topi",
}

ROUTE_MAP: dict[IntentLabel, str] = {
    IntentLabel.TANYA_PRODUK: "multimodal_rag",
    IntentLabel.INFO_PEMESANAN: "order_info",
    IntentLabel.INFO_TOKO: "store_info",
    IntentLabel.KELUHAN: "complaint_escalation",
    IntentLabel.OOT: "oot_fallback",
    IntentLabel.SAPAAN_UMUM: "greeting",
    IntentLabel.PERMINTAAN_OWNER: "owner_insight",
}


@dataclass
class IntentPrediction:
    original_text: str
    normalized_text: str
    user_type: UserType
    intent: IntentLabel
    confidence: float
    model_used: str
    route_target: str


class IntentClassifierService:
    """Memuat model fine-tuned IndoBERTweet (atau HF Repo / fallback fast joblib) untuk klasifikasi intent & user type."""

    def __init__(
        self,
        artifacts_dir: str | Path,
        allow_transformer: bool = True,
        intent_finetuned_dir: str | Path | None = None,
        intent_hf_repo_id: str = "",
        intent_apply_slang_norm: bool = False,
    ) -> None:
        self.artifacts_dir = Path(artifacts_dir)
        self.allow_transformer = allow_transformer
        self.intent_finetuned_dir = Path(intent_finetuned_dir) if intent_finetuned_dir else None
        self.intent_hf_repo_id = intent_hf_repo_id.strip()
        self.intent_apply_slang_norm = intent_apply_slang_norm

        self._hf_tokenizer: Any | None = None
        self._hf_model: Any | None = None
        self._hf_model_label: str = ""
        self._intent_bundle: dict[str, Any] | None = None
        self._user_type_model: Any | None = None
        self._st_encoder: Any | None = None
        self._load_models()

    def _try_load_finetuned_hf(self) -> bool:
        if not self.allow_transformer or torch is None:
            return False

        source: str | None = None
        label: str = ""
        if self.intent_finetuned_dir and (self.intent_finetuned_dir / "config.json").exists():
            source = str(self.intent_finetuned_dir)
            label = f"indolem/{self.intent_finetuned_dir.name} (fine-tuned)"
        elif self.intent_hf_repo_id:
            source = self.intent_hf_repo_id
            label = f"{self.intent_hf_repo_id} (fine-tuned)"

        if not source:
            return False

        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            self._hf_tokenizer = AutoTokenizer.from_pretrained(source)
            self._hf_model = AutoModelForSequenceClassification.from_pretrained(source)
            self._hf_model.eval()
            self._hf_model_label = label
            return True
        except Exception:
            self._hf_tokenizer = None
            self._hf_model = None
            self._hf_model_label = ""
            return False

    def _load_models(self) -> None:
        self._try_load_finetuned_hf()

        if joblib is None:
            return

        primary_path = self.artifacts_dir / "intent_model.joblib"
        fast_path = self.artifacts_dir / "intent_fast_model.joblib"
        ut_path = self.artifacts_dir / "user_type_model.joblib"

        try:
            if primary_path.exists():
                bundle = joblib.load(primary_path)
                if bundle.get("kind") == "embedding_clf" and not self.allow_transformer:
                    if fast_path.exists():
                        bundle = joblib.load(fast_path)
                self._intent_bundle = bundle
            elif fast_path.exists():
                self._intent_bundle = joblib.load(fast_path)

            if ut_path.exists():
                self._user_type_model = joblib.load(ut_path)
        except Exception:
            self._intent_bundle = None
            self._user_type_model = None

    def _get_encoder(self, model_name: str):
        if self._st_encoder is None:
            from sentence_transformers import SentenceTransformer

            self._st_encoder = SentenceTransformer(model_name)
        return self._st_encoder

    def _heuristic_fallback(self, normalized: str) -> tuple[IntentLabel, float]:
        if any(k in normalized for k in ["keluhan", "rusak", "robek", "noda", "kecewa", "salah kirim", "berlubang", "copot", "macet"]):
            return IntentLabel.KELUHAN, 0.88
        if any(k in normalized for k in [
            "restock", "ringkasan", "menipis", "insight", "rekap", "evaluasi", "diprediksi",
            "/owner", "/rekap", "/ringkasan", "/restock", "laporan stok", "stok kritis",
            "terlaris", "paling laku", "penjualan", "analitik",
        ]):
            return IntentLabel.PERMINTAAN_OWNER, 0.86
        if any(k in normalized for k in ["cara pesan", "bayar di tempat", "ongkos kirim", "transfer", "ekspedisi"]):
            return IntentLabel.INFO_PEMESANAN, 0.84
        if any(k in normalized for k in ["jam", "alamat", "lokasi", "dimana", "toko", "buka", "dicuci", "retur", "tukar", "sortir"]):
            return IntentLabel.INFO_TOKO, 0.84
        if any(k in normalized for k in [
            "stok", "tersedia", "ukuran", "baju", "kemeja", "jaket", "kaos", "hoodie", "sweater",
            "blouse", "dress", "rok", "celana", "cardigan", "warna", "katalog", "produk", "koleksi",
            "foto", "gambar", "flanel", "pesan", "beli", "order", "jual", "outfit", "ootd",
            "rekomendasi", "cocok", "kondangan", "kuliah", "ngampus", "kampus", "kerja", "kantor",
            "formal", "kasual", "santai", "hangout", "nongkrong", "acara", "pesta", "wisuda",
            "model", "style", "pilihan", "pakaian", "atasan", "bawahan",
        ]):
            return IntentLabel.TANYA_PRODUK, 0.86
        if normalized in {"halo", "hai", "selamat pagi", "selamat siang", "selamat sore", "selamat malam", "permisi", "tes"} or any(
            normalized.startswith(p) for p in ["halo ", "hai ", "permisi ", "selamat pagi", "selamat siang", "selamat sore", "selamat malam", "terima kasih"]
        ):
            return IntentLabel.SAPAAN_UMUM, 0.85
        return IntentLabel.OOT, 0.75

    def predict(self, text: str, user_hint: UserType | None = None, has_image: bool = False) -> IntentPrediction:
        normalized = normalize_indonesian_text(text)

        intent: IntentLabel | None = None
        confidence = 0.75
        model_used = "heuristic-slang-fallback"

        # 1. Prioritaskan fine-tuned Hugging Face Transformer (indolem/indobertweet-base-uncased)
        if self._hf_model is not None and self._hf_tokenizer is not None and torch is not None:
            try:
                hf_input = normalized if self.intent_apply_slang_norm else text.strip().lower()
                enc = self._hf_tokenizer(
                    hf_input,
                    truncation=True,
                    max_length=48,
                    return_tensors="pt",
                )
                with torch.no_grad():
                    logits = self._hf_model(**enc).logits
                    probs = torch.softmax(logits, dim=-1)[0]
                best_idx = int(probs.argmax().item())
                id2label = self._hf_model.config.id2label
                raw_label = id2label.get(best_idx) or id2label.get(str(best_idx))
                intent = IntentLabel(str(raw_label))
                confidence = float(probs[best_idx].item())
                model_used = self._hf_model_label
            except Exception:
                intent = None

        # 2. Fallback ke model joblib (TF-IDF fast fallback saat test / offline)
        if intent is None and self._intent_bundle is not None:
            kind = self._intent_bundle.get("kind")
            artifact = self._intent_bundle.get("artifact")
            model_used = self._intent_bundle.get("model_name", "trained-intent-model")
            try:
                if kind == "raw_pipeline":
                    probs = artifact.predict_proba([text])[0]
                    classes = artifact.classes_
                elif kind == "norm_pipeline":
                    probs = artifact.predict_proba([normalized])[0]
                    classes = artifact.classes_
                elif kind == "embedding_clf":
                    encoder = self._get_encoder(artifact["embedding_model"])
                    emb = encoder.encode([normalized], normalize_embeddings=True, show_progress_bar=False)
                    clf = artifact["clf"]
                    probs = clf.predict_proba(emb)[0]
                    classes = clf.classes_
                else:
                    probs = None
                    classes = None

                if probs is not None and classes is not None:
                    best_idx = int(probs.argmax())
                    intent = IntentLabel(str(classes[best_idx]))
                    confidence = float(probs[best_idx])
            except Exception:
                intent = None

        if intent is None:
            intent, confidence = self._heuristic_fallback(normalized)
            model_used = "heuristic-slang-fallback"

        # Guard untuk query ketersediaan produk/non-katalog ber-confidence rendah (mis. "CD masih ada?", "cawat")
        if confidence < 0.65:
            has_product_noun = any(p in normalized for p in NON_CATALOG_ITEM_PHRASES) or any(
                n in normalized for n in _PRODUCT_INQUIRY_NOUNS
            )
            has_availability_phrase = any(
                k in normalized for k in ("masih ada", "tersedia", "stok", "ukuran", "jual")
            )
            has_non_product_cue = any(
                k in normalized for k in ("cara", "ongkos kirim", "bayar", "jam", "alamat", "lokasi", "keluhan", "robek", "noda", "rusak", "salah kirim")
            )
            if (has_product_noun or has_availability_phrase) and not has_non_product_cue:
                intent = IntentLabel.TANYA_PRODUK
                confidence = max(confidence, 0.72)

        if has_image and intent in {IntentLabel.OOT, IntentLabel.SAPAAN_UMUM}:
            intent = IntentLabel.TANYA_PRODUK
            confidence = max(confidence, 0.80)

        if user_hint is not None:
            user_type = user_hint
        elif intent == IntentLabel.PERMINTAAN_OWNER:
            user_type = UserType.OWNER
        elif self._user_type_model is not None:
            try:
                ut_pred = str(self._user_type_model.predict([normalized])[0])
                user_type = UserType(ut_pred)
            except Exception:
                user_type = UserType.CUSTOMER
        else:
            user_type = UserType.CUSTOMER

        return IntentPrediction(
            original_text=text,
            normalized_text=normalized,
            user_type=user_type,
            intent=intent,
            confidence=round(confidence, 4),
            model_used=model_used,
            route_target=ROUTE_MAP[intent],
        )
