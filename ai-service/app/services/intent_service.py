from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib

from app.schemas import IntentLabel, UserType
from app.services.text_normalization import normalize_indonesian_text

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
    """Memuat model terlatih dari artifacts/ dan melakukan klasifikasi intent + user type."""

    def __init__(self, artifacts_dir: str | Path, allow_transformer: bool = True) -> None:
        self.artifacts_dir = Path(artifacts_dir)
        self.allow_transformer = allow_transformer
        self._intent_bundle: dict[str, Any] | None = None
        self._user_type_model: Any | None = None
        self._st_encoder: Any | None = None
        self._load_models()

    def _load_models(self) -> None:
        primary_path = self.artifacts_dir / "intent_model.joblib"
        fast_path = self.artifacts_dir / "intent_fast_model.joblib"
        ut_path = self.artifacts_dir / "user_type_model.joblib"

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

    def _get_encoder(self, model_name: str):
        if self._st_encoder is None:
            from sentence_transformers import SentenceTransformer

            self._st_encoder = SentenceTransformer(model_name)
        return self._st_encoder

    def _heuristic_fallback(self, normalized: str) -> tuple[IntentLabel, float]:
        if any(k in normalized for k in ["keluhan", "rusak", "robek", "noda", "kecewa", "salah kirim", "berlubang", "copot", "macet"]):
            return IntentLabel.KELUHAN, 0.88
        if any(k in normalized for k in ["restock", "ringkasan", "menipis", "insight", "rekap", "evaluasi", "diprediksi"]):
            return IntentLabel.PERMINTAAN_OWNER, 0.84
        if any(k in normalized for k in ["pesan", "order", "beli", "checkout", "ongkos kirim", "bayar di tempat", "whatsapp", "transfer", "keep"]):
            return IntentLabel.INFO_PEMESANAN, 0.84
        if any(k in normalized for k in ["jam", "alamat", "lokasi", "dimana", "toko", "buka", "dicuci", "retur", "tukar", "sortir"]):
            return IntentLabel.INFO_TOKO, 0.84
        if any(k in normalized for k in ["stok", "tersedia", "ukuran", "baju", "kemeja", "jaket", "blouse", "dress", "rok", "celana", "cardigan", "warna", "katalog", "foto", "gambar"]):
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

        if self._intent_bundle is not None:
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

        # Jika user mengirim gambar pakaian dan teks tidak jelas/singkat, arahkan ke tanya_produk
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

