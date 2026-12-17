# CAPSTONE PROJECT — A26-CS149 (RoyalStore)

**Sistem Manajemen dan Pencatatan Stok Pakaian Berbasis Digital — Royal Thrift Store**  
Program **Asah 2026** *led by Dicoding supported by GoTo*

> **Prinsip Privasi UMKM:** Seluruh database, REST API, dashboard analitik, dataset, dan prompt AI dirancang **100% berbasis kuantitas fisik (`pcs`) tanpa menyimpan atau memproses harga modal, harga jual, omzet, margin keuntungan, maupun identitas pribadi pelanggan**.

---

## Tautan Produksi Cloud (Live — 100% Gratis Tanpa Kartu Kredit)

Seluruh layanan inti RoyalStore telah aktif secara publik dan terintegrasi *end-to-end*:

| Layanan | Platform | Tautan Live |
| :--- | :--- | :--- |
| **Website Utama (Custom Domain)** | Vercel *(Hobby)* + `.my.id` | https://royalstore.my.id (`https://www.royalstore.my.id`) |
| **Website Alternatif (Vercel URL)** | Vercel *(Hobby)* | https://capstone-project-a26-cs-149.vercel.app |
| **Backend REST API** | Vercel Serverless *(Node.js)* | https://capstone-project-a26-cs-149-av45.vercel.app/api/v1/health |
| **Dokumentasi API Backend (Swagger)** | Vercel Serverless | https://capstone-project-a26-cs-149-av45.vercel.app/api/docs |
| **AI Service (CV ONNX + RAG + Gemini)** | Vercel Serverless *(Python 3.12)* | https://capstone-project-a26-cs-149-9y1z-lilac.vercel.app/docs |
| **Bot Telegram Asisten Pelanggan** | Telegram Webhook *(24/7)* | https://t.me/royalthrift_store_bot |
| **Desain UI / App Mockup** | Figma | https://www.figma.com/design/5wnJEFp9F757ImzGztaLLJ |
| **Database PostgreSQL** | Supabase Cloud *(Free Tier)* | Terhubung live (`STORAGE_MODE=supabase`, 6 kategori resmi) |

### Tautan Model Machine Learning & AI (Google Drive)

Sesuai ketentuan *Asah 2026 Capstone Playbook*, paket file model AI/ML tersedia di Google Drive (akses baca & unduh diberikan kepada `capstone@student.devacademy.id`):

- **Unduh Model ML/AI:** https://drive.google.com/file/d/1spczTakDGV5HUtDPepdWeOcyUAev2Kad/view?usp=sharing
- **Cara Memuat Model Secara Lokal:**
  1. Model CV ONNX (`mobilenetv3small-ensemble3-v4`, `17,5 MB` / `18,3 MB` desimal) juga sudah tersimpan langsung di `ai-service/models/cv/clothing_cv.onnx` bersama `labels.json` dan otomatis dimuat oleh `ClothingVisionService` (`CV_MODEL_PATH` opsional).
  2. Jika mengunduh arsip model tambahan dari tautan Google Drive di atas (termasuk bobot/artefak model AI), ekstrak dan letakkan pada direktori `ai-service/models/cv/` atau `ai-service/artifacts/` sesuai panduan di [`ai-service/README.md`](./ai-service/README.md).

---

## Anggota Tim (`roadtogoto`)

| ID | Nama | Learning Path |
| :--- | :--- | :--- |
| `FS308B6Y0130` | Ale Aprilian Putra Anton | AI Full-Stack Developer *(Team Leader)* |
| `FS308B6X0874` | Kenhairani Baeha | AI Full-Stack Developer |
| `FS308B6X1703` | T. Syarifah Gita Azzahra | AI Full-Stack Developer |
| `AE308B6X1332` | Nasywa Razhan Deethia | Next-Gen AI Engineer |
| `AE704B6Y1785` | Yanuarizal Kurnia | Next-Gen AI Engineer |
| `DS200B6Y1593` | Rizky Andrian | Data Science Specialist |

---

## Arsitektur & Struktur Proyek

Seluruh modul diselaraskan pada **6 kategori pakaian resmi**: **`Blouse`, `Cardigan`, `Kemeja`, `Dress`, `Rok`, `Celana`**.

