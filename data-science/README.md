# Data Science — RoyalStore (A26-CS149)

Analisis pola penjualan, peramalan unit terjual 7 hari, dan seed rekomendasi restock untuk **Royal Thrift Store**.

> ## ⚠️ DATA SINTETIS
> Seluruh data di folder ini **dibangkitkan tim** (`scripts/generate_dummy_data_v2.py`, seed 149); tidak ada baris yang berasal dari catatan Egi. Penggunaan data sintetis telah disetujui advisor karena data transaksi asli tidak tersedia.
> Pola hari, musim, dan kategori **ditanam sendiri**, sehingga hasil di sini membuktikan **pipeline dan metode bekerja**, bukan kondisi toko nyata. Tanpa data harga, margin, maupun identitas pelanggan (aturan privasi UMKM).
> Sumber, cara pembuatan, asumsi, dan keterbatasan: [`DATA_README.md`](./DATA_README.md).

## Hasil benchmark peramalan (Project Plan: fitur wajib *Model Forecasting Permintaan Unit*)

Target: unit terjual **7 hari ke depan** per **kategori × ukuran** (35 sel), tanpa variabel harga. Data uji: 5 minggu × 35 sel = 175 pasang (19 Okt–22 Nov 2026). Satuan: unit/minggu/sel. Hiperparameter dan model dipilih di data validasi; data uji dibuka sekali.

| Model | MAE | RMSE |
|---|---|---|
| **Gradient Boosting (loss Poisson)** (terpilih dari validasi) | **1,020** | **1,428** |
| Poisson GLM (berregularisasi) | 1,082 | 1,444 |
| Baseline: rata-rata 56 hari × 7 | 1,136 | 1,529 |
| Baseline: jumlah 7 hari terakhir | 1,406 | 2,037 |

- Gradient Boosting menurunkan MAE 10,2% dan RMSE 6,6% dibanding baseline, dan lebih baik di 5 dari 5 minggu uji. Selisih MAE 0,116 dengan selang bootstrap 95% (per minggu) 0,082–0,151.
- Pada level yang lebih tinggi **tidak lebih baik dari baseline**: kategori-mingguan MAE 3,237 / RMSE 4,095 (baseline 3,196 / 4,061); total toko per minggu MAE 13,1 (baseline 12,4).
- Galat relatif per sel sekitar 50% (data hitungan kecil, rata-rata 2 unit/sel/minggu); GBM sudah mendekati batas galat karena kebetulan (dihitung dengan asumsi sebaran Poisson, sehingga batas ini cenderung optimistis).
- **Batasan:** hanya 5 minggu uji, **tanpa periode Ramadan/Lebaran**, dan data sintetis. Angka ini bukan target performa untuk toko nyata.

Rincian, ablasi fitur stok, dan uji keandalan: [`analysis/benchmark_forecasting.ipynb`](./analysis/benchmark_forecasting.ipynb).

## Temuan analisis pola penjualan (data sintetis)

| Pertanyaan | Hasil | Kekuatan bukti |
|---|---|---|
| Pola mingguan | Akhir pekan ≈ 1,54× hari kerja; Sabtu tertinggi | Kuat pada data ini |
| Ramadan/Lebaran, gajian | Ramadan awal 1,28×; Pra-Lebaran 1,80×; gajian 1,16× | Sedang (hanya 2 Lebaran) |
| Kategori terlaris | Celana 27,8%, Kemeja 19,3%, Dress 14,4% | Deskriptif |
| Ukuran XL | 31,4% stok tetapi 9,3% penjualan 91 hari | Sedang |
| Tren | Naik, besarnya belum pasti (seed ini tarikan tinggi; cakupan CI 82%) | Lemah |
| Pergeseran kategori musiman | Tidak terbukti | Tidak ada |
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
cd ../analysis && jupyter nbconvert --to notebook --execute --inplace analisis_ulang_v2.ipynb benchmark_forecasting.ipynb
```

## Aturan pengolahan data (berlaku juga untuk data nyata)
1. **Permintaan** = `KELUAR` berkanal Toko Offline / WhatsApp / Instagram. `KELUAR` berkanal *Penyesuaian* (opname) bukan permintaan.
2. `waktu_transaksi` (TIMESTAMPTZ) dikonversi ke Asia/Jakarta sebelum dipotong menjadi tanggal.
3. Stok historis direkonstruksi dari kumulatif mutasi (`products` hanya menyimpan stok saat ini).
4. Pembagian **berdasarkan waktu**, dengan embargo: latih sampai 31 Agu 2026, validasi 1 Sep–15 Okt, uji 16 Okt–26 Nov 2026. Uji kebocoran fitur otomatis di `build_split.py`.
5. Kunci jawaban sintetis tidak pernah dipakai sebagai fitur. Tidak ada kolom harga.

## Integrasi dengan AI Service dan database

- Tabel yang diisi DS: `restock_forecasts` (satu baris per produk). `seed/restock_forecasts_seed.csv` siap dimuat; petunjuk dan batasannya di [`seed/SEED_README.md`](./seed/SEED_README.md).
- `prediksi_7_hari` dan `saran_tambah_pcs` bertipe INT; `saran_tambah_pcs = max(0, prediksi − stok)` (mengikuti contoh `ai-service/API_CONTRACT.md`).
- `mae` dan `rmse` adalah galat **level model** (kategori × ukuran per minggu), bukan per produk; nilainya sama di semua baris.
- Prediksi dihitung per kategori × ukuran lalu dialokasikan ke produk. Saran per produk hanya formalitas skema: artinya adalah "tambah stok kategori X ukuran Y".
- `POST /api/v1/restock/narrative` menerima maksimal 50 item; pilih baris dengan saran > 0 berurut prioritas.

## Batasan yang diketahui
- Data sintetis; pola ditanam sendiri; hasil belum tentu berlaku untuk toko nyata.
- Evaluasi 5 minggu tanpa Ramadan/Lebaran; efek Lebaran hanya didukung 2 kejadian pada data latih.
- Umur stok memakai asumsi FIFO (skema tidak menyimpan tanggal masuk per barang).
- Kategori Kaos dan Sweater/Hoodie tidak ada di data (skema hanya memiliki 7 kategori seed).
- Fitur stok membantu karena generator memang memotong penjualan saat stok habis; perlu diuji ulang pada data nyata.
