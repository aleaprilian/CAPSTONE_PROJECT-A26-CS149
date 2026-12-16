from __future__ import annotations

import base64
import hashlib
import io
import json
import os
import threading
from pathlib import Path
from typing import Any

import httpx
import numpy as np
from PIL import Image

try:
    import faiss
except ImportError:
    faiss = None  # type: ignore[assignment]

try:
    from sklearn.feature_extraction.text import HashingVectorizer
except ImportError:
    HashingVectorizer = None  # type: ignore[assignment]

from app.services.store_knowledge import DEFAULT_SEED_PRODUCTS
from app.services.vision_service import ClothingVisionService
from app.services.text_normalization import normalize_indonesian_text

# Palet warna referensi pakaian Royal Thrift Store (RGB -> label Bahasa Indonesia)
_COLOR_PALETTE_RGB: dict[str, tuple[int, int, int]] = {
    "Hitam": (28, 28, 30), "Putih": (242, 242, 240), "Krem": (224, 206, 178), "Abu-abu": (140, 142, 146),
    "Biru Denim": (74, 108, 145), "Biru Denim Muda": (130, 152, 182), "Biru Tua": (28, 48, 86), "Biru Muda": (150, 190, 225),
    "Merah": (175, 48, 48), "Maroon": (110, 28, 42), "Pink": (232, 150, 170),
    "Oranye": (225, 120, 40), "Kuning": (230, 200, 70), "Ungu": (110, 70, 140),
    "Hijau": (62, 118, 78), "Hijau Army": (85, 92, 55),
    "Cokelat Muda": (176, 138, 102), "Cokelat": (110, 74, 48),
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


# Item fashion/pakaian lain yang TIDAK termasuk 6 kategori resmi RoyalStore (harus tetap dijawab "belum tersedia")
_UNAVAILABLE_FASHION_ITEMS: frozenset[str] = frozenset({
    "jaket", "jacket", "hoodie", "sweater", "sweatshirt", "kaos", "kaus", "tshirt", "t-shirt",
    "blazer", "jas", "rompi", "vest", "gamis", "abaya", "kaftan", "tunik", "hijab", "jilbab",
    "kerudung", "mukena", "daster", "piyama", "singlet", "tanktop", "legging", "jogger",
    "joger", "chino", "cargo", "swimsuit", "renang", "kebaya", "batik", "sarung", "koko",
})

# Kata konteks gaya/acara untuk Adaptive RAG (rekomendasi berbasis seluruh stok live tersinkron)
_CONTEXTUAL_RECOMMENDATION_WORDS: frozenset[str] = frozenset({
    "outfit", "ootd", "rekomendasi", "saran", "cocok", "kondangan", "kuliah", "ngampus",
    "kampus", "kerja", "kantor", "formal", "kasual", "casual", "santai", "hangout",
    "nongkrong", "jalan", "acara", "pesta", "wisuda", "date", "kencan", "liburan",
    "harian", "daily", "cerah", "gelap", "netral", "pastel", "elegan", "rapi", "simpel",
    "simple", "keren", "bagus", "populer", "terbanyak", "banyak", "pilihan", "model", "style",
    "wanita", "cewek", "pria", "cowok", "unisex", "kado", "hadiah",
})

# Kata pemicu & filler untuk mendeteksi pertanyaan stok/katalog umum (mis. "berikan informasi stok", "apa saja stok yang tersedia")
_GENERAL_STOCK_TRIGGER_WORDS: frozenset[str] = frozenset({
    "stok", "katalog", "produk", "tersedia", "ready", "koleksi", "daftar", "list",
    "baju", "pakaian", "barang", "atasan", "bawahan",
})
_GENERAL_QUERY_FILLER_WORDS: frozenset[str] = frozenset({
    "ada", "apakah", "apa", "aja", "saja", "tidak", "masih", "tersedia", "stok",
    "katalog", "barang", "admin", "kakak", "tolong", "periksa", "lihat", "tampilkan",
    "cek", "cari", "yang", "untuk", "buat", "di", "ke", "semua", "pcs", "berapa",
    "sisa", "tinggal", "punya", "jual", "koleksi", "baju", "pakaian", "atasan",
    "bawahan", "outerwear", "thrift", "berikan", "kasih", "info", "informasi",
    "daftar", "list", "produk", "ready", "dong", "ya", "nih", "min", "kak", "bisa",
    "tahu", "tau", "sekarang", "saat", "ini", "toko", "sini", "disini", "royal",
    "store", "nya", "sih", "gimana", "bagaimana", "mana", "seluruh", "lengkap",
    "terbaru", "sebutkan", "jelaskan", "tanya", "mau", "ingin", "minta",
})


def compute_stock_status(stok_pcs: int, batas_menipis: int = 3) -> str:
    if stok_pcs <= 0:
        return "Habis"
    if stok_pcs <= batas_menipis:
        return "Menipis"
    return "Tersedia"


def _rgb_ke_lab(rgb: np.ndarray) -> np.ndarray:
    c = np.asarray(rgb, dtype=np.float64).reshape(-1, 3) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = (c @ m.T) / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[:, 1] - 16, 500 * (f[:, 0] - f[:, 1]), 200 * (f[:, 1] - f[:, 2])], axis=1)


