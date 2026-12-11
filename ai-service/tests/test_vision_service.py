from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.vision_service import KATEGORI_RESMI, ClothingVisionService, praproses


class SesiPalsu:
    def __init__(self, logit):
        self.logit = np.array([logit], dtype=np.float32)

    def get_inputs(self):
        return [type("I", (), {"name": "input"})()]

    def run(self, _names, feed):
        x = feed["input"]
        assert x.shape == (1, 3, 224, 224) and x.dtype == np.float32
        return [self.logit]


def _layanan(logit):
    svc = ClothingVisionService(model_path="/tidak/ada.onnx", labels_path="/tidak/ada.json")
    svc._tried, svc._session, svc._labels = True, SesiPalsu(logit), list(KATEGORI_RESMI)
    return svc


def test_praproses_bentuk_dan_exif():
    assert praproses(Image.new("RGB", (120, 300), (10, 10, 10))).shape == (1, 3, 224, 224)
    assert praproses(Image.new("L", (50, 50))).shape == (1, 3, 224, 224)


def test_prediksi_yakin():
    r = _layanan([0, 0, 0, 9, 0, 0, 0]).predict(Image.new("RGB", (80, 80)))
    assert r["category"] == "Dress" and r["needs_review"] is False and len(r["top3"]) == 3
    assert r["category"] in KATEGORI_RESMI


def test_prediksi_ragu_ditandai_needs_review():
    r = _layanan([1, 1, 1, 1.2, 1, 1, 1]).predict(Image.new("RGB", (80, 80)))
    assert r["needs_review"] is True


def test_model_enam_kelas():
    svc = ClothingVisionService(model_path="/x", labels_path="/x")
    enam = ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]
    svc._tried, svc._session, svc._labels = True, SesiPalsu([0, 0, 0, 0, 5, 0]), enam
    r = svc.predict(Image.new("RGB", (80, 80)))
    assert r["category"] == "Rok" and len(r["top3"]) == 3


def test_labels_di_luar_kamus_ditolak(tmp_path):
    import json
    (tmp_path / "labels.json").write_text(json.dumps(["Blouse", "Topi"]))
    (tmp_path / "m.onnx").write_bytes(b"x")
    svc = ClothingVisionService(model_path=str(tmp_path / "m.onnx"), labels_path=str(tmp_path / "labels.json"))
    assert svc.ready is False


def test_tanpa_model_tidak_ready():
    svc = ClothingVisionService(model_path="/tidak/ada.onnx", labels_path="/tidak/ada.json")
    assert svc.ready is False
    with pytest.raises(RuntimeError):
        svc.predict(Image.new("RGB", (10, 10)))
