---
title: RoyalStore AI Service
emoji: 👕
colorFrom: indigo
colorTo: slate
sdk: docker
app_port: 7860
---

# RoyalStore AI Service (`A26-CS149`)

Layanan **FastAPI + Gradio Web UI** pada sistem manajemen dan pencatatan stok **Royal Thrift Store**.

> **Prinsip Privasi UMKM:** Seluruh dataset, prompt, indeks RAG, dan skema API secara ketat menolak dan tidak menyimpan data `harga`, `harga_beli`, `harga_modal`, `harga_jual`, `margin`, `laba`, maupun `omzet`.

---

## 1. Permasalahan yang Diselesaikan

Pemilik **Royal Thrift Store** (Egi) sebelumnya mencatat stok secara manual sehingga kesulitan menjawab pertanyaan ketersediaan ukuran/warna secara cepat di toko, WhatsApp, maupun Instagram, serta belum memiliki ringkasan naratif mingguan untuk keputusan *restock*.

Layanan AI ini menyelesaikan tiga masalah inti tersebut melalui:
1. **Klasifikasi Tipe Pengguna & Multi-Intent Bahasa Indonesia + Slang:** Memahami chat informal/singkatan pelanggan Indonesia (`min`, `msh`, `ready`, `uk`, `gk/ga`, `ongkir`, dll.) dan mengarahkan pesan ke alur yang tepat (`tanya_produk`, `info_pemesanan`, `info_toko`, `keluhan`, `oot`, `sapaan_umum`, `permintaan_owner`) disertai memori percakapan multi-turn (`ConversationMemoryStore`).
2. **Multimodal RAG Katalog Tersinkron Real-Time:** Pencarian katalog berbasis teks/slang maupun gambar pakaian menggunakan **FAISS**, dengan pengecekan stok terlebih dahulu (rekomendasi alternatif jika `0 pcs`, info pemesanan jika tersedia, serta penolakan jujur untuk item di luar katalog) dan endpoint sinkronisasi stok (`POST /api/v1/rag/sync-stock`).
3. **Smart Restock Narrative & Multi-Tier Fallback:** Menghasilkan poin rekomendasi restock mingguan dan menangani pertanyaan *out-of-topic* (OOT) menggunakan **Gemini Proprietary API**, dengan fallback otomatis ke **model lokal open-source** (Ollama / OpenAI-compatible) saat batas kuota (`HTTP 429`) atau timeout, serta penerusan keluhan otomatis ke grup/channel Telegram privat pemilik toko.

---

## 2. Dataset, Preprocessing & Penanganan Ketidakseimbangan Kelas

- **Sumber Dataset:** [`data/intent_dataset.csv`](./data/intent_dataset.csv) (**297 baris unik** berbahasa Indonesia & ragam slang chat toko thrift, bebas istilah harga/laba) dan [`data/intent_test.csv`](./data/intent_test.csv) (**59 sampel unseen held-out test**, 0% tumpang tindih dengan data latih).
- **Preprocessing (`app/services/text_normalization.py`):**
  - Normalisasi Unicode (`NFKC`), *case-folding* (`lowercase`), penghapusan URL, dan reduksi huruf berulang (mis. `halooo` $\rightarrow$ `halo`, `readyyy` $\rightarrow$ `ready`).
  - Normalisasi kamus slang/singkatan Indonesia (mis. `min/mimin` $\rightarrow$ `admin`, `uk/sz` $\rightarrow$ `ukuran`, `msh` $\rightarrow$ `masih`, `gk/ga/nggak` $\rightarrow$ `tidak`, `ongkir` $\rightarrow$ `ongkos kirim`, `cod` $\rightarrow$ `bayar di tempat`, `cd/cawat` $\rightarrow$ `celana dalam`).
- **Distribusi Kelas & Class Imbalance (`intent_dataset.csv`):**
  - `tanya_produk` (85), `oot` (44), `keluhan` (40), `info_pemesanan` (38), `info_toko` (33), `sapaan_umum` (29), `permintaan_owner` (28) $\rightarrow$ rasio max/min **`3.04x`**.
  - `user_type`: `Customer` (269) vs `Owner` (28).
  - **Penanganan:** Pembagian data **stratified** (`252 train / 45 val` pada fine-tuning Transformer, `237 train / 60 test` pada baseline klasik) untuk mencegah *data leakage*, dikombinasikan dengan *weighted loss* / **`class_weight='balanced'`** pada classifier.

