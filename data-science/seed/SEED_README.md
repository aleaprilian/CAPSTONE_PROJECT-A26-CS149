# Seed `restock_forecasts` — dibuat dari DATA SINTETIS v2 (A26-CS149)

> **Isi folder ini berasal dari data sintetis (seed 149), bukan data Royal Thrift Store.** Gunakan untuk menguji alur Smart Restock Narrative. Jangan ditampilkan sebagai rekomendasi untuk Egi.
> Data sampai **26 Nov 2026**. Tanpa kolom harga dan tanpa identitas pelanggan.

## Berkas
| Berkas | Isi |
|---|---|
| `restock_forecasts_seed.csv` | **Yang dimuat ke tabel.** 81 baris; kolom persis tabel (tanpa `id` dan `generated_at`, keduanya default) |
| `restock_forecasts_seed_untuk_review.csv` | Sama, ditambah nama produk, warna, stok, kategori, ukuran (untuk dibaca manusia) |
| `ringkasan_kategori_ukuran.csv` | 35 kombinasi kategori × ukuran: stok, terjual 7 hari, prediksi, saran, cover, prioritas |
| `contoh_request_restock_narrative.json` | Contoh body `POST /api/v1/restock/narrative` sesuai `ai-service/API_CONTRACT.md` (per produk) |
| `contoh_payload_llm_kategori_ukuran.json` | Contoh payload agregat kategori × ukuran seperti saran advisor |
| `cover14/` | Varian dengan target stok 14 hari: 12 unit saran di 6 kombinasi, **lebih cocok untuk menguji narasi** |

## Memuat ke Supabase
```sql
\copy restock_forecasts (product_id, prediksi_7_hari, saran_tambah_pcs, prioritas, mae, rmse)
  FROM 'restock_forecasts_seed.csv' CSV HEADER;
```
`generated_at` terisi otomatis (`NOW()`). `product_id` harus sama dengan `products.id`. Dataset sintetis memakai id 1–1994; bila produk dimuat dengan id eksplisit, periksa apakah `id` bertipe `GENERATED ALWAYS` (butuh `OVERRIDING SYSTEM VALUE`). Bila id berbeda, petakan ulang lewat `(nama_produk, warna, ukuran)`.

## Cara angka dihitung (deterministik)
1. **Prediksi per kategori × ukuran** dari model terpilih benchmark (Gradient Boosting berloss Poisson, dilatih ulang pada semua data berlabel), dibulatkan ke INT. Sumber: `analysis/output/prediksi_sel_terbaru.csv`.
2. **Saran tambah** = `max(0, target − stok)`; target = prediksi (cover 7 hari), mengikuti contoh di `API_CONTRACT.md` (stok 2, prediksi 7, saran 5). Opsi `--cover-hari 14` memakai target 2 minggu.
3. **Alokasi ke produk** dengan metode sisa-terbesar; bobot = penjualan 91 hari varian + 0,5 bila masih berstok. Jumlah per kombinasi selalu sama dengan angka kombinasi (diperiksa dengan asersi).
4. **Prioritas** dari cover = stok ÷ (prediksi ÷ 7): Kritis bila stok 0 atau cover ≤ 3 hari, Tinggi bila ≤ 7 hari, selain itu Sedang. Baris dengan saran 0 diberi Sedang (default tabel).
   - Pada `cover14/` ada 1 baris (Cardigan Hijau, ukuran Semua Ukuran, stok 0) dengan `prediksi_7_hari` 0 tetapi `saran_tambah_pcs` 1: prediksi 7 hari sel itu terbulatkan ke 0, sedangkan target 14 hari terbulatkan ke 1. Ini konsisten dengan definisinya, bukan galat; cukup diketahui saat membaca data.
5. **`mae` dan `rmse`** (1,02 dan 1,43 unit) adalah galat **level model** pada data uji (kategori × ukuran per minggu), sama di semua baris. Lihat `analysis/benchmark_forecasting.ipynb`.

## Hasil pada data sintetis
- 81 baris (dari 1.994 produk); hanya produk dengan prediksi atau saran > 0 yang disertakan.
- Total prediksi 81 unit/minggu setelah pembulatan (79,5 sebelum dibulatkan). Total stok 628 unit.
- Dengan target 7 hari hanya **1 baris** yang butuh tambah stok (Jaket Denim Multicolor ukuran S, +1, Tinggi), karena stok toko besar dibanding penjualan mingguan. Dengan target 14 hari ada 12 baris. Ini hasil data sintetis, bukan kesimpulan tentang toko Egi.

## Batasan
- Saran per produk hanya formalitas agar cocok dengan skema. Barang thrift unik, jadi arti sebenarnya adalah **"tambah stok kategori X ukuran Y"**.
- `mae`/`rmse` per kombinasi (bukan per produk) disalin ke tiap baris. Maknanya perlu dicatat di README repo.
- `POST /restock/narrative` menerima **maksimal 50 item**: backend perlu memilih baris dengan saran > 0 (urut prioritas), bukan mengirim seluruh tabel.
- Pembuktian model hanya 5 minggu uji tanpa periode Lebaran; GBM tidak lebih baik dari baseline pada total kategori atau toko (lihat notebook).
- `periode_label` di contoh request diawali `CONTOH-`. Jangan kirim label asli (`2026-W49`) memakai data sintetis, karena `ai_weekly_narratives` meng-cache per `periode_label` (UNIQUE).

## Menjalankan ulang
```bash
cd scripts
python3 -I benchmark_models.py --splitdir ../data/split --outdir ../analysis/output --datadir ../data
python3 -I build_restock_seed.py --datadir ../data --outdir ../seed \
    --pred-file ../analysis/output/prediksi_sel_terbaru.csv --summary-json ../analysis/output/benchmark_ringkasan.json
python3 -I build_restock_seed.py ... --outdir ../seed/cover14 --cover-hari 14
```
