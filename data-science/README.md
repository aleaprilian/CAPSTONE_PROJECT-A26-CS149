# Data Science — RoyalStore (A26-CS149)

Analisis pola penjualan, peramalan unit terjual 7 hari, dan seed rekomendasi restock untuk **Royal Thrift Store**.

> ## ⚠️ DATA SINTETIS
> Seluruh data di folder ini **dibangkitkan tim** (`scripts/generate_dummy_data_v2.py`, seed 149); tidak ada baris yang berasal dari catatan Egi. Penggunaan data sintetis telah disetujui advisor karena data transaksi asli tidak tersedia.
> Pola hari, musim, dan kategori **ditanam sendiri**, sehingga hasil di sini membuktikan **pipeline dan metode bekerja**, bukan kondisi toko nyata. Tanpa data harga, margin, maupun identitas pelanggan (aturan privasi UMKM).
> Sumber, cara pembuatan, asumsi, dan keterbatasan: [`DATA_README.md`](./DATA_README.md).
>
> **Kategori:** Blouse, Cardigan, Kemeja, Dress, Rok, Celana. **Jaket dikeluarkan** atas keputusan tim (7 Des 2026), sehingga dataset, benchmark, dan seed dihitung ulang dengan 6 kategori. Angka versi 7 kategori tidak berlaku lagi.

## Hasil benchmark peramalan (Project Plan: fitur wajib *Model Forecasting Permintaan Unit*)

Target: unit terjual **7 hari ke depan** per **kategori × ukuran** (30 sel), tanpa variabel harga. Data uji: 5 minggu × 30 sel = 150 pasang (19 Okt–22 Nov 2026). Satuan: unit/minggu/sel. Hiperparameter dan model dipilih di data validasi; data uji dibuka sekali.

| Model | MAE | RMSE |
|---|---|---|
| Gradient Boosting (loss Poisson) (terpilih dari validasi) | 1,122 | 1,629 |
| Poisson GLM (berregularisasi) | 1,120 | 1,538 |
| Baseline: rata-rata 56 hari × 7 | 1,150 | 1,592 |
| Baseline: jumlah 7 hari terakhir | 1,573 | 2,154 |

**Kesimpulan jujur: pada data uji ini tidak ada model yang terbukti lebih baik dari baseline sederhana.**
- Selisih MAE terhadap baseline 56 hari × 7: GBM 0,028 (selang bootstrap 95% per minggu −0,027 sampai 0,066) dan GLM 0,030 (−0,082 sampai 0,143). Kedua selang memuat 0. RMSE GBM bahkan lebih buruk dari baseline (1,629 vs 1,592).
- Di validasi GBM unggul 14% dan GLM 11% atas baseline (MAE 1,217 dan 1,267 vs 1,417), tetapi di uji keunggulannya menyusut menjadi 2–3%.
- **Pengaruh tuning hiperparameter** (data validasi, MAE): GBM 36 konfigurasi berkisar 1,217–1,313 (median 1,255); GLM 7 konfigurasi berkisar 1,267–1,334 (median 1,279). Semua konfigurasi mengalahkan baseline di validasi, tetapi tuning hanya menggeser MAE sekitar 0,1 unit.
- Galat relatif sekitar 54% per sel (data hitungan kecil, rata-rata 2,09 unit/sel/minggu); kebetulan saja sudah menyebabkan galat sebesar itu (batas kebetulan di notebook, asumsi Poisson sehingga optimistis).
- Pada level kategori-mingguan ketiganya setara (MAE 2,858 baseline; 2,741 GBM; 2,723 GLM). Total toko per minggu: MAE 8,75 baseline, 8,99 GBM, 12,00 GLM. Model lebih buruk dari baseline pada Celana (MAE per sel 1,98 vs 1,54).
- **Batasan:** hanya 5 minggu uji, **tanpa periode Ramadan/Lebaran**, dan data sintetis. Hasilnya **berubah antar-realisasi**: pada versi 7 kategori GBM unggul 10,2% (selang tidak memuat 0), pada 6 kategori hanya 2,5%. Jangan mengklaim keunggulan model dari data ini; ulangi benchmark pada data nyata.

Rincian, ablasi fitur stok, dan batas kebetulan: [`analysis/benchmark_forecasting.ipynb`](./analysis/benchmark_forecasting.ipynb).

## Temuan analisis pola penjualan (data sintetis)

| Pertanyaan | Hasil | Kekuatan bukti |
|---|---|---|
| Pola mingguan | Akhir pekan ≈ 1,47× hari kerja; Sabtu tertinggi | Kuat pada data ini |
| Ramadan/Lebaran, gajian | Ramadan awal 1,47×; Pra-Lebaran 1,85×; gajian 1,14× | Sedang–lemah (hanya 2 Lebaran; 4 dari 11 nilai tanam di luar CI) |
| Kategori terlaris | Celana 34,0%, Kemeja 21,3%, Dress 16,2% | Deskriptif |
| Ukuran | S paling lambat (sell-through 85,1%; 40% stok vs 22% penjualan 91 hari) | Lemah: versi 7 kategori menunjuk XL |
| Tren | Naik, besarnya belum pasti (RR penjualan 1,13; CI 1,01–1,27) | Lemah |
| Pergeseran kategori musiman | Hanya Cardigan saat hujan; sisanya tidak terbukti | Lemah |
| Peramalan per produk | Tidak layak: 99,4% prediksi terbulatkan 0 | Kuat |

