"""Klasifikasi kategori pakaian dengan model ONNX (MobileNetV3Small, transfer learning).

Bagian Computer Vision (Nasywa). Dipakai oleh MultimodalCatalogRAGStore.classify_clothing_detail
untuk endpoint /api/v1/vision/classify-clothing dan untuk pencarian RAG berbasis gambar.
Kalau file model belum ada, layanan ini melapor `ready == False` dan pemanggil memakai heuristik lama.
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

logger = logging.getLogger("royalstore-ai")

AI_SERVICE_ROOT = Path(__file__).resolve().parents[2]
# Kamus data tim (tabel categories). Model boleh memakai subset: saat ini 6 kelas, tanpa Jaket.
KATEGORI_RESMI = ("Blouse", "Cardigan", "Kemeja", "Dress", "Jaket", "Rok", "Celana")
MODEL_VERSION = "mobilenetv3small-ensemble3-v1"

_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def praproses(image: Image.Image) -> np.ndarray:
    """Harus sama dengan praproses saat training: RGB, 224x224 BILINEAR, normalisasi ImageNet."""
    img = ImageOps.exif_transpose(image).convert("RGB").resize((224, 224), Image.BILINEAR)
    x = (np.asarray(img, dtype=np.float32) / 255.0 - _MEAN) / _STD
    return np.transpose(x, (2, 0, 1))[None].astype(np.float32)


class ClothingVisionService:
    def __init__(
        self,
        model_path: str | None = None,
        labels_path: str | None = None,
        threshold: float | None = None,
    ) -> None:
        self.model_path = model_path or os.environ.get("CV_MODEL_PATH", str(AI_SERVICE_ROOT / "models" / "cv" / "clothing_cv.onnx"))
        self.labels_path = labels_path or os.environ.get("CV_LABELS_PATH", str(AI_SERVICE_ROOT / "models" / "cv" / "labels.json"))
        self.threshold = threshold if threshold is not None else float(os.environ.get("CV_CONFIDENCE_THRESHOLD", "0.5"))
        self._session = None
        self._labels: list[str] = []
        self._tried = False

    def _load(self) -> None:
        if self._tried:
            return
        self._tried = True
        if not (os.path.exists(self.model_path) and os.path.exists(self.labels_path)):
            logger.info("Model CV belum dipasang (%s); memakai heuristik.", self.model_path)
            return
        try:
            import onnxruntime as ort

            labels = json.load(open(self.labels_path, encoding="utf-8"))
            if not labels or not set(labels) <= set(KATEGORI_RESMI):
                raise ValueError(f"labels.json memuat nama di luar kamus kategori tim: {labels}")
            self._session = ort.InferenceSession(self.model_path, providers=["CPUExecutionProvider"])
            self._labels = labels
            logger.info("Model CV dimuat: %s", self.model_path)
        except Exception:
            logger.exception("Model CV gagal dimuat; memakai heuristik.")
            self._session = None

    @property
    def ready(self) -> bool:
        self._load()
        return self._session is not None

    def predict(self, image: Image.Image) -> dict:
        """Return {category, confidence, top3, needs_review, model_version}. Wajib dipanggil hanya jika ready."""
        self._load()
        if self._session is None:
            raise RuntimeError("Model CV belum dimuat")
        nama_input = self._session.get_inputs()[0].name
        logit = self._session.run(None, {nama_input: praproses(image)})[0][0].astype(np.float64)
        e = np.exp(logit - logit.max())
        p = e / e.sum()
        urut = np.argsort(-p)
        top3 = [{"category": self._labels[i], "confidence": round(float(p[i]), 4)} for i in urut[:3]]
        return {
            "category": top3[0]["category"],
            "confidence": top3[0]["confidence"],
            "top3": top3,
            "needs_review": top3[0]["confidence"] < self.threshold,
            "model_version": MODEL_VERSION,
        }
