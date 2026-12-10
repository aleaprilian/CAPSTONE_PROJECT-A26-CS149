# Checklist Pengujian Integrasi End-to-End (Week 3) & UAT UMKM (Week 4)

Dokumen ini diselaraskan dengan **Bagian F (Rencana Pengujian)** pada `[Asah 2026] Project Plan - A26-CS149.pdf` untuk sistem manajemen stok **Royal Thrift Store (RoyalStore)**.

---

## 1. Hasil Pengujian Integrasi End-to-End Live (`Backend Express ↔ Supabase Cloud`)

Diverifikasi pada **10 Desember 2026** menggunakan `node backend/scripts/verify_supabase_live.mjs` langsung terhadap PostgreSQL **Supabase Cloud** (`DB_MODE=supabase`):

| No | Fitur yang Diuji | Skenario Uji | Hasil Aktual | Status | PJ |
| :-: | :--- | :--- | :--- | :---: | :--- |
| 1 | Kesehatan Server & DB | `GET /api/v1/health` pada mode `supabase` | HTTP `200`, terhubung ke Supabase Cloud, produk awal terbaca. | **LULUS** | Ale |
| 2 | Master 6 Kategori Resmi | `GET /api/v1/categories` | Mengembalikan tepat 6 kategori (`Blouse, Cardigan, Kemeja, Dress, Rok, Celana`) tanpa `Jaket`. | **LULUS** | Ale |
| 3 | Autentikasi Admin & Sesi JWT | `POST /api/v1/auth/login` + `GET /api/v1/auth/me` | Login `egi_royalthrift` mengembalikan JWT valid; sandi salah ditolak HTTP `401`. | **LULUS** | Ale & Kenhairani |
| 4 | Pengaturan Ambang Stok Dinamis | `GET & PUT /api/v1/settings` (`batas_menipis`) | Ambang default `3 pcs` tersimpan dan memicu sinkronisasi ulang notifikasi. | **LULUS** | Ale & Kenhairani |
| 5 | CRUD Produk & Validasi Input | `POST → GET → PUT → DELETE /api/v1/products` | Data valid tersimpan; stok negatif/desimal/huruf & varian duplikat ditolak (`400`/`409`). | **LULUS** | Kenhairani & Ale |
| 6 | Penjualan Atomik & Anti-Minus | `POST /api/v1/mutations/sale` (`5 → 3 → 0` lalu coba jual lagi) | RPC `record_stock_sale` memotong stok tepat; penjualan saat stok `0` diblokir HTTP `409 OUT_OF_STOCK`. | **LULUS** | Ale & Gita |
| 7 | Stok Masuk & Trigger Notifikasi | `POST /api/v1/mutations/restock` (`+10 pcs`, kanal `Penyesuaian`) | RPC `record_stock_in` menambah stok ke `10 pcs`; notifikasi `HABIS` otomatis terhapus oleh trigger DB. | **LULUS** | Ale & Gita |
| 8 | Pencarian & Filter Katalog | Filter kategori, ukuran (`S/M/L/XL`), status, & keyword | Hasil akurat `< 1 detik` (target `< 3 detik`), ukuran `Semua Ukuran` ikut tampil. | **LULUS** | Gita |
| 9 | Analitik Non-Finansial | `GET /api/v1/analytics/summary` | Tren 7 hari, ranking 6 kategori, kanal, & Top 10 produk murni satuan `pcs` tanpa rupiah/harga. | **LULUS** | Rizky & Ale |
| 10 | Smart Restock & Weekly Cache | `GET /api/v1/restock` (2x panggil) + fallback `429` | Narasi mingguan tersimpan di `ai_weekly_narratives` (`cache_hit: true` pada panggilan ke-2); fallback aktif saat limit. | **LULUS** | Yanuarizal & Ale |
| 11 | Guardrail Privasi Harga & OOT | `POST /api/v1/ai/chat` & payload berisi field `harga` | Pertanyaan harga/modal dijawab sopan tanpa nominal; payload mutasi berisi `harga` ditolak HTTP `400`. | **LULUS** | Yanuarizal & Ale |

---

## 2. Lembar Skenario Uji UAT Bersama Pemilik UMKM — Mas Egi (Week 4)

Centang pada saat sesi demonstrasi langsung bersama **Mas Egi (Pemilik Royal Thrift Store)**:

| No | Alur Demonstrasi UAT | Langkah yang Dicoba Mas Egi | Indikator Lulus | Status UAT | Catatan Mas Egi |
| :-: | :--- | :--- | :--- | :---: | :--- |
| U1 | **Login Dashboard** | Masuk menggunakan akun admin (`egi_royalthrift`) di HP/laptop | Masuk ke halaman Beranda tanpa bantuan tim | [ ] | |
| U2 | **Input Baju Baru + AI Auto-Fill** | Unggah foto pakaian baru → cek deteksi kategori & warna → pilih ukuran & stok → Simpan | Data baju langsung muncul di tabel Produk & Katalog Publik | [ ] | |
| U3 | **Cek Stok Cepat (< 3 Detik)** | Simulasi chat pembeli (*"Ada blouse ukuran M?"*) → gunakan filter Kategori & Ukuran | Ketersediaan & sisa stok terlihat `< 3 detik` | [ ] | |
| U4 | **Catat Penjualan & Anti-Minus** | Catat penjualan 1 pcs di menu Transaksi (pilih kanal WA/Offline/IG) + coba jual item stok `0` | Stok berkurang otomatis; item stok `0` dicegah sistem | [ ] | |
| U5 | **Cek Notifikasi & Restock Cepat** | Klik ikon lonceng stok menipis → buka Rekomendasi Restock → tambah stok cepat (`+ Restock`) | Stok bertambah & peringatan otomatis hilang | [ ] | |
| U6 | **Review Analitik & Narasi AI** | Buka Analitik Penjualan & Rekomendasi Restock Mingguan | Mas Egi memahami kategori terlaris & saran belanja bal tanpa ada data harga/margin | [ ] | |
| U7 | **Katalog Publik & Asisten Chat** | Buka halaman Katalog Pelanggan & coba tanya stok lewat widget chat | Pelanggan dapat cek stok & langsung klik tombol WhatsApp | [ ] | |

---

## 3. Penilaian Kepuasan Pemilik UMKM (Skala 1 – 5)

- **Kemudahan Penggunaan (*Usability*):** `[ ] 1  [ ] 2  [ ] 3  [ ] 4  [ ] 5`
- **Kecepatan Pengecekan Ukuran (*Efficiency*):** `[ ] 1  [ ] 2  [ ] 3  [ ] 4  [ ] 5`
- **Kesesuaian dengan Privasi Data Toko:** `[ ] 1  [ ] 2  [ ] 3  [ ] 4  [ ] 5`
- **Kesiapan Dipakai Sehari-hari:** `[ ] 1  [ ] 2  [ ] 3  [ ] 4  [ ] 5`
- **Tanggal & Tempat UAT:** `____ Desember 2026` — Royal Thrift Store, Pekanbaru