```text
CAPSTONE_PROJECT-A26-CS149/
├── database/
│   ├── supabase_schema.sql      # Skema PostgreSQL Supabase (8 tabel, view, trigger, RPC atomik)
│   └── migrations/              # Migrasi idempoten (email & OTP reset password, kanal penjualan dinamis)
├── backend/                     # REST API Node.js + Express + Supabase + AI Bridge
│   ├── src/
│   │   ├── config/              # Konfigurasi env & client Supabase
│   │   ├── controllers/         # Auth, Settings, Products, Mutations, Notifications, Analytics, Restock, AI
│   │   ├── middlewares/         # Async handler & global error normalizer
│   │   ├── repositories/        # Supabase repository & in-memory fallback store
│   │   ├── routes/              # Routing /api/v1/*, /api/*, & Swagger UI (/api/docs)
│   │   ├── services/            # aiBridgeService (timeout, retry 429/503, weekly cache, fallback), emailService (SMTP OTP)
│   │   └── utils/               # Validasi skema, guardrail privasi, auth crypto (scrypt + JWT)
│   ├── postman/                 # Koleksi Postman siap impor
│   ├── scripts/                 # verify_supabase_live.mjs (uji E2E langsung ke Supabase Cloud)
│   ├── tests/                   # 11/11 pengujian otomatis (node --test)
│   └── README.md
├── frontend/                    # Web Publik & Dashboard Admin (React 19 + Vite 8 + Tailwind CSS 4)
│   ├── src/
│   │   ├── components/          # Sidebar, Topbar, ProductTable, TabelTransaksi, TabelRestock, TrenPenjualanChart, ChatWidget, dll.
│   │   ├── context/             # AuthContext, ProductContext, PengaturanContext, ToastContext
│   │   ├── i18n/                # Sistem dwibahasa ID/EN terpisah untuk Admin & Pelanggan
│   │   ├── pages/
│   │   │   ├── public/          # Katalog Publik (kolase Koleksi Terlaris), Detail Produk, Cara Pemesanan, Info Lokasi
│   │   │   ├── auth/            # Masuk, Lupa Kata Sandi (OTP Email), Verifikasi Kode, Atur Ulang Sandi
│   │   │   └── admin/           # Beranda, Produk (CRUD + Foto + CV AI), Transaksi (Catat/Ubah/Hapus), Analitik, Rekomendasi Restock, Pengaturan, Profil
│   │   └── services/            # Dual-mode (VITE_USE_MOCK=true/false) Axios REST API clients
│   ├── vercel.json              # SPA routing rewrite untuk deploy Vercel
│   └── README.md
├── ai-service/                  # Layanan FastAPI AI (CV Auto-Fill, Intent, Multimodal RAG, Restock, Telegram)
│   ├── app/                     # FastAPI entrypoint, Pydantic schemas, Gradio Web UI
│   ├── artifacts/               # Hasil evaluasi intent, benchmark fine-tuning, & 10+ uji guardrails
│   ├── notebooks/               # Colab notebook pelatihan CV Auto-Fill 6 kategori (MobileNetV3)
│   ├── scripts/                 # Fine-tuning, benchmark, guardrails test, Telegram polling
│   ├── API_CONTRACT.md          # Kontrak API integrasi Backend <-> AI Service
│   ├── Dockerfile               # Siap Docker Compose & Hugging Face Spaces (port 7860)
│   └── README.md
├── data-science/                # Pipeline Data, EDA, & Forecasting Permintaan Unit (6 Kategori)
│   ├── analysis/                # Notebook EDA, benchmark forecasting (MAE & RMSE), & grafik
│   ├── data/                    # Dataset bersih 6 kategori & train/val/test split
│   ├── scripts/                 # Generator, feature builder, validator otomatis, & benchmark model
│   ├── seed/                    # Seed restock_forecasts siap impor ke Supabase
│   └── README.md
├── docs/
│   └── E2E_AND_UAT_CHECKLIST.md # Rekap pengujian integrasi E2E live & lembar UAT UMKM (Week 4)
├── docker-compose.yml           # Orkestrasi db, backend, ai-service, & frontend
└── README.md
```

---

## Ringkasan Progres (Minggu 1 – Minggu 4 / Final)

