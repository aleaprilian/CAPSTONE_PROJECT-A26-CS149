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

Evaluasi dilakukan pada **held-out test set yang sama (52 sampel)** dengan skrip [`scripts/train_intent.py`](./scripts/train_intent.py) (hasil tersimpan di [`artifacts/intent_evaluation.json`](./artifacts/intent_evaluation.json)):

| Model / Konfigurasi | Macro F1 | Weighted F1 | Accuracy | Avg Latency (Classifier) | Catatan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Model C: Multilingual-MiniLM Embeddings + Balanced LR (`C=3.0`)** *(Terpilih)* | **0.9149** | **0.9226** | **0.9231** | `0.009 ms` *(head)* | Semantik lintas variasi slang terbaik (`info_pemesanan`, `oot`, `permintaan_owner` = `1.00`). |
| **Model B: Slang-Norm + Word/Char TF-IDF + Calibrated LinearSVC (`balanced, C=0.5`)** | 0.8984 | 0.9020 | 0.9038 | `0.443 ms` | Disimpan sebagai model cadangan ringan/offline (`intent_fast_model.joblib`). |
| **Model A: Baseline Raw TF-IDF + LogisticRegression** | 0.7578 | 0.7693 | 0.7885 | `0.044 ms` | Tanpa normalisasi slang & tanpa `class_weight='balanced'`; lemah pada slang & kelas minoritas. |

- **Alasan Pemilihan Model C:** Memberikan **Macro F1 tertinggi (`0.9149`)** dan **Accuracy (`92.31%`)**, meningkat `+0.1571` Macro F1 dibanding baseline Model A, serta tetap tangguh terhadap variasi kalimat slang yang tidak persis sama dengan kata di data latih.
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

- **Embedding Model:** [`sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2)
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
./.venv/bin/python scripts/train_intent.py       # latih & bandingkan model
./.venv/bin/python scripts/test_guardrails.py    # uji 12 prompt OOT
./.venv/bin/pytest tests/test_ai_service.py -v   # jalankan unit/integration tests
./.venv/bin/uvicorn app.main:app --reload --port 8000
```
- **Gradio Web UI (Bahasa Indonesia):** `http://localhost:8000/`
- **Swagger UI Interaktif:** `http://localhost:8000/docs`
- **Telegram Polling Lokal (tanpa HTTPS webhook):** `./.venv/bin/python scripts/run_telegram_polling.py`

### Docker Compose (dari root repositori)
```bash
cp .env.example .env
docker compose up --build
```

---

## 7. Kontrak API

Lihat [`API_CONTRACT.md`](./API_CONTRACT.md) untuk dokumentasi detail seluruh endpoint, format envelope JSON, validasi privasi UMKM (`422`), serta payload sinkronisasi stok untuk backend.