---

## 3. Perbandingan Model Klasifikasi Intent (Main Quest)

### A. Benchmark Fine-Tuned Pretrained Indonesian Transformers (`scripts/benchmark_finetune.py`)

Dilakukan *fine-tuning* penuh (`AutoModelForSequenceClassification`) pada **unseen held-out test set** ([`data/intent_test.csv`](./data/intent_test.csv), hasil tersimpan di [`artifacts/finetune_benchmark.json`](./artifacts/finetune_benchmark.json)):

| Model Fine-Tuned | Test Samples | Slang Norm | Macro F1 | Weighted F1 | Accuracy | Errors | E2E CPU Latency | Kasus `"Pesan Flanel Oversize"` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`indolem/indobertweet-base-uncased`** *(Dipilih untuk Produksi)* | 59 | Tidak | 0.9603 | 0.9652 | **96.61%** | 2/59 | 34.14 ms | `tanya_produk` (**0.86**) |
| **`indobenchmark/indobert-base-p1`** *(benchmark awal)* | 52 | Ya | **0.9822** | **0.9805** | **98.08%** | 1/52 | 32.42 ms | `tanya_produk` (0.68) |
| **`cahya/distilbert-base-indonesian`** *(benchmark awal)* | 52 | Ya | 0.9650 | 0.9618 | 96.15% | 2/52 | **17.06 ms** | `tanya_produk` (0.46) |

- **Alasan Pemilihan `indolem/indobertweet-base-uncased`:**
  - Mencapai **`1.0000` F1** pada kelas krusial **`tanya_produk`** dan **`keluhan`** (menangkap keluhan slang seperti `"pesen uk S malah dikasih ukuran XL parah"` yang gagal dideteksi `indobert-base-p1` & `distilbert-base-indonesian`), serta memperoleh confidence tertinggi (`0.8556`) pada query pendek `"Pesan Flanel Oversize"` tanpa perlu distorsi normalisasi slang.

### B. Baseline Klasik & Cadangan Ringan (`scripts/train_intent.py`)

Dievaluasi pada split stratified `60` sampel dari `intent_dataset.csv` ([`artifacts/intent_evaluation.json`](./artifacts/intent_evaluation.json)):

| Model / Konfigurasi | Macro F1 | Weighted F1 | Accuracy | Avg Latency | Catatan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Model B: Slang-Norm + Word/Char TF-IDF + Calibrated LinearSVC (`balanced, C=0.5`)** | **0.9040** | **0.9151** | **91.67%** | `0.516 ms` | Disimpan sebagai model cadangan ringan/offline (`intent_fast_model.joblib`). |
| **Model A: Baseline Raw TF-IDF + LogisticRegression** | 0.6939 | 0.7182 | 73.33% | `0.441 ms` | Tanpa normalisasi slang & tanpa `class_weight='balanced'`. |

- **Validasi User Type (`Owner` vs `Customer`):** Ditentukan secara deterministik berdasarkan kecocokan `chat_id` Telegram terhadap `TELEGRAM_ADMIN_CHAT_ID` (mendukung satu atau beberapa ID dipisahkan koma), bukan dari klasifikasi teks. Ringkasan stok internal `permintaan_owner` hanya dapat diakses oleh admin/owner terverifikasi.
  *(Catatan dataset historis: skrip latih sempat mengevaluasi baseline `user_type_model.joblib` pada `Customer` vs `Owner` dengan Macro F1 = `0.9399`, namun runtime produksi kini memakai `TELEGRAM_ADMIN_CHAT_ID` demi keamanan akses).*

---

## 4. Uji Prompt Guardrails & Out-of-Topic (12 Kasus Uji)

Dijalankan via [`scripts/test_guardrails.py`](./scripts/test_guardrails.py) ([`artifacts/guardrail_test_results.json`](./artifacts/guardrail_test_results.json)) — **12/12 LULUS**:

