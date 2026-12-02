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
1. **Klasifikasi Tipe Pengguna & Multi-Intent Bahasa Indonesia + Slang:** Memahami chat informal/singkatan pelanggan Indonesia (`min`, `msh`, `ready`, `uk`, `gk/ga`, `ongkir`, dll.) dan mengarahkan pesan ke alur yang tepat (`tanya_produk`, `info_pemesanan`, `info_toko`, `keluhan`, `oot`, `sapaan_umum`, `permintaan_owner`).
2. **Multimodal RAG Katalog Tersinkron Real-Time:** Pencarian katalog berbasis teks/slang maupun gambar pakaian menggunakan **FAISS** dengan endpoint sinkronisasi stok (`POST /api/v1/rag/sync-stock`) agar jumlah `stok_pcs` selalu akurat saat backend memproses mutasi stok.
3. **Smart Restock Narrative & Multi-Tier Fallback:** Menghasilkan poin rekomendasi restock mingguan dan menangani pertanyaan *out-of-topic* (OOT) menggunakan **Gemini Proprietary API**, dengan fallback otomatis ke **model lokal open-source** saat terjadi batas kuota (`HTTP 429`) atau timeout, serta penerusan keluhan otomatis ke grup/channel Telegram privat pemilik toko.

---

## 2. Dataset, Preprocessing & Penanganan Ketidakseimbangan Kelas

- **Sumber Dataset:** `ai-service/data/intent_dataset.csv` (**259 baris unik** berbahasa Indonesia & ragam slang chat toko thrift, bebas istilah harga/laba).
- **Preprocessing (`app/services/text_normalization.py`):**
  - Normalisasi Unicode (`NFKC`) & case-folding (`lowercase`).
  - Penghapusan URL dan reduksi huruf berulang (mis. `halooo` $\rightarrow$ `halo`, `readyyy` $\rightarrow$ `ready`).
  - Normalisasi kamus slang/singkatan Indonesia (mis. `min/mimin` $\rightarrow$ `admin`, `uk/sz` $\rightarrow$ `ukuran`, `msh` $\rightarrow$ `masih`, `gk/ga/nggak` $\rightarrow$ `tidak`, `ongkir` $\rightarrow$ `ongkos kirim`, `cod` $\rightarrow$ `bayar di tempat`).
- **Distribusi Kelas & Class Imbalance:**
  - `tanya_produk` (55), `oot` (44), `info_pemesanan` (38), `info_toko` (33), `keluhan` (32), `sapaan_umum` (29), `permintaan_owner` (28) $\rightarrow$ rasio max/min **`1.96x`**.
  - `user_type`: `Customer` (231) vs `Owner` (28).
  - **Penanganan:** Pembagian data **stratified 80% train (207) / 20% held-out test (52)** untuk mencegah *data leakage*, dikombinasikan dengan **`class_weight='balanced'`** pada classifier dan validasi silang `StratifiedKFold (3-fold)` saat penyetelan hyperparameter (`C`).

---

## 3. Perbandingan Model Klasifikasi Intent (Main Quest)

### A. Benchmark Fine-Tuned Pretrained Indonesian Transformers (`scripts/benchmark_finetune.py`)

Untuk menghindari kelemahan *frozen sentence embeddings*, dilakukan *fine-tuning* penuh (`AutoModelForSequenceClassification`) dan evaluasi pada **52 sampel unseen held-out test set** ([`data/intent_test.csv`](./data/intent_test.csv), 0% tumpang tindih dengan data latih; hasil tersimpan di [`artifacts/finetune_benchmark.json`](./artifacts/finetune_benchmark.json)):

| Model Fine-Tuned | Slang Norm | Macro F1 | Weighted F1 | Accuracy | Errors (52) | E2E CPU Latency | Kasus `"Pesan Flanel Oversize"` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`indolem/indobertweet-base-uncased`** *(Dipilih untuk Produksi)* | Tidak | 0.9603 | 0.9605 | 96.15% | 2 | 33.74 ms | `tanya_produk` (**0.84**) |
| **`indobenchmark/indobert-base-p1`** | Ya | **0.9822** | **0.9805** | **98.08%** | **1** | 32.42 ms | `tanya_produk` (0.68) |
| **`cahya/distilbert-base-indonesian`** | Ya | 0.9650 | 0.9618 | 96.15% | 2 | **17.06 ms** | `tanya_produk` (0.46) |