| Modul | Status | Ringkasan Fitur & Verifikasi |
| :--- | :---: | :--- |
| **Database (`database/`)** | ✅ Live | 8 tabel PostgreSQL di Supabase Cloud + 2 migrasi idempoten (`database/migrations/`), view `v_products_with_status`, trigger sinkronisasi notifikasi dinamis, RPC atomik anti-minus `record_stock_sale` & `record_stock_in`, email & OTP reset password, kanal penjualan dinamis (`kanal_aktif`), dan 6 kategori resmi. |
| **Backend (`backend/`)** | ✅ 11/11 + 11/11 Live PASS | Seluruh endpoint `/api/v1/*` lengkap: Auth JWT + Email Pemulihan & **OTP 6-digit via Gmail SMTP (`nodemailer`)**, CRUD Produk (**Joi Validation** + upload foto otomatis ke **Supabase Storage**), Mutasi Stok Atomik termasuk **Edit & Hapus Transaksi (`GET/PUT/DELETE /mutations/:id`) dengan rekonsiliasi stok**, **Kanal Penjualan Dinamis**, Notifikasi, Analitik Non-Finansial berfilter kategori/kanal/ukuran, Restock (*Weekly DB Cache* + *Rule-Based Fallback*), CV Auto-Fill, Chat RAG, Swagger UI (`/api/docs`), & Postman Collection. |
| **Frontend (`frontend/`)** | ✅ Build PASS | Area Publik (Katalog dengan **kolase foto adaptif ala Spotify** di Koleksi Terlaris, Detail Produk, Cara Pemesanan, Info Lokasi, ChatWidget AI, & toggle **`ID \| EN` publik terpisah**) + seluruh 7 halaman Admin (**Beranda, Produk + Tambah/Ubah Foto & CV AI Scanner, Transaksi, Analitik Penjualan berfilter, Rekomendasi Restock, Pengaturan dengan Live Theme Preview Terang/Gelap & bahasa admin terpisah, Profil dengan Email & Kanal Aktif dinamis**) memakai Tailwind CSS v4 + **Radix UI** (`Dialog`, `Switch`), **responsif penuh (Mobile Card View di seluruh tabel Admin, Tablet, Desktop)**, terhubung live (`VITE_USE_MOCK=false`). |
| **AI Service (`ai-service/`)** | ✅ Live + ONNX | FastAPI + Pydantic v2: Model CV ONNX 6 kategori (`mobilenetv3small-ensemble3-v4`; macro-F1 foto toko 0.73, top-3 0.92, ambang `0.6`), Multimodal RAG, Intent Bahasa Indonesia + slang (`indobertweet`, Macro-F1 `0.9603`), Smart Restock Narrative (`gemini-3.5-flash-lite` + Fallback), Guardrails **12/12 PASS**, & Telegram Webhook (`@royalthrift_store_bot`). |
| **Data Science (`data-science/`)** | ✅ Tervalidasi | **⚠️ Data Sintetis** *(disetujui Advisor karena data transaksi historis toko tidak tersedia; bukan catatan operasional nyata Egi)* — split berbasis waktu 6 kategori bebas harga, 38 pemeriksaan otomatis, benchmark 4 model forecasting (`MAE 1.122`, `RMSE 1.629`), & seed `restock_forecasts_seed.csv`. Sumber, kamus data, asumsi, & batasan: [`data-science/DATA_README.md`](./data-science/DATA_README.md) & [`data-science/README.md`](./data-science/README.md). |

---

## Metrik & Evaluasi Model CV Auto-Fill (Klasifikasi Kategori Pakaian)

