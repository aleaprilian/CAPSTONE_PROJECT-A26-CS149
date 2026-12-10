# CAPSTONE PROJECT — A26-CS149 (RoyalStore)

**Sistem Manajemen dan Pencatatan Stok Pakaian Berbasis Digital — Royal Thrift Store**  
Program **Asah 2026** *led by Dicoding supported by GoTo*

> **Prinsip Privasi UMKM:** Seluruh database, REST API, dashboard analitik, dataset, dan prompt AI dirancang **100% berbasis kuantitas fisik (`pcs`) tanpa menyimpan atau memproses harga modal, harga jual, omzet, margin keuntungan, maupun identitas pribadi pelanggan**.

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
│   └── supabase_schema.sql      # Skema PostgreSQL Supabase (8 tabel, view, trigger, RPC atomik)
├── backend/                     # REST API Node.js + Express + Supabase + AI Bridge
│   ├── src/
│   │   ├── config/              # Konfigurasi env & client Supabase
│   │   ├── controllers/         # Auth, Settings, Products, Mutations, Notifications, Analytics, Restock, AI
│   │   ├── middlewares/         # Async handler & global error normalizer
│   │   ├── repositories/        # Supabase repository & in-memory fallback store
│   │   ├── routes/              # Routing /api/v1/*, /api/*, & Swagger UI (/api/docs)
│   │   ├── services/            # aiBridgeService (timeout, retry 429/503, weekly cache, fallback)
│   │   └── utils/               # Validasi skema, guardrail privasi, auth crypto (scrypt + JWT)
│   ├── postman/                 # Koleksi Postman siap impor
│   ├── scripts/                 # verify_supabase_live.mjs (uji E2E langsung ke Supabase Cloud)
│   ├── tests/                   # 7/7 suite pengujian otomatis (node --test)
│   └── README.md
├── frontend/                    # Web Publik & Dashboard Admin (React 19 + Vite 8 + Tailwind CSS 4)
│   ├── src/
│   │   ├── components/          # Sidebar, Topbar, ProductTable, TrenPenjualanChart, ChatWidget, dll.
│   │   ├── context/             # AuthContext, ProductContext, PengaturanContext, ToastContext
│   │   ├── pages/
│   │   │   ├── public/          # Katalog Publik, Detail Produk, Cara Pemesanan, Info Lokasi
│   │   │   ├── auth/            # Masuk, Lupa Kata Sandi, Verifikasi Kode, Atur Ulang Sandi
│   │   │   └── admin/           # Beranda, Produk (CRUD + CV AI), Transaksi, Analitik, Rekomendasi Restock, Pengaturan, Profil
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

## Ringkasan Progres (Minggu 1 – Minggu 3)

| Modul | Status | Ringkasan Fitur & Verifikasi |
| :--- | :---: | :--- |
| **Database (`database/`)** | ✅ Live | 8 tabel PostgreSQL di Supabase Cloud, view `v_products_with_status`, trigger sinkronisasi notifikasi dinamis, RPC atomik anti-minus `record_stock_sale` & `record_stock_in`, 6 kategori resmi. |
| **Backend (`backend/`)** | ✅ 7/7 + 11/11 Live PASS | Seluruh endpoint `/api/v1/*` lengkap (Auth JWT, CRUD Produk, Mutasi Stok Atomik, Notifikasi, Analitik Non-Finansial, Restock dengan *Weekly DB Cache* + *Rule-Based Fallback*, CV Auto-Fill, Chat RAG), Swagger UI (`/api/docs`), & Postman Collection. |
| **Frontend (`frontend/`)** | ✅ Build PASS | Area Publik + Katalog + ChatWidget AI + seluruh 7 halaman Admin (**Beranda, Produk + CV AI Scanner, Transaksi, Analitik Penjualan, Rekomendasi Restock, Pengaturan, Profil**) terhubung ke REST API (`VITE_USE_MOCK=false`). |
| **AI Service (`ai-service/`)** | ✅ Teruji | FastAPI + Pydantic v2: Fine-tuned IndoBERTweet intent classifier, Multimodal RAG FAISS, Smart Restock Narrative (Gemini + Fallback), Guardrails 10+ pertanyaan non-konteks, Telegram webhook, & Gradio UI. |
| **Data Science (`data-science/`)** | ✅ Tervalidasi | Dataset sintetis & split train/val/test 6 kategori bebas harga, benchmark multi-model forecasting (MAE `1.12`, RMSE `1.63`), & seed `restock_forecasts_seed.csv`. |

---

## Cara Menjalankan Secara Lokal

### 1. Backend REST API (Node.js 20+)
```bash
cd backend
npm install
cp .env.example .env   # Isi SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY untuk mode live
npm test               # Menjalankan 7 suite pengujian otomatis (memory mode)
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

### 3. AI Service (FastAPI Python 3.11+)
```bash
cd ai-service
python -m venv .venv
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Buka `http://127.0.0.1:8000/` (Gradio UI) dan `http://127.0.0.1:8000/docs` (Swagger UI).

### 4. Semua Layanan via Docker Compose
```bash
cp .env.example .env
docker compose up --build
```

---

## Panduan Deploy Cloud Gratis (Arsitektur Produksi Tim)

| Layanan | Platform | Root Directory / Pengaturan Utama |
| :--- | :--- | :--- |
| **Database & Storage** | **Supabase Cloud** *(Free Tier)* | Jalankan `database/supabase_schema.sql` di SQL Editor. |
| **Frontend** | **Vercel** *(Free Hobby)* | Root Directory: `frontend`, Env: `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=https://<backend-url>/api/v1`. File `frontend/vercel.json` sudah tersedia untuk SPA routing. |
| **Backend REST API** | **Koyeb / Render** *(Free Tier)* | Root Directory: `backend`, Build: `npm ci`, Start: `npm start`, Env: `DB_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `AI_SERVICE_URL`, `CORS_ORIGIN`. |
| **AI Service (FastAPI)** | **Hugging Face Spaces** *(Docker, 16 GB RAM Free)* | Gunakan `ai-service/Dockerfile` (port `7860`), Env Secrets: `GEMINI_API_KEY`, `BACKEND_BASE_URL`, `AI_SYNC_API_KEY`, `TELEGRAM_BOT_TOKEN` *(opsional)*. |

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
        text password_hash
        varchar nomor_whatsapp
        varchar nama_toko
        varchar peran
    }
    store_settings {
        bigint id PK
        bigint user_id FK
        int batas_stok_menipis
        boolean notifikasi_aplikasi
        boolean pengingat_mingguan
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
        sales_channel kanal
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