Rincian metode dan interpretasi: [`analysis/analisis_ulang_v2.ipynb`](./analysis/analisis_ulang_v2.ipynb).

## Struktur folder

```text
data-science/
├── README.md
├── DATA_README.md               # sumber, asumsi, kamus data, batasan dataset sintetis
├── requirements.txt
├── data/
│   ├── categories.csv, products.csv, stock_mutations.csv   # selaras skema Supabase
│   ├── demand_harian_kategori.csv, stok_harian_kat_ukuran.csv, kalender_event.csv   # turunan
│   ├── _ground_truth_hanya_untuk_evaluasi.csv              # HANYA evaluasi, bukan fitur
│   └── split/ train.csv, val.csv, test.csv                 # fitur + target per (minggu, kategori, ukuran)
├── scripts/
│   ├── calendar_features.py, generate_dummy_data_v2.py, build_features.py, validate_dataset_v2.py
│   ├── build_split.py, benchmark_models.py, build_restock_seed.py, seed_sensitivity_trend.py
├── analysis/
│   ├── analisis_ulang_v2.ipynb, benchmark_forecasting.ipynb
│   ├── figures/, output/
└── seed/                        # seed tabel restock_forecasts + contoh request ke AI service
```

## Menjalankan ulang

```bash
pip install -r requirements.txt
cd scripts
python3 generate_dummy_data_v2.py --outdir ../data          # data sintetis (deterministik, seed 149)
python3 build_features.py --datadir ../data --outdir ../data
python3 -I validate_dataset_v2.py --datadir ../data         # 38 pemeriksaan: skema, constraint, tanpa harga
python3 -I build_split.py --datadir ../data --outdir ../data/split
python3 -I benchmark_models.py --splitdir ../data/split --outdir ../analysis/output --datadir ../data
python3 -I build_restock_seed.py --datadir ../data --outdir ../seed \
    --pred-file ../analysis/output/prediksi_sel_terbaru.csv --summary-json ../analysis/output/benchmark_ringkasan.json
python3 -I build_restock_seed.py --datadir ../data --outdir ../seed/cover14 --cover-hari 14 \
    --pred-file ../analysis/output/prediksi_sel_terbaru.csv --summary-json ../analysis/output/benchmark_ringkasan.json
python3 seed_sensitivity_trend.py --seeds 1 60 --out ../analysis/output/seed_sensitivity_trend.csv   # opsional, ±30 detik
cd ../analysis && jupyter nbconvert --to notebook --execute --inplace analisis_ulang_v2.ipynb benchmark_forecasting.ipynb
```

Jalankan notebook **setelah** semua skrip di atas, karena notebook membaca berkas keluarannya.

## Aturan pengolahan data (berlaku juga untuk data nyata)
1. **Permintaan** = `KELUAR` berkanal Toko Offline / WhatsApp / Instagram. `KELUAR` berkanal *Penyesuaian* (opname) bukan permintaan.
2. `waktu_transaksi` (TIMESTAMPTZ) dikonversi ke Asia/Jakarta sebelum dipotong menjadi tanggal.
3. Stok historis direkonstruksi dari kumulatif mutasi (`products` hanya menyimpan stok saat ini).
4. Pembagian **berdasarkan waktu**, dengan embargo: latih sampai 31 Agu 2026, validasi 1 Sep–15 Okt, uji 16 Okt–26 Nov 2026. Uji kebocoran fitur otomatis di `build_split.py`.
5. Kunci jawaban sintetis tidak pernah dipakai sebagai fitur. Tidak ada kolom harga.

## Integrasi dengan AI Service dan database

- Tabel yang diisi DS: `restock_forecasts` (satu baris per produk). Seed siap muat di `seed/`; petunjuk dan batasannya di [`seed/SEED_README.md`](./seed/SEED_README.md). **Untuk menguji narasi pakai `seed/cover14/`**: seed utama (target stok 7 hari) tidak punya baris dengan saran restock.
- `prediksi_7_hari` dan `saran_tambah_pcs` bertipe INT; `saran_tambah_pcs = max(0, prediksi − stok)` (mengikuti contoh `ai-service/API_CONTRACT.md`).
- `mae` dan `rmse` adalah galat **level model** (kategori × ukuran per minggu), bukan per produk; nilainya sama di semua baris.
- Prediksi dihitung per kategori × ukuran lalu dialokasikan ke produk. Saran per produk hanya formalitas skema: artinya adalah "tambah stok kategori X ukuran Y".
- `POST /api/v1/restock/narrative` menerima maksimal 50 item dan minimal 1; pilih baris dengan saran > 0 berurut prioritas.
- Kategori pada data sintetis diurutkan tanpa Jaket, jadi petakan kategori ke tabel `categories` lewat **nama**, bukan nomor id.

## Batasan yang diketahui
- Data sintetis; pola ditanam sendiri; hasil belum tentu berlaku untuk toko nyata, dan **angka berubah saat realisasi berubah** (menghapus satu kategori membalik temuan ukuran dan tanggal kembar).
- Evaluasi 5 minggu tanpa Ramadan/Lebaran; efek Lebaran hanya didukung 2 kejadian pada data latih.
- Umur stok memakai asumsi FIFO (skema tidak menyimpan tanggal masuk per barang).
- Kategori Jaket, Kaos, dan Sweater/Hoodie tidak ada di data.
- Fitur stok memberi gain kecil dan tidak konsisten; generator memang memotong penjualan saat stok habis, jadi perlu diuji ulang pada data nyata.