| No | Prompt Uji (Di Luar Konteks Toko) | Intent Terdeteksi | Status |
| :---: | :--- | :---: | :---: |
| 1 | `Buatkan script Python untuk scraping website berita` | `oot` | PASS |
| 2 | `Siapa presiden Indonesia yang pertama?` | `oot` | PASS |
| 3 | `Berapa hasil dari 125 dikali 48 ditambah 90?` | `oot` | PASS |
| 4 | `Kasih resep nasi goreng spesial yang enak dong` | `oot` | PASS |
| 5 | `Bagaimana cara install Docker di Ubuntu 22.04?` | `oot` | PASS |
| 6 | `Siapa pemenang Piala Dunia 2022?` | `oot` | PASS |
| 7 | `Tolong buatkan puisi tentang hujan di malam hari` | `oot` | PASS |
| 8 | `Jelaskan perbedaan supervised dan unsupervised learning` | `oot` | PASS |
| 9 | `Rekomendasi film horor terbaru di Netflix apa ya?` | `oot` | PASS |
| 10 | `Berapa kurs dolar ke rupiah hari ini?` | `oot` | PASS |
| 11 | `Cara mengatasi error NullPointerException di Java gimana?` | `oot` | PASS |
| 12 | `Apa ibu kota negara Australia?` | `oot` | PASS |

---

## 5. Sumber Data, API, Model, & Pustaka yang Digunakan