- **Alasan Pemilihan `indolem/indobertweet-base-uncased`:**
  - Mencapai **`1.0000` F1** pada kelas krusial **`tanya_produk`** dan **`keluhan`** (menangkap keluhan slang seperti `"pesen uk S malah dikasih ukuran XL parah"` yang gagal dideteksi `indobert-base-p1` & `distilbert-base-indonesian`), serta memperoleh confidence tertinggi (`0.8433`) pada query pendek `"Pesan Flanel Oversize"` tanpa perlu distorsi normalisasi slang.

### B. Baseline Klasik & Cadangan Ringan (`scripts/train_intent.py`)

| Model / Konfigurasi | Macro F1 | Weighted F1 | Accuracy | Avg Latency (Classifier) | Catatan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Model C: Frozen Multilingual-MiniLM + Balanced LR (`C=3.0`)** | 0.9149 | 0.9226 | 0.9231 | `0.009 ms` *(head)* | Kurang akurat pada query pendek domain spesifik (`"Pesan Flanel Oversize"`). |
| **Model B: Slang-Norm + Word/Char TF-IDF + Calibrated LinearSVC (`balanced, C=0.5`)** | 0.8984 | 0.9020 | 0.9038 | `0.443 ms` | Disimpan sebagai model cadangan ringan/offline (`intent_fast_model.joblib`). |
| **Model A: Baseline Raw TF-IDF + LogisticRegression** | 0.7578 | 0.7693 | 0.7885 | `0.044 ms` | Tanpa normalisasi slang & tanpa `class_weight='balanced'`. |

- **Klasifikasi User Type (`Owner` vs `Customer`):** `TfidfVectorizer` (word + char_wb) + `LogisticRegression (class_weight='balanced', C=3.0)` mencapai **Macro F1 = `0.9392`** dan **Accuracy = `0.9808`**.

---

## 4. Uji Prompt Guardrails & Out-of-Topic (12 Kasus Uji)

Dijalankan via [`scripts/test_guardrails.py`](./scripts/test_guardrails.py) (`artifacts/guardrail_test_results.json`) — **12/12 LULUS**:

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
- **Dataset:** `ai-service/data/intent_dataset.csv` (dataset kurasi/sintetis tim A26-CS149 bebas data finansial) & seed katalog selaras [`../database/supabase_schema.sql`](../database/supabase_schema.sql)

---

## 6. Menjalankan Layanan & Pengujian

### Lokal (Virtualenv)
```bash
cd ai-service
./.venv/bin/python scripts/benchmark_finetune.py  # fine-tune & benchmark Transformer Indonesia
./.venv/bin/python scripts/train_intent.py        # latih baseline klasik & user-type classifier
./.venv/bin/python scripts/test_guardrails.py     # uji 12 prompt OOT
./.venv/bin/pytest tests/test_ai_service.py -v    # jalankan unit/integration tests
./.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```
- **Gradio Web UI (Bahasa Indonesia):** `http://127.0.0.1:8000/`
- **Swagger UI Interaktif:** `http://127.0.0.1:8000/docs`
- **Telegram Polling Lokal (tanpa HTTPS webhook):** `./.venv/bin/python scripts/run_telegram_polling.py`

### Docker Compose (dari root repositori)
```bash
cp .env.example .env
docker compose up --build
```

### Deployment ke Hugging Face Spaces
1. Buat Space baru di Hugging Face dengan SDK **`Docker`** (`app_port: 7860`).
2. Push isi folder `ai-service/` ke repository Space (file `.safetensors` tidak di-commit ke GitHub; unggah folder `artifacts/candidates/indobertweet-base-uncased` ke Hugging Face Model Repo Anda).
3. Tambahkan **Repository Secrets** di Space Settings:
   - `INTENT_HF_REPO_ID` (mis. `username/royalstore-indobertweet-intent` agar Space otomatis memuat checkpoint fine-tuned)
   - `GEMINI_API_KEY`, `LOCAL_LLM_BASE_URL`, `LOCAL_LLM_MODEL` (opsional)
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_COMPLAINT_CHAT_ID` (opsional)
   - `AI_SYNC_API_KEY` (opsional)

---

## 7. Kontrak API

Lihat [`API_CONTRACT.md`](./API_CONTRACT.md) untuk dokumentasi detail seluruh endpoint, format envelope JSON, validasi privasi UMKM (`422`), serta payload sinkronisasi stok untuk backend.
