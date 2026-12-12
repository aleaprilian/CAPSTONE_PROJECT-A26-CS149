"""Uji deteksi warna pakaian: baju berwarna di atas latar abu-abu bertekstur (mirip foto flat-lay di toko)."""
import numpy as np
import pytest
from PIL import Image, ImageDraw, ImageFilter

from app.services.rag_store import detect_dominant_color_from_image


def _foto(warna_baju, redup=1.0, seed=3):
    rng = np.random.default_rng(seed)
    latar = np.clip(rng.normal((88, 92, 100), 14, (618, 460, 3)), 0, 255).astype(np.uint8)
    im = Image.fromarray(latar).filter(ImageFilter.GaussianBlur(1.2))
    ImageDraw.Draw(im).polygon([(110, 60), (350, 60), (430, 560), (300, 570), (230, 250), (160, 570), (40, 560)], fill=warna_baju)
    return Image.fromarray(np.clip(np.asarray(im, dtype=np.float32) * redup, 0, 255).astype(np.uint8))


@pytest.mark.parametrize("nama,rgb", [
    ("Maroon", (112, 28, 44)), ("Hitam", (30, 30, 32)), ("Putih", (238, 238, 236)), ("Biru Denim", (74, 108, 145)),
    ("Pink", (232, 150, 170)), ("Hijau Army", (85, 92, 55)), ("Merah", (180, 45, 45)), ("Krem", (224, 206, 178)),
])
def test_warna_baju_di_atas_latar_abu(nama, rgb):
    warna, hist = detect_dominant_color_from_image(_foto(rgb))
    assert warna == nama
    assert hist.shape == (64,)


def test_foto_redup_tetap_terbaca():
    assert detect_dominant_color_from_image(_foto((112, 28, 44), redup=0.6))[0] == "Maroon"
    assert detect_dominant_color_from_image(_foto((238, 238, 236), redup=0.6))[0] == "Putih"


def test_foto_polos_tanpa_latar_tidak_error():
    warna, _ = detect_dominant_color_from_image(Image.new("RGB", (200, 200), (112, 28, 44)))
    assert warna == "Maroon"