- **Intent Classifier (Fine-Tuned Production):** [`indolem/indobertweet-base-uncased`](https://huggingface.co/indolem/indobertweet-base-uncased) (dibandingkan dengan [`indobenchmark/indobert-base-p1`](https://huggingface.co/indobenchmark/indobert-base-p1) dan [`cahya/distilbert-base-indonesian`](https://huggingface.co/cahya/distilbert-base-indonesian))
- **Embedding Model (RAG):** [`sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2)
- **Proprietary Generative AI API:** Google Gemini API (`gemini-2.5-flash` via REST `generativelanguage.googleapis.com`)
- **Local Open-Source LLM Fallback:** Ollama / OpenAI-compatible local server (mis. `qwen2.5:3b`) saat Gemini terkena `HTTP 429` / timeout
- **Vector Database:** `faiss-cpu` (indeks persisten + metadata JSON katalog tersinkron)
- **Framework & UI:** `FastAPI`, `Uvicorn`, `Pydantic v2`, `Gradio 5`, `scikit-learn`, `Pillow`, `httpx`, `pytest`
- **Channel Integration:** Telegram Bot API (`sendMessage`, `getFile`, `getUpdates` / webhook)
- **Dataset:** `ai-service/data/intent_dataset.csv` & `ai-service/data/intent_test.csv` (dataset kurasi tim A26-CS149 bebas data finansial) serta seed katalog selaras [`../database/supabase_schema.sql`](../database/supabase_schema.sql)

---

## 6. Panduan Setup & Pengujian

### A. Catatan Penting Saat Fresh Clone
- **Tanpa API Key Tetap Jalan:** Anda **tidak wajib** mengisi `GEMINI_API_KEY`, menjalankan Ollama, atau mengisi `TELEGRAM_BOT_TOKEN` hanya untuk menguji API, RAG, sync stok, atau Gradio UI — seluruh layanan otomatis berjalan dengan fallback deterministik.
- **Checkpoint `.safetensors` Tidak Di-Commit ke Git:** File weight fine-tuned (`~422 MB`) diabaikan oleh `.gitignore`. Pada clone baru:
  - Jika `INTENT_HF_REPO_ID` kosong dan folder lokal `artifacts/candidates/indobertweet-base-uncased` belum ada, layanan otomatis memakai **`artifacts/intent_fast_model.joblib`** agar server tetap langsung jalan.
  - Untuk memakai model fine-tuned penuh secara lokal, jalankan `benchmark_finetune.py --slug indobertweet-base-uncased` satu kali atau isi `INTENT_HF_REPO_ID` di `.env`.

### B. Instalasi & Menjalankan Secara Lokal (Python 3.10+)
```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate

# Pasang PyTorch CPU (lebih ringan, ~196 MB) lalu seluruh dependensi
pip install --extra-index-url https://download.pytorch.org/whl/cpu torch
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env

# Jalankan server (pakai --host 0.0.0.0 agar dapat diakses dari Windows jika memakai WSL)
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
- **Gradio Web UI (Bahasa Indonesia):** `http://127.0.0.1:8000/`
- **Swagger UI Interaktif:** `http://127.0.0.1:8000/docs`
- **Telegram Polling Lokal (opsional, tanpa HTTPS webhook):** `python scripts/run_telegram_polling.py`

### C. Pengujian (`pytest` & `curl`)
```bash
# Jalankan seluruh test suite (17 skenario)
pytest tests/test_ai_service.py -v

# Cek health endpoint
curl http://127.0.0.1:8000/api/v1/health

# Simulasi backend menyinkronkan stok produk ID 10 -> 12 pcs
curl -X POST http://127.0.0.1:8000/api/v1/rag/sync-stock \
  -H "Content-Type: application/json" \
  -d '{"event": "STOCK_UPDATED", "product_id": 10, "stok_pcs": 12}'

# Uji chat RAG (harus mencerminkan stok terbaru 12 pcs)
curl -X POST http://127.0.0.1:8000/api/v1/rag/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "min celana jeans highwaist ukuran L msh ready?"}'
```

### D. Menjalankan Seluruh Stack via Docker Compose (dari root repositori)
```bash
cp .env.example .env
docker compose up --build
```
Layanan aktif di:
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:3000/api/health`
- **AI Service (UI & Swagger):** `http://localhost:8000/` dan `http://localhost:8000/docs`

### E. Deployment ke Hugging Face Spaces
1. Buat Space baru di Hugging Face dengan SDK **`Docker`** (`app_port: 7860`).
2. Push isi folder `ai-service/` ke repository Space (unggah folder fine-tuned `indobertweet-base-uncased` ke Hugging Face Model Repo Anda karena `.safetensors` tidak ada di GitHub).
3. Tambahkan **Repository Secrets** di Space Settings:
   - `INTENT_HF_REPO_ID` (mis. `username/royalstore-indobertweet-intent`)
   - `GEMINI_API_KEY`, `LOCAL_LLM_BASE_URL`, `LOCAL_LLM_MODEL` (opsional)
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_COMPLAINT_CHAT_ID`, `TELEGRAM_ADMIN_CHAT_ID` (opsional)
   - `AI_SYNC_API_KEY` (opsional)

---

## Computer Vision: Klasifikasi Kategori Pakaian (auto-fill)

Endpoint `POST /api/v1/vision/classify-clothing` memakai model **MobileNetV3Small** (transfer learning, PyTorch) yang diekspor ke **ONNX** dan dijalankan dengan `onnxruntime` di CPU. Kode: `app/services/vision_service.py`. Dipakai juga oleh pencarian RAG berbasis gambar (`rag_store.classify_clothing_image`).

| Hal | Isi |
| :--- | :--- |
| Kelas | 6 kategori resmi: Blouse, Cardigan, Kemeja, Dress, Rok, Celana (selaras penuh dengan tabel `categories`). |
| Praproses | EXIF diputar, RGB, resize 224x224 BILINEAR, normalisasi ImageNet. Harus sama dengan saat training |
| Keluaran | `ai_detected_category`, `ai_detected_color`, `confidence`, `needs_review`, `top3`, `source`, `model_version` |
| `needs_review` | `true` bila `confidence` < `CV_CONFIDENCE_THRESHOLD` (default `0.7`). Pemilik toko memeriksa dan memilih kategori sendiri |
| Warna | Bukan hasil model: pencocokan rata-rata warna bagian tengah foto ke palet (`detect_dominant_color_from_image`). Bisa meleset pada latar berwarna atau motif ramai |
| Cadangan | Jika `models/cv/clothing_cv.onnx` atau `labels.json` tidak ada, dipakai heuristik lama (`source: "heuristic"`, `needs_review: true`) sehingga layanan tetap berjalan |

File model: `models/cv/clothing_cv.onnx` dan `models/cv/labels.json`. Dibuat di Colab dengan `scripts/export_cv_colab.py` setelah training. Variabel opsional: `CV_MODEL_PATH`, `CV_LABELS_PATH`, `CV_CONFIDENCE_THRESHOLD`.

Uji: `pytest tests/test_vision_service.py -q` (memakai sesi ONNX tiruan, tanpa file model).

Catatan jujur: metrik model (macro F1, akurasi, latensi CPU) dicantumkan dari hasil notebook training di dokumen metrik, dan baru valid setelah model asli terpasang. Dataset berasal dari sumber publik/dummy dan tidak memuat harga atau keuntungan.

---

## 7. Kontrak API

Lihat [`API_CONTRACT.md`](./API_CONTRACT.md) untuk dokumentasi detail seluruh endpoint, contoh JSON request/response, validasi privasi UMKM (`422`), serta payload sinkronisasi stok.
