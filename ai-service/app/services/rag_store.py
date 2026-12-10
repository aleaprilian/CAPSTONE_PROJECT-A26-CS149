from __future__ import annotations

import base64
import io
import json
import threading
from pathlib import Path
from typing import Any

import faiss
import httpx
import numpy as np
from PIL import Image
from sklearn.feature_extraction.text import HashingVectorizer

from app.services.store_knowledge import DEFAULT_SEED_PRODUCTS
from app.services.text_normalization import normalize_indonesian_text

# Palet warna referensi pakaian Royal Thrift Store (RGB -> label Bahasa Indonesia)
_COLOR_PALETTE_RGB: dict[str, tuple[int, int, int]] = {
    "Hitam": (28, 28, 30),
    "Putih": (242, 242, 240),
    "Krem": (224, 206, 178),
    "Abu-abu": (140, 142, 146),
    "Biru Denim": (74, 108, 145),
    "Biru Tua": (28, 48, 86),
    "Merah": (175, 48, 48),
    "Cokelat Muda": (176, 138, 102),
    "Cokelat": (110, 74, 48),
    "Hijau": (62, 118, 78),
}

# Pemetaan kategori fashion sejenis untuk rekomendasi saat stok utama habis
RELATED_FASHION_CATEGORIES: dict[str, list[str]] = {
    "Blouse": ["Kemeja", "Cardigan"],
    "Kemeja": ["Blouse", "Cardigan"],
    "Cardigan": ["Blouse", "Kemeja"],
    "Dress": ["Rok", "Blouse"],
    "Rok": ["Dress", "Celana"],
    "Celana": ["Rok"],
}

# Frasa item yang memang sering ditanyakan tetapi bukan kategori pakaian utama di katalog thrift (agar tidak salah cocok ke 'Celana' / 'Kaos')
NON_CATALOG_ITEM_PHRASES: tuple[str, ...] = (
    "celana dalam",
    "pakaian dalam",
    "baju dalam",
    "underwear",
    "kaos kaki",
    "kaus kaki",
    "cawat",
    "sempak",
    "daleman",
    "dalaman",
    "kutang",
    "kolor",
    "bra",
    "lingerie",
    "sepatu",
    "sandal",
    "sendal",
    "tas",
    "topi",
    "dompet",
    "ikat pinggang",
    "gesper",
    "kacamata",
    "jam tangan",
    "parfum",
    "skincare",
    "kosmetik",
)


def compute_stock_status(stok_pcs: int, batas_menipis: int = 3) -> str:
    if stok_pcs <= 0:
        return "Habis"
    if stok_pcs <= batas_menipis:
        return "Menipis"
    return "Tersedia"