def _kelompok(px: np.ndarray, k: int, iterasi: int = 8) -> tuple[np.ndarray, np.ndarray]:
    """K-means sederhana yang deterministik (inisialisasi dari persentil kecerahan)."""
    lum = px @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    urut = px[np.argsort(lum)]
    pusat = np.stack([urut[int((len(urut) - 1) * (i + 0.5) / k)] for i in range(k)]).astype(np.float32)
    label = np.zeros(len(px), dtype=int)
    for _ in range(iterasi):
        label = np.argmin(((px[:, None, :] - pusat[None]) ** 2).sum(-1), axis=1)
        for j in range(k):
            if (label == j).any():
                pusat[j] = px[label == j].mean(axis=0)
    return pusat, label


def _warna_pakaian_rgb(image: Image.Image) -> np.ndarray:
    """Perkirakan warna pakaian: pisahkan dari latar (kelompok warna tepi foto yang dominan), lalu ambil kelompok warna terbesar."""
    img = image.convert("RGB")
    img.thumbnail((128, 128))
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape
    t = max(2, int(min(h, w) * 0.08))
    tepi = np.concatenate([arr[:t].reshape(-1, 3), arr[-t:].reshape(-1, 3), arr[:, :t].reshape(-1, 3), arr[:, -t:].reshape(-1, 3)])
    pusat_tepi, label_tepi = _kelompok(tepi, 4)
    jumlah = np.bincount(label_tepi, minlength=4)
    lab_pusat = _rgb_ke_lab(pusat_tepi)
    urut = [int(j) for j in np.argsort(-jumlah) if jumlah[j] > 0]
    latar_idx = [j for j in urut if np.linalg.norm(lab_pusat[j] - lab_pusat[urut[0]]) < 25.0]
    for j in urut:
        if sum(int(jumlah[i]) for i in latar_idx) >= 0.55 * len(tepi):
            break
        if j not in latar_idx:
            latar_idx.append(j)
    pusat_latar = pusat_tepi[latar_idx]
    lab_latar = _rgb_ke_lab(pusat_latar)
    lab_semua = _rgb_ke_lab(arr.reshape(-1, 3)).reshape(h, w, 3)
    jarak = np.min(np.linalg.norm(lab_semua[:, :, None, :] - lab_latar[None, None], axis=3), axis=2)
    lab_tepi = _rgb_ke_lab(tepi[np.isin(label_tepi, latar_idx)])
    sebaran = float(np.mean(np.min(np.linalg.norm(lab_tepi[:, None, :] - lab_latar[None], axis=2), axis=1)))
    ambang = min(30.0, max(14.0, 2.5 * sebaran))
    mask = jarak > ambang
    center_mask = mask[h // 4 : 3 * h // 4, w // 4 : 3 * w // 4]
    if mask.mean() < 0.06 or mask.mean() > 0.97 or center_mask.mean() < 0.25:            # latar tidak bisa dipisahkan: pakai area tengah
        mask = np.zeros((h, w), dtype=bool)
        mask[h // 4: 3 * h // 4, w // 4: 3 * w // 4] = True
    px = arr[mask]
    if len(px) < 30:
        warna = px.mean(axis=0) if len(px) else arr.reshape(-1, 3).mean(axis=0)
    else:
        pusat, label = _kelompok(px, 3)
        warna = np.median(px[label == int(np.bincount(label, minlength=3).argmax())], axis=0)
    # Foto redup membuat putih/abu terlihat lebih gelap. Koreksi hanya untuk warna netral, bukan warna berwarna.
    lab = _rgb_ke_lab(warna)[0]
    lum_latar = float(np.median(pusat_latar @ np.array([0.299, 0.587, 0.114], dtype=np.float32)))
    if np.hypot(lab[1], lab[2]) < 12 and lum_latar < 100:
        warna = np.clip(warna * min(1.5, 100.0 / max(lum_latar, 1.0)), 0, 255)
    return warna


def detect_dominant_color_from_image(image: Image.Image) -> tuple[str, np.ndarray]:
    """Mendeteksi warna pakaian: baju dipisahkan dari latar (dipelajari dari tepi foto), kelompok warna terbesar dicocokkan ke palet di ruang warna Lab."""
    warna = _warna_pakaian_rgb(image)
    lab = _rgb_ke_lab(warna)[0]
    nama = list(_COLOR_PALETTE_RGB)
    lab_palet = _rgb_ke_lab(np.array([_COLOR_PALETTE_RGB[n] for n in nama]))
    best_color = nama[int(np.argmin(np.linalg.norm(lab_palet - lab, axis=1)))]

    # Histogram warna 4x4x4 (64-d) ter-normalisasi untuk visual matching fallback (tidak berubah)
    arr = np.asarray(image.convert("RGB").resize((64, 64)), dtype=np.float32)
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


def _numpy_char_wb_hash_embed(texts: list[str], n_features: int = 384) -> np.ndarray:
    """Fallback ringan berbasis NumPy (char_wb n-gram 3-5) bila scikit-learn tidak terpasang (serverless)."""
    mat = np.zeros((len(texts), n_features), dtype=np.float32)
    for row_idx, text in enumerate(texts):
        for token in str(text).lower().split():
            padded = f" {token} "
            length = len(padded)
            for n in (3, 4, 5):
                if length < n:
                    continue
                for i in range(length - n + 1):
                    gram = padded[i : i + n]
                    digest = hashlib.blake2b(gram.encode("utf-8"), digest_size=4).digest()
                    bucket = int.from_bytes(digest, "little") % n_features
                    mat[row_idx, bucket] += 1.0
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms


class MultimodalCatalogRAGStore:
    """Vector DB (FAISS atau NumPy serverless fallback) + metadata store tersinkron untuk katalog RoyalStore."""

    def __init__(
        self,
        vector_store_dir: str | Path,
        embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        use_transformer: bool = True,
        seed_on_empty: bool = True,
    ) -> None:
        target_dir = Path("/tmp/royalstore_vector_store") if os.environ.get("VERCEL") else Path(vector_store_dir)
        try:
            target_dir.mkdir(parents=True, exist_ok=True)
        except OSError:
            target_dir = Path("/tmp/royalstore_vector_store")
            try:
                target_dir.mkdir(parents=True, exist_ok=True)
            except OSError:
                pass
        self.store_dir = target_dir
        self.metadata_path = self.store_dir / "catalog.json"
        self.faiss_path = self.store_dir / "catalog.faiss"

        self.embedding_model_name = embedding_model
        self.use_transformer = use_transformer
        self._lock = threading.RLock()
        self.vision = ClothingVisionService()
        self._st_encoder: Any | None = None
        self._hash_vectorizer = (
            HashingVectorizer(
                n_features=384,
                analyzer="char_wb",
                ngram_range=(3, 5),
                alternate_sign=False,
                norm="l2",
            )
            if HashingVectorizer is not None
            else None
        )

        self._catalog: dict[int, dict[str, Any]] = {}
        self._ordered_ids: list[int] = []
        self._index: Any | None = None
        self._vectors: np.ndarray | None = None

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
        if self._hash_vectorizer is not None:
            mat = self._hash_vectorizer.transform(texts).toarray().astype(np.float32)
            norms = np.linalg.norm(mat, axis=1, keepdims=True)
            norms[norms == 0] = 1.0
            return mat / norms
        return _numpy_char_wb_hash_embed(texts, n_features=384)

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
            self._vectors = None
            return
        docs = [self._product_to_document(self._catalog[pid]) for pid in self._ordered_ids]
        vecs = self._embed_texts(docs)
        self._vectors = vecs
        if faiss is not None:
            dim = vecs.shape[1]
            index = faiss.IndexFlatIP(dim)
            index.add(vecs)
            self._index = index
        else:
            self._index = None

    def _persist(self) -> None:
        serializable = {str(k): v for k, v in self._catalog.items()}
        try:
            self.metadata_path.write_text(
                json.dumps(serializable, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            if faiss is not None and self._index is not None:
                faiss.write_index(self._index, str(self.faiss_path))
        except OSError:
            pass

    def _load_or_seed(self, seed_on_empty: bool) -> None:
        with self._lock:
            loaded = False
            if self.metadata_path.exists():
                try:
                    raw = json.loads(self.metadata_path.read_text(encoding="utf-8"))
                    self._catalog = {int(k): v for k, v in raw.items()}
                    self._rebuild_index()
                    self._persist()
                    loaded = True
                except Exception:
                    self._catalog = {}
            if not loaded and seed_on_empty:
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

    def classify_clothing_detail(self, image: Image.Image) -> dict:
        """Kategori dari model ONNX (jika terpasang) dan warna dari palet; heuristik lama sebagai cadangan."""
        detected_color, _ = detect_dominant_color_from_image(image)
        if self.vision.ready:
            hasil = self.vision.predict(image)
            return {**hasil, "color": detected_color, "source": "model"}

        w, h = image.size
        aspect = h / max(w, 1)

        # Fallback ringan 6 kategori resmi (tanpa Jaket) bila bobot ONNX belum dimuat
        if aspect >= 1.35:
            detected_category, conf = "Dress", 0.72
        elif detected_color == "Biru Denim":
            detected_category, conf = "Celana", 0.76
        elif aspect <= 0.95:
            detected_category, conf = "Kemeja", 0.70
        else:
            detected_category, conf = "Blouse", 0.71
        return {"category": detected_category, "confidence": conf, "top3": [], "needs_review": True,
                "model_version": "heuristic", "color": detected_color, "source": "heuristic"}

    def classify_clothing_image(self, image: Image.Image) -> tuple[str, str, float]:
        """Kompatibel dengan pemanggil lama: (kategori, warna, confidence)."""
        d = self.classify_clothing_detail(image)
        return d["category"], d["color"], d["confidence"]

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
        """Pencarian multimodal RAG (teks + slang + konteks visual gambar) pada indeks FAISS/NumPy dengan filter relevansi ketat."""
        with self._lock:
            if not self._ordered_ids or (self._index is None and self._vectors is None):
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
            q_tokens = {t.strip("?!.,;:\"'()") for t in normalized_query.split()}
            q_tokens.discard("")
            requested_cats = q_tokens & known_categories
            if image is None and requested_cats:
                existing_cats = {p["nama_kategori"].lower() for p in self._catalog.values()}
                if not (requested_cats & existing_cats):
                    return [], None

            # Jika user secara eksplisit menanyakan jenis pakaian di luar 6 kategori resmi (mis. jaket, hoodie, kaos)
            if image is None and (q_tokens & _UNAVAILABLE_FASHION_ITEMS):
                return [], None

            # Adaptive RAG: jika user bertanya stok umum ("berikan informasi stok", "apa saja stok yang tersedia")
            # atau rekomendasi kontekstual/gaya ("baju buat kondangan", "outfit santai ngampus"),
            # berikan seluruh produk tersedia (stok > 0) sebagai grounded context agar Gemini menjawab luwes tanpa halu.
            is_general_stock_query = (
                image is None
                and not requested_cats
                and bool(q_tokens & _GENERAL_STOCK_TRIGGER_WORDS)
                and not (q_tokens - _GENERAL_QUERY_FILLER_WORDS)
            )
            is_contextual_rec_query = (
                image is None
                and not requested_cats
                and bool(q_tokens & _CONTEXTUAL_RECOMMENDATION_WORDS)
            )
            if is_general_stock_query or is_contextual_rec_query:
                available = [
                    dict(self._catalog[pid], score=0.95)
                    for pid in self._ordered_ids
                    if int(self._catalog[pid].get("stok_pcs", 0)) > 0
                ]
                # Jika user menyebut ukuran spesifik (mis. "outfit ngampus ukuran M"), prioritaskan ukuran itu dulu
                requested_sizes = q_tokens & {"s", "m", "l", "xl"}
                if requested_sizes:
                    sized = [
                        item for item in available
                        if item["ukuran"].lower() in requested_sizes or item["ukuran"] == "Semua Ukuran"
                    ]
                    if sized:
                        available = sized
                available.sort(key=lambda item: int(item.get("stok_pcs", 0)), reverse=True)
                limit = max(top_k, 15)
                return available[:limit], None

            q_vec = self._embed_texts([normalized_query])
            k = min(top_k, len(self._ordered_ids))
            if self._index is not None:
                scores, indices = self._index.search(q_vec, k)
            else:
                sims = (self._vectors @ q_vec[0]).astype(np.float32)
                top_idx = np.argsort(-sims)[:k]
                scores = np.array([sims[top_idx]], dtype=np.float32)
                indices = np.array([top_idx], dtype=np.int64)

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

