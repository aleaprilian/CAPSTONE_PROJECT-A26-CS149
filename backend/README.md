# RoyalStore — Backend REST API (Node.js + Express + Supabase)

Service REST API utama untuk sistem manajemen stok **Royal Thrift Store** (Tim Capstone Asah 2026 `A26-CS149`). Dirancang mematuhi penuh prinsip privasi UMKM (**100% bebas variabel harga modal, harga jual, omzet, margin laba, maupun identitas pribadi pelanggan**).

## Fitur & Endpoint Lengkap (`/api/v1` & `/api`)

| Grup | Endpoint | Deskripsi |
|---|---|---|
| **System & Docs** | `GET /api/v1/health` | Status server & koneksi database (`supabase` / `memory`). |
| | `GET /api/docs` & `/api/v1/openapi.json` | **Swagger UI interaktif** & spesifikasi OpenAPI 3.0. |
| **Auth & Profil** | `POST /api/v1/auth/login` | Login pemilik toko (`identitas`, `kata_sandi`) -> JWT Token. |
| | `GET /api/v1/auth/me` | Validasi sesi pengguna aktif dari header `Bearer <token>`. |
| | `POST /api/v1/auth/forgot-password`, `/verify-code`, `/reset-password` | Alur pemulihan kata sandi. |
| | `PUT /api/v1/profile` & `/profile/password` | Pembaruan profil & kata sandi pemilik toko. |
| **Pengaturan** | `GET & PUT /api/v1/settings` | Ambang `batas_menipis` dinamis (memicu sinkronisasi ulang notifikasi) & jadwal pengingat. |
| | `PUT /api/v1/store/channels` | Pengelolaan daftar kanal penjualan aktif. |
| **Katalog Produk** | `GET /api/v1/categories` | Master **6 kategori resmi** (`Blouse, Cardigan, Kemeja, Dress, Rok, Celana`). |
| | `GET, POST, PUT, PATCH, DELETE /api/v1/products` | CRUD produk, pencarian cepat `< 3 detik`, filter kategori/ukuran/status, & sinkronisasi ke RAG AI. |
| **Transaksi & Mutasi** | `GET /api/v1/mutations` *(alias `/transactions`)* | Riwayat mutasi barang keluar & masuk beserta filter jenis/kanal/produk. |
| | `POST /api/v1/mutations/sale` *(alias `POST /transactions`)* | Pencatatan penjualan atomik via RPC `record_stock_sale` (**anti-minus**, menolak stok `0`). |
| | `POST /api/v1/mutations/restock` | Penambahan stok barang masuk atomik via RPC `record_stock_in`. |
| **Notifikasi Stok** | `GET /api/v1/notifications` | Daftar produk berstatus `HABIS` dan `MENIPIS` beserta jumlah belum dibaca. |
| | `PATCH /api/v1/notifications/read-all` & `/:productId/read` | Tandai notifikasi sudah dibaca. |
| **Analitik** | `GET /api/v1/analytics/summary` | Ringkasan KPI stok, tren harian 7 hari, ranking kategori/produk terlaris, & distribusi kanal/ukuran. |
| **AI Restock & CV** | `GET /api/v1/restock` | Tabel rekomendasi restock 7 hari + **narasi AI mingguan ter-cache** (`ai_weekly_narratives`). |
| | `POST /api/v1/restock/narrative` | Pembaruan narasi bisnis ke FastAPI AI dengan *timeout*, *retry exponential backoff*, & *Rule-Based Fallback*. |
| | `POST /api/v1/ai/classify` | Jembatan upload foto pakaian (`multipart/form-data`, field `foto`/`image`) ke CV Auto-Fill FastAPI. |
| | `POST /api/v1/ai/chat` | Jembatan asisten chat katalog dilengkapi *Prompt Guardrails* & *live-DB fallback*. |

Koleksi Postman siap impor tersedia di: [`postman/RoyalStore_Backend_API.postman_collection.json`](./postman/RoyalStore_Backend_API.postman_collection.json).

## Cara Menjalankan & Menguji

```bash
cd backend
cp .env.example .env
npm install
npm test          # Menjalankan seluruh skenario uji otomatis
npm run dev       # Menjalankan server di http://localhost:3000 (Swagger UI: http://localhost:3000/api/docs)
```