def detect_dominant_color_from_image(image: Image.Image) -> tuple[str, np.ndarray]:
    """Mendeteksi warna dominan pakaian dari gambar serta menghasilkan deskriptor warna ter-normalisasi."""
    rgb_img = image.convert("RGB").resize((64, 64))
    arr = np.asarray(rgb_img, dtype=np.float32)
    # Fokus ke bagian tengah gambar (mengurangi dominasi background tepi)
    center = arr[12:52, 12:52].reshape(-1, 3)
    mean_rgb = center.mean(axis=0)

    best_color = "Putih"
    best_dist = float("inf")
    for name, ref_rgb in _COLOR_PALETTE_RGB.items():
        dist = float(np.linalg.norm(mean_rgb - np.array(ref_rgb, dtype=np.float32)))
        if dist < best_dist:
            best_dist = dist
            best_color = name

    # Histogram warna 8x8x8 ringan (512-d) atau 4x4x4 (64-d) ter-normalisasi untuk visual matching fallback
    q = (arr.reshape(-1, 3) // 64).astype(np.int32)
    bins = q[:, 0] * 16 + q[:, 1] * 4 + q[:, 2]
    hist = np.bincount(bins, minlength=64).astype(np.float32)
    norm = float(np.linalg.norm(hist))
    if norm > 0:
        hist /= norm
    return best_color, hist


def decode_image_from_input(image_base64: str | None = None, image_url: str | None = None) -> Image.Image | None:
    if image_base64:
        raw = image_base64.strip()
        if "," in raw and raw.startswith("data:"):
            raw = raw.split(",", 1)[1]
        data = base64.b64decode(raw)
        return Image.open(io.BytesIO(data))
    if image_url:
        resp = httpx.get(image_url, timeout=8.0)
        resp.raise_for_status()
        return Image.open(io.BytesIO(resp.content))
    return None


class MultimodalCatalogRAGStore:
    """Vector DB (FAISS) persisten + metadata store tersinkron untuk katalog RoyalStore."""

    def __init__(
        self,
        vector_store_dir: str | Path,
        embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        use_transformer: bool = True,
        seed_on_empty: bool = True,
    ) -> None:
        self.store_dir = Path(vector_store_dir)
        self.store_dir.mkdir(parents=True, exist_ok=True)
        self.metadata_path = self.store_dir / "catalog.json"
        self.faiss_path = self.store_dir / "catalog.faiss"

        self.embedding_model_name = embedding_model
        self.use_transformer = use_transformer
        self._lock = threading.RLock()
        self._st_encoder: Any | None = None
        self._hash_vectorizer = HashingVectorizer(
            n_features=384,
            analyzer="char_wb",
            ngram_range=(3, 5),
            alternate_sign=False,
            norm="l2",
        )

        self._catalog: dict[int, dict[str, Any]] = {}
        self._ordered_ids: list[int] = []
        self._index: faiss.IndexFlatIP | None = None

        self._load_or_seed(seed_on_empty=seed_on_empty)

    def _get_text_encoder(self):
        if not self.use_transformer:
            return None
        if self._st_encoder is None:
            try:
                from sentence_transformers import SentenceTransformer

                self._st_encoder = SentenceTransformer(self.embedding_model_name)
            except Exception:
                self.use_transformer = False
                return None
        return self._st_encoder

    def _embed_texts(self, texts: list[str]) -> np.ndarray:
        encoder = self._get_text_encoder()
        if encoder is not None:
            vecs = encoder.encode(texts, normalize_embeddings=True, show_progress_bar=False)
            return np.asarray(vecs, dtype=np.float32)
        mat = self._hash_vectorizer.transform(texts).toarray().astype(np.float32)
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return mat / norms

    @staticmethod
    def _product_to_document(prod: dict[str, Any]) -> str:
        batas = int(prod.get("batas_menipis", 3))
        stok = int(prod.get("stok_pcs", 0))
        status = compute_stock_status(stok, batas)
        doc = (
            f"{prod['nama_produk']} kategori {prod['nama_kategori']} "
            f"warna {prod['warna']} ukuran {prod['ukuran']} "
            f"status {status} stok {stok} pcs"
        )
        return normalize_indonesian_text(doc)

    def _rebuild_index(self) -> None:
        self._ordered_ids = sorted(self._catalog.keys())
        if not self._ordered_ids:
            self._index = None
            return
        docs = [self._product_to_document(self._catalog[pid]) for pid in self._ordered_ids]
        vecs = self._embed_texts(docs)
        dim = vecs.shape[1]
        index = faiss.IndexFlatIP(dim)
        index.add(vecs)
        self._index = index

    def _persist(self) -> None:
        serializable = {str(k): v for k, v in self._catalog.items()}
        self.metadata_path.write_text(
            json.dumps(serializable, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        if self._index is not None:
            faiss.write_index(self._index, str(self.faiss_path))

    def _load_or_seed(self, seed_on_empty: bool) -> None:
        with self._lock:
            if self.metadata_path.exists():
                raw = json.loads(self.metadata_path.read_text(encoding="utf-8"))
                self._catalog = {int(k): v for k, v in raw.items()}
                self._rebuild_index()
                self._persist()
            elif seed_on_empty:
                for p in DEFAULT_SEED_PRODUCTS:
                    item = dict(p)
                    item["status_stok"] = compute_stock_status(item["stok_pcs"], item.get("batas_menipis", 3))
                    self._catalog[int(item["id"])] = item
                self._rebuild_index()
                self._persist()

    def list_products(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(self._catalog[pid]) for pid in sorted(self._catalog.keys())]

    def sync_stock(
        self,
        event: str,
        product_id: int | None = None,
        stok_pcs: int | None = None,
        product: dict[str, Any] | None = None,
        products: list[dict[str, Any]] | None = None,
    ) -> int:
        with self._lock:
            synced = 0
            if event == "STOCK_UPDATED" and product_id is not None and stok_pcs is not None:
                if product_id in self._catalog:
                    item = self._catalog[product_id]
                    item["stok_pcs"] = int(stok_pcs)
                    item["status_stok"] = compute_stock_status(
                        int(stok_pcs), int(item.get("batas_menipis", 3))
                    )
                    synced = 1
            elif event in {"PRODUCT_CREATED", "PRODUCT_UPDATED"} and product is not None:
                item = dict(product)
                item["status_stok"] = compute_stock_status(
                    int(item["stok_pcs"]), int(item.get("batas_menipis", 3))
                )
                self._catalog[int(item["id"])] = item
                synced = 1
            elif event == "PRODUCT_DELETED" and product_id is not None:
                if int(product_id) in self._catalog:
                    del self._catalog[int(product_id)]
                    synced = 1
            elif event == "FULL_RESYNC" and products is not None:
                self._catalog.clear()
                for p in products:
                    item = dict(p)
                    item["status_stok"] = compute_stock_status(
                        int(item["stok_pcs"]), int(item.get("batas_menipis", 3))
                    )
                    self._catalog[int(item["id"])] = item
                synced = len(self._catalog)

            if synced > 0 or event == "FULL_RESYNC":
                self._rebuild_index()
                self._persist()
            return synced

    def classify_clothing_image(self, image: Image.Image) -> tuple[str, str, float]:
        """Klasifikasi kategori & warna pakaian ringan dari gambar untuk auto-fill & multimodal query."""
        detected_color, _ = detect_dominant_color_from_image(image)
        w, h = image.size
        aspect = h / max(w, 1)

        # Jika encoder multimodal/CLIP atau teks tersedia, gunakan pencocokan deskriptif; default ke rasio + warna
        # Coba inferensi CNN MobileNetV3 ONNX 6 kategori jika bobot model tersedia di artifacts/
        onnx_candidates = [
            Path(__file__).resolve().parents[2] / "artifacts" / "royalstore_mobilenetv3.onnx",
            Path(__file__).resolve().parents[2] / "exported_model" / "royalstore_mobilenetv3.onnx",
        ]
        for onnx_file in onnx_candidates:
            if onnx_file.exists():
                try:
                    import onnxruntime as ort

                    sess = getattr(self, "_cv_ort_session", None)
                    if sess is None:
                        sess = ort.InferenceSession(str(onnx_file), providers=["CPUExecutionProvider"])
                        self._cv_ort_session = sess
                    rgb = image.convert("RGB")
                    scale = 256.0 / min(rgb.size)
                    nw, nh = int(round(rgb.width * scale)), int(round(rgb.height * scale))
                    resized = rgb.resize((nw, nh), Image.Resampling.BILINEAR)
                    left, top = (nw - 224) // 2, (nh - 224) // 2
                    crop = resized.crop((left, top, left + 224, top + 224))
                    arr = np.asarray(crop, dtype=np.float32) / 255.0
                    arr = (arr - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array(
                        [0.229, 0.224, 0.225], dtype=np.float32
                    )
                    inp = np.expand_dims(np.transpose(arr, (2, 0, 1)), axis=0)
                    logits = sess.run(None, {sess.get_inputs()[0].name: inp})[0][0]
                    probs = np.exp(logits - np.max(logits))
                    probs = probs / np.sum(probs)
                    classes_6 = ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]
                    best_idx = int(np.argmax(probs))
                    if best_idx < len(classes_6):
                        return classes_6[best_idx], detected_color, round(float(probs[best_idx]), 4)
                except Exception:
                    pass

        # Fallback ringan 6 kategori resmi (tanpa Jaket) bila bobot ONNX belum dimuat
        if aspect >= 1.35:
            detected_category = "Dress"
            conf = 0.72
        elif detected_color == "Biru Denim":
            detected_category = "Celana"
            conf = 0.76
        elif aspect <= 0.95:
            detected_category = "Kemeja"
            conf = 0.70
        else:
            detected_category = "Blouse"
            conf = 0.71
        return detected_category, detected_color, conf

    def list_available_categories(self) -> list[str]:
        """Mengembalikan daftar kategori unik yang benar-benar ada (stok > 0) di katalog tersinkron."""
        with self._lock:
            cats = sorted({p["nama_kategori"] for p in self._catalog.values() if int(p.get("stok_pcs", 0)) > 0})
            if not cats:
                cats = sorted({p["nama_kategori"] for p in self._catalog.values()})
            return cats

    def search_products(
        self,
        query_text: str,
        image: Image.Image | None = None,
        top_k: int = 5,
    ) -> tuple[list[dict[str, Any]], dict[str, str] | None]:
        """Pencarian multimodal RAG (teks + slang + konteks visual gambar) pada indeks FAISS dengan filter relevansi ketat."""
        with self._lock:
            if not self._ordered_ids or self._index is None:
                return [], None

            normalized_query = normalize_indonesian_text(query_text)
            image_hints: dict[str, str] | None = None

            if image is not None:
                det_cat, det_color, _ = self.classify_clothing_image(image)
                image_hints = {"detected_category": det_cat, "detected_color": det_color}
                normalized_query = f"{normalized_query} {det_cat.lower()} {det_color.lower()}".strip()

            # Cek frasa item non-katalog (kecuali user mengirim gambar untuk pencocokan visual)
            if image is None and any(phrase in normalized_query for phrase in NON_CATALOG_ITEM_PHRASES):
                return [], None

            known_categories = {"blouse", "cardigan", "kemeja", "dress", "rok", "celana"}
            requested_cats = set(normalized_query.split()) & known_categories
            if image is None and requested_cats:
                existing_cats = {p["nama_kategori"].lower() for p in self._catalog.values()}
                if not (requested_cats & existing_cats):
                    return [], None

            q_vec = self._embed_texts([normalized_query])
            k = min(top_k, len(self._ordered_ids))
            scores, indices = self._index.search(q_vec, k)

            q_tokens = set(normalized_query.split())
            catalog_vocab: set[str] = set()
            for p in self._catalog.values():
                catalog_vocab.update(normalize_indonesian_text(p["nama_produk"]).split())
                catalog_vocab.update(normalize_indonesian_text(p["nama_kategori"]).split())
                catalog_vocab.update(normalize_indonesian_text(p["warna"]).split())

            # Apakah query menyebut kategori yang tidak punya 1 item pun di katalog (mis. "celana", "hoodie")?
            stop_words = {
                "ada", "apakah", "apa", "aja", "tidak", "masih", "tersedia", "stok", "ukuran",
                "warna", "katalog", "barang", "admin", "kakak", "tolong", "periksa", "lihat",
                "tampilkan", "pesan", "beli", "cari", "yang", "untuk", "buat", "di", "ke",
                "s", "m", "l", "xl", "semua", "pcs", "berapa", "sisa", "tinggal", "punya", "jual",
                "koleksi", "baju", "pakaian", "atasan", "bawahan", "outerwear", "thrift",
            }
            content_tokens = {t for t in q_tokens if len(t) > 1 and t not in stop_words}
            has_domain_overlap = bool(content_tokens & catalog_vocab)

            results: list[tuple[float, dict[str, Any]]] = []
            for raw_score, idx in zip(scores[0], indices[0]):
                if idx < 0 or idx >= len(self._ordered_ids):
                    continue
                pid = self._ordered_ids[int(idx)]
                prod = dict(self._catalog[pid])
                bonus = 0.0
                ukuran_norm = prod["ukuran"].lower()
                if ukuran_norm in q_tokens or (
                    prod["ukuran"] == "Semua Ukuran" and any(s in q_tokens for s in {"s", "m", "l", "xl"})
                ):
                    bonus += 0.15
                if prod["nama_kategori"].lower() in normalized_query:
                    bonus += 0.18
                if any(w in normalized_query for w in prod["warna"].lower().split()):
                    bonus += 0.14
                if any(w in normalized_query for w in prod["nama_produk"].lower().split() if len(w) > 2):
                    bonus += 0.18

                final_score = max(0.0, min(1.0, float(raw_score) * 0.65 + bonus))
                prod["score"] = round(final_score, 4)
                results.append((final_score, prod))

            results.sort(key=lambda x: x[0], reverse=True)
            if not results:
                return [], image_hints

            top_score = results[0][0]
            # Jika tidak ada kecocokan kata katalog sama sekali dan skor vektor rendah -> item tidak tersedia di katalog
            if image is None and not has_domain_overlap and top_score < 0.45:
                return [], None

            return [item for _, item in results], image_hints

    def find_stock_alternatives(
        self,
        target_product: dict[str, Any],
        max_alternatives: int = 3,
    ) -> list[dict[str, Any]]:
        """Mencari alternatif tersedia saat produk target habis (prioritas: tipe & ukuran sama beda warna -> tipe sama -> fashion sejenis)."""
        with self._lock:
            target_id = int(target_product["id"])
            target_cat = target_product["nama_kategori"]
            target_size = target_product["ukuran"]
            target_color = target_product["warna"]
            target_name = target_product["nama_produk"]
            related_cats = set(RELATED_FASHION_CATEGORIES.get(target_cat, []))

            candidates: list[tuple[float, dict[str, Any]]] = []
            for pid, raw in self._catalog.items():
                if pid == target_id or int(raw.get("stok_pcs", 0)) <= 0:
                    continue

                item = dict(raw)
                same_cat = item["nama_kategori"] == target_cat
                same_size = item["ukuran"] == target_size or item["ukuran"] == "Semua Ukuran" or target_size == "Semua Ukuran"
                diff_color = item["warna"].lower() != target_color.lower()
                same_name_base = item["nama_produk"].lower() == target_name.lower()

                if same_cat and same_size:
                    score = 0.95 if (same_name_base and diff_color) else (0.90 if diff_color else 0.85)
                    reason = "Tipe & ukuran sama, beda warna" if diff_color else "Tipe & ukuran sama yang tersedia"
                elif same_cat:
                    score = 0.78 if same_name_base else 0.72
                    reason = "Kategori sama, ukuran berbeda tersedia"
                elif item["nama_kategori"] in related_cats and same_size:
                    score = 0.65
                    reason = f"Fashion sejenis ({item['nama_kategori']}) ukuran cocok"
                elif item["nama_kategori"] in related_cats:
                    score = 0.55
                    reason = f"Fashion sejenis ({item['nama_kategori']}) tersedia"
                else:
                    continue

                item["score"] = round(score, 4)
                item["recommendation_reason"] = reason
                candidates.append((score, item))

            candidates.sort(key=lambda x: (x[0], int(x[1]["stok_pcs"])), reverse=True)
            return [item for _, item in candidates[:max_alternatives]]