Penanggung jawab: Nasywa Razhan Deethia (AE). Model **MobileNetV3Small** (transfer learning, PyTorch) diekspor ke **ONNX** dan dijalankan dengan `onnxruntime` di CPU. Versi saat ini: `mobilenetv3small-ensemble3-v4` (ensemble 3 seed, 18,3 MB, sekitar 36 ms per gambar). Kelas: Blouse, Cardigan, Kemeja, Dress, Rok, Celana. Detail lengkap (data, perbandingan konfigurasi, ambang, keterbatasan) ada di [`ai-service/README.md`](ai-service/README.md#computer-vision-klasifikasi-kategori-pakaian-auto-fill).

**Data:** foto **publik** secondhand dari dataset Hugging Face [`wargoninnovation/clothingdatasetsecondhand`](https://huggingface.co/datasets/wargoninnovation/clothingdatasetsecondhand) (dikurasi tim menjadi paket `dataset_royalstore_v3.zip`, 200 per kelas dipakai, total 1.200 foto; bukan milik toko) ditambah **256 foto asli** (`real_store_photos.zip`) produk preloved Instagram Royal Thrift Store (Blouse 44, Cardigan 40, Kemeja 40, Dress 42, Rok 40, Celana 50). Tidak ada data harga atau keuntungan.

**Evaluasi:** F1-score pada test set yang tidak dipakai melatih. Ada dua test set: 180 foto publik, dan **60 foto asli toko** (10 per kelas) sebagai ukuran yang paling mendekati pemakaian nyata.

| Test set | Macro-F1 | Akurasi | Akurasi top-3 |
| :--- | :---: | :---: | :---: |
| Foto publik (180 foto) | 0.745 | 0.744 | 0.956 |
| **Foto asli toko (60 foto)** | **0.727** | **0.717** | **0.917** |

**Per kelas pada foto asli toko (60 foto, ensemble):**

| Kelas | Precision | Recall | F1 |
| :--- | :---: | :---: | :---: |
| Blouse | 0.444 | 0.800 | 0.571 |
| Cardigan | 1.000 | 0.500 | 0.667 |
| Kemeja | 0.600 | 0.600 | 0.600 |
| Dress | 1.000 | 0.800 | 0.889 |
| Rok | 0.778 | 0.700 | 0.737 |
| Celana | 0.900 | 0.900 | 0.900 |

**Perbandingan konfigurasi** (data dan pembagian sama; dipilih lewat macro-F1 validasi): A backbone dibekukan (macro-F1 tes publik 0.642, foto asli 0.593), **B fine-tune seluruh jaringan (0.754, 0.697, dipilih)**, C bertahap (0.763, 0.667). Model akhir adalah ensemble 3 seed dari konfigurasi B.

**Perkembangan:** pada 60 foto uji nyata yang sama, macro-F1 naik dari 0.511 (v3) menjadi 0.727 (v4); top-3 dari 0.833 menjadi 0.917.

**Ambang `needs_review`:** disepakati & dipakai **`0.6`** (diperbarui dari `0.7`). Pada ambang `0.6`, **45% foto lolos otomatis dengan ketepatan 85%** (dibanding `0.7` yang hanya meloloskan 17% / ~10 foto dengan 90% benar). Foto di bawah `0.6` ditandai `needs_review` sehingga pemilik toko memilih dari daftar `top3`.

**Catatan:**
- Akurasi pada foto toko sekitar 72% (top-3 sekitar 92%), jadi fitur ini berfungsi sebagai **saran** yang selalu bisa diubah pemilik, bukan keputusan otomatis.
- Model akhir dilatih ulang dengan seluruh foto asli sehingga tidak ada data uji murni untuk model akhir; angka di atas adalah angka ensemble sebelum dilatih ulang. Satu foto uji nyata bernilai sekitar 1,7 poin.
- Kelemahan yang diketahui: presisi Blouse rendah (0.444) dan recall Cardigan 0.5. Skor tes publik tidak dapat dibandingkan dengan versi sebelumnya karena data publik berbeda.
- Hanya backbone MobileNetV3Small yang dicoba; backbone lain belum dibandingkan.
- Warna produk (`ai_detected_color`) **bukan** keluaran model ini, melainkan deteksi warna dominan berbasis piksel (latar dibuang dulu, dicocokkan ke palet 18 warna).

---

## Cara Menjalankan Secara Lokal

### 1. Backend REST API (Node.js 20+)
```bash
cd backend
npm install
cp .env.example .env   # Isi SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY untuk mode live
npm test               # Menjalankan 11 pengujian otomatis (memory mode)
npm run dev            # Berjalan di http://localhost:3000 (Swagger: /api/docs)
```
Untuk memverifikasi koneksi langsung ke Supabase Cloud:
```bash
node scripts/verify_supabase_live.mjs .env
```

### 2. Frontend Web (React 19 + Vite)
```bash
cd frontend
npm install
cp .env.example .env   # Set VITE_USE_MOCK=false & VITE_API_BASE_URL=http://localhost:3000/api/v1
npm run dev            # Berjalan di http://localhost:5173
```

### 3. AI Service (FastAPI Python 3.11/3.12)
```bash
cd ai-service
python -m venv .venv
pip install -r requirements-docker.txt   # Mode lengkap lokal (Gradio + FAISS + PyTorch)
# atau: pip install -r requirements.txt  # Mode ringan cloud/serverless (FastAPI + ONNX CV)
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Buka `http://127.0.0.1:8000/` (Gradio UI bila terpasang) dan `http://127.0.0.1:8000/docs` (Swagger UI).

### 4. Semua Layanan via Docker Compose
```bash
cp .env.example .env
docker compose up --build
```

---

## Panduan Deploy Cloud Gratis (Arsitektur Produksi Tim)

| Layanan | Platform | Root Directory / Pengaturan Utama |
| :--- | :--- | :--- |
| **Database & Storage** | **Supabase Cloud** *(Free Tier)* | Jalankan `database/supabase_schema.sql` (dan file `database/migrations/*.sql` bila memperbarui skema lama) di SQL Editor; bucket Storage digunakan otomatis untuk unggah foto produk. |
| **Frontend** | **Vercel** *(Free Hobby)* | Root Directory: `frontend`, Env: `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=https://capstone-project-a26-cs-149-av45.vercel.app/api/v1`. File `frontend/vercel.json` menangani SPA routing. |
| **Backend REST API** | **Vercel Serverless** *(Free Hobby)* | Root Directory: `backend`, Entrypoint: `backend/api/index.js` + `backend/vercel.json`, Env: `STORAGE_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `AI_SERVICE_URL`, `AI_SYNC_API_KEY`, `CORS_ORIGIN`, serta `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` untuk OTP Reset Password email. |
| **AI Service (FastAPI + ONNX)** | **Vercel Python Serverless** *(Free Hobby)* | Root Directory: `ai-service`, Zero-Config FastAPI (`app/main.py` + `ai-service/vercel.json` dengan `includeFiles: "models/cv/**"` & `requirements.txt` ringan < 200 MB), Env: `BACKEND_API_URL`, `CORS_ORIGINS`, `USE_TRANSFORMER_EMBEDDINGS=false`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `AI_SYNC_API_KEY`. |
| **Bot Telegram** | **Telegram Bot API Webhook** | Daftarkan webhook via `setWebhook` ke `https://<ai-service-url>/api/v1/telegram/webhook` beserta `secret_token`. |

---

## Gambaran Database (Supabase / PostgreSQL)

```mermaid
erDiagram
    users ||--o{ stock_mutations : records
    users ||--|| store_settings : configures
    categories ||--o{ products : classifies
    products ||--o{ stock_mutations : tracks
    products ||--o{ stock_notifications : triggers
    products ||--o{ restock_forecasts : predicts

    users {
        bigint id PK
        varchar nama_lengkap
        varchar nama_pengguna UK
        varchar email UK
        text password_hash
        text reset_otp_hash
        timestamptz reset_otp_expires_at
        varchar nomor_whatsapp
        varchar nama_toko
        varchar peran
    }
    store_settings {
        bigint id PK
        bigint user_id FK
        varchar bahasa
        varchar tema
        int batas_stok_menipis
        boolean notifikasi_aplikasi
        boolean pengingat_mingguan
        text[] kanal_aktif
    }
    categories {
        bigint id PK
        varchar nama_kategori UK
    }
    products {
        bigint id PK
        bigint category_id FK
        varchar nama_produk
        varchar warna
        product_size ukuran
        int stok_pcs
        text foto_url
        varchar ai_detected_category
        varchar ai_detected_color
    }
    stock_mutations {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
        mutation_type jenis
        int jumlah
        varchar kanal
        timestamptz waktu_transaksi
    }
    stock_notifications {
        bigint id PK
        bigint product_id FK
        stock_alert_status tipe_status
        text pesan
        boolean is_read
    }
    restock_forecasts {
        bigint id PK
        bigint product_id FK
        int prediksi_7_hari
        int saran_tambah_pcs
        restock_priority prioritas
        numeric mae
        numeric rmse
    }
    ai_weekly_narratives {
        bigint id PK
        varchar periode_label UK
        jsonb narasi_poin
        varchar sumber
        timestamptz generated_at
    }
```

---

## Alur Branching (`Git Workflow`)

- **`main`** — Branch stabil siap demo / rilis (dilindungi, wajib 1 *approval* rekan tim).
- **`dev`** — Branch integrasi utama tempat fitur FE, BE, AI, dan DS digabungkan & diuji bersama.
- **`feat/<nama-fitur>`** / **`fix/<nama-perbaikan>`** — Branch kerja per tugas dari `dev`.
