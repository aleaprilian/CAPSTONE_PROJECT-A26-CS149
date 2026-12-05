# Dataset Sintetis Royal Thrift Store (selaras skema Supabase)

> **DATA SINTETIS.** Dibangkitkan tim (`scripts/generate_dummy_data_v2.py`, seed 149). Bukan catatan Egi. Pola hari, musim, dan kategori ditanam sendiri; dataset ini dipakai untuk **menguji metode analisis** dan menjadi cetakan yang dijalankan ulang saat data primer tersedia. Angka tidak boleh disebut sebagai temuan tentang toko Egi.

## Isi
| File | Isi |
|---|---|
| `data/categories.csv` | 7 kategori seed skema: Blouse, Cardigan, Kemeja, Dress, Jaket, Rok, Celana |
| `data/products.csv` | 1.994 varian unik `(nama_produk, warna, ukuran)`; `stok_pcs` = stok saat ini |
| `data/stock_mutations.csv` | 10.744 mutasi (`jenis`, `jumlah`, `kanal`, `catatan`, `waktu_transaksi`) |
| `data/demand_harian_kategori.csv` | Turunan: unit per kategori-hari + stok akhir + fitur kalender |
| `data/stok_harian_kat_ukuran.csv` | Turunan: stok akhir harian per kategori × ukuran |
| `data/kalender_event.csv` | Kalender Ramadan/Lebaran, payday, tanggal kembar, libur utama |
| `data/_ground_truth_hanya_untuk_evaluasi.csv` | Permintaan sebenarnya (sebelum terpotong stok habis). **Hanya untuk evaluasi, jangan jadi fitur.** |
| `data/split/{train,val,test}.csv` | Tabel fitur + target per (titik awal mingguan, kategori, ukuran) untuk peramalan 7 hari; dibuat `scripts/build_split.py` |

## Kesesuaian dengan skema (`database/supabase_schema.sql`)
- ENUM `product_size` ∈ {S, M, L, XL, Semua Ukuran}; `mutation_type` ∈ {KELUAR, MASUK}; `sales_channel` ∈ {Toko Offline, WhatsApp, Instagram, Stok baru, Penyesuaian}.
- `chk_mutations_kanal_jenis`: KELUAR ∈ {Toko Offline, WhatsApp, Instagram, Penyesuaian}; MASUK ∈ {Stok baru, Penyesuaian}.
- `uq_products_variant` terpenuhi (tidak ada varian ganda); `jumlah > 0`; `stok_pcs >= 0`.
- Tanpa kolom harga/margin dan tanpa identitas pelanggan (privasi pemilik).
- Stok awal tercatat sebagai MASUK ("Stok awal digitalisasi"), sehingga stok historis dapat direkonstruksi dari kumulatif mutasi.

## Aturan pengolahan (harus sama pada data Egi)
1. **Permintaan** = KELUAR dengan kanal Toko Offline/WhatsApp/Instagram. KELUAR berkanal *Penyesuaian* (opname) bukan permintaan.
2. `waktu_transaksi` (TIMESTAMPTZ) dikonversi ke Asia/Jakarta sebelum dipotong menjadi tanggal. Berpengaruh untuk transaksi 00:00–06:59 WIB.
3. Stok historis = kumulatif (MASUK − KELUAR) per varian.
4. Pembagian waktu: latih 1 Jan 2025–31 Agu 2026, validasi 1 Sep–15 Okt 2026, uji 16 Okt–26 Nov 2026. Tanpa pengacakan.

## Asumsi generator (bukan fakta)
| Asumsi | Nilai |
|---|---|
| Bauran kategori | Celana 30, Kemeja 19, Dress 14, Jaket 12, Blouse 10, Cardigan 8, Rok 7 (%) |
| Bauran kanal | Toko Offline 55, Instagram 27, WhatsApp 18 (%) |
| Hari-dalam-minggu | Sabtu tertinggi; Jumat–Minggu > Senin–Kamis |
| Kalender | Ramadan/Lebaran (Lebaran 31 Mar 2025 dan 21 Mar 2026), payday tgl 25–3, tanggal kembar hanya online |
| Tren | naik 1,20× sepanjang periode |
| Stok habis | permintaan yang tidak terpenuhi hilang; ukuran dan varian terbatas |
| Jam transaksi | 09:00–23:59 WIB |
| Isi keranjang | 1–4 unit; ID struk di kolom `catatan` |

**Tidak dimasukkan:** Kaos dan Sweater/Hoodie (belum ada konfirmasi Egi menjual keduanya; skema seed hanya 7 kategori di atas).

## Batasan yang diketahui
- Seed 149 menghasilkan tren permintaan yang tinggi (RR 1,45 dibanding 1,20 yang ditanam). Studi 60 seed: rata-rata estimator 1,22 (tidak bias), cakupan CI 95% hanya 82%.
- Umur stok memakai asumsi FIFO (skema tidak menyimpan tanggal masuk per barang).
- Penjualan hilang dan permintaan sebenarnya hanya diketahui karena data sintetis.

## Tabel split peramalan (`data/split/`)
- Satu baris = satu titik awal hari Minggu × satu sel kategori × ukuran (35 sel). Target `y` = unit terjual Senin–Minggu sesudah titik awal.
- Fitur hanya memakai data sampai titik awal (lag penjualan, stok hasil rekonstruksi mutasi, laju kategori/toko) ditambah hitungan hari kalender di minggu target (diketahui dari tanggal). Tanpa harga.
- Titik awal 30 Agu dan 11 Okt 2026 dibuang (embargo: jendela targetnya melewati batas split). `build_split.py` menguji kebocoran dengan menghitung ulang fitur dari data yang dipotong.
- Jumlah baris: train 2.730 (78 minggu), val 175, test 175.

## Menjalankan ulang
Lihat bagian "Menjalankan ulang" di `README.md` (urutan: generate, build_features, validate, build_split, benchmark_models, build_restock_seed, jalankan notebook). Studi sensitivitas seed (opsional): `python3 seed_sensitivity_trend.py --seeds 1 60 --out ../analysis/output/seed_sensitivity_trend.csv`.
