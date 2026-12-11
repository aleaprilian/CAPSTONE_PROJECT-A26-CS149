# RoyalStore — Frontend (Royal Thrift Store)

Antarmuka web publik dan dashboard admin untuk sistem manajemen stok pakaian **Royal Thrift Store** (Capstone Asah 2026, Tim **`A26-CS149`**). Seluruh tampilan mematuhi penuh batasan privasi UMKM (**100% bebas data harga modal, harga jual, omzet, margin laba, maupun identitas pribadi pelanggan**).

## Tech Stack

| Kebutuhan | Teknologi |
| --- | --- |
| Framework & Bundler | React 19 + Vite 8 |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) |
| Routing | React Router 7 |
| Ikon | `lucide-react` |
| Tipografi | Inter (`@fontsource-variable/inter`) & Poppins (`@fontsource/poppins`) |
| HTTP Client | Axios (`src/services/api.js`) |

## Cara Menjalankan

Prasyarat: Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env
npm run dev
```

Buka `http://localhost:5173`.

### Mode Simulasi vs Mode Backend Nyata
Atur variabel di `.env`:
- `VITE_USE_MOCK=true` — berjalan mandiri di browser menggunakan data contoh & `localStorage` (cocok untuk preview cepat tanpa server).
- `VITE_USE_MOCK=false` — seluruh modul otomatis terhubung ke Backend Express di `VITE_API_BASE_URL` (default `http://localhost:3000/api/v1`).

Perintah lainnya:
```bash
npm run build     # build produksi ke folder dist/
npm run preview   # pratinjau hasil build produksi secara lokal
```

## Modul & Halaman yang Sudah Terimplementasi

### 1. Area Publik Pelanggan
- **Katalog Publik (`/`) & Detail Produk (`/katalog/:id`)**: Pencarian cepat, filter 6 kategori resmi (`Blouse`, `Cardigan`, `Kemeja`, `Dress`, `Rok`, `Celana`), filter ukuran, dan status stok *real-time*.
- **Cara Pemesanan (`/cara-pemesanan`) & Info Lokasi (`/info-lokasi`)**: Tautan langsung ke WhatsApp resmi toko & Instagram.
- **Asisten Katalog (`ChatWidget`)**: Terhubung ke `POST /api/v1/ai/chat` (dengan *guardrail* privasi harga & *fallback* katalog lokal).

### 2. Autentikasi Admin (`/masuk`, `/lupa-kata-sandi`, `/verifikasi-kode`, `/atur-ulang-kata-sandi`)
- Login pemilik toko (`POST /api/v1/auth/login`), penyimpanan sesi JWT, dan alur pemulihan kata sandi.

### 3. Dashboard Admin (`/admin/*`)
- **Beranda (`/admin/beranda`)**: 4 KPI utama, grafik tren penjualan & stok masuk 7 hari terakhir, cuplikan narasi AI Restock mingguan, daftar peringatan stok habis/menipis, dan 5 mutasi terakhir.
- **Produk (`/admin/produk`, `/tambah`, `/:id/ubah`)**: CRUD produk penuh, filter multi-kriteria, dan **AI Scanner CV Auto-Fill** (`POST /api/v1/ai/classify`) untuk deteksi otomatis kategori & warna dari foto pakaian.
- **Transaksi (`/admin/transaksi`)**: Pencatatan **Stok Keluar (Penjualan)** & **Stok Masuk (Restock)** atomik (`POST /api/v1/mutations/sale` & `/restock`), proteksi anti-minus saat stok `0`, sinkronisasi kanal aktif dari Pengaturan, serta tabel riwayat mutasi berfilter.
- **Analitik Penjualan (`/admin/analitik-penjualan`)**: Tren 7 hari, performa 6 kategori resmi, distribusi kanal penjualan, sebaran ukuran, dan Top 10 produk terlaris murni berbasis unit (`pcs`).
- **Rekomendasi Restock (`/admin/rekomendasi-restock`)**: Prediksi kebutuhan 7 hari ke depan, **Ringkasan Narasi AI Mingguan** dengan cache & tombol *Perbarui Insight* (`GET /api/v1/restock` & `POST /api/v1/restock/narrative`), serta tombol **+ Restock** cepat per produk.
- **Pengaturan (`/admin/pengaturan`) & Profil (`/admin/profil`)**: Pengaturan batas stok menipis dinamis (`GET & PUT /api/v1/settings`), pengelolaan kanal penjualan aktif, pembaruan profil, dan ubah kata sandi.
