# Seed `restock_forecasts` — dibuat dari DATA SINTETIS (A26-CS149, 6 kategori)

> **Isi folder ini berasal dari data sintetis (seed 149), bukan data Royal Thrift Store.** Gunakan untuk menguji alur Smart Restock Narrative. Jangan ditampilkan sebagai rekomendasi untuk Egi.
> Data sampai **26 Nov 2026**. Kategori: Blouse, Cardigan, Kemeja, Dress, Rok, Celana (Jaket dikeluarkan, keputusan tim 7 Des 2026). Tanpa kolom harga dan tanpa identitas pelanggan.

## Berkas
| Berkas | Isi |
|---|---|
| `restock_forecasts_seed.csv` | Target stok 7 hari. 79 baris; kolom persis tabel (tanpa `id` dan `generated_at`, keduanya default). **Semua baris `saran_tambah_pcs` = 0**, jadi tidak cocok untuk menguji narasi |
| `restock_forecasts_seed_untuk_review.csv` | Sama, ditambah nama produk, warna, stok, kategori, ukuran (untuk dibaca manusia) |
| `ringkasan_kategori_ukuran.csv` | 30 kombinasi kategori × ukuran: stok, terjual 7 hari, prediksi, saran, cover, prioritas |
| `cover14/contoh_request_restock_narrative.json` | Contoh body `POST /api/v1/restock/narrative` sesuai `ai-service/API_CONTRACT.md` (per produk, 7 item). Hanya ada di `cover14/`, karena kontrak mewajibkan minimal 1 item dan seed cover 7 hari tidak punya saran restock |
| `contoh_payload_llm_kategori_ukuran.json` | Contoh payload agregat kategori × ukuran seperti saran advisor |
| `cover14/` | Varian dengan target stok 14 hari: 81 baris, **7 baris dengan saran > 0 (total 7 unit di 5 kombinasi)**. **Pakai ini untuk menguji narasi** |

## Memuat ke Supabase
```sql
\copy restock_forecasts (product_id, prediksi_7_hari, saran_tambah_pcs, prioritas, mae, rmse)
  FROM 'cover14/restock_forecasts_seed.csv' CSV HEADER;
```
`generated_at` terisi otomatis (`NOW()`). `product_id` harus sama dengan `products.id`. Dataset sintetis memakai id 1–1750; bila produk dimuat dengan id eksplisit, periksa apakah `id` bertipe `GENERATED ALWAYS` (butuh `OVERRIDING SYSTEM VALUE`). Bila id berbeda, petakan ulang lewat `(nama_produk, warna, ukuran)`. Urutan `categories` pada data sintetis (Blouse, Cardigan, Kemeja, Dress, Rok, Celana) berbeda dari seed skema (yang masih memuat Jaket di id 5), jadi petakan kategori lewat **nama**, bukan nomor id.

## Cara angka dihitung (deterministik)
1. **Prediksi per kategori × ukuran** dari model terpilih benchmark (Gradient Boosting berloss Poisson, dilatih ulang pada semua data berlabel), dibulatkan ke INT. Sumber: `analysis/output/prediksi_sel_terbaru.csv`.
2. **Saran tambah** = `max(0, target − stok)`; target = prediksi (cover 7 hari), mengikuti contoh di `API_CONTRACT.md` (stok 2, prediksi 7, saran 5). Opsi `--cover-hari 14` memakai target 2 minggu.
3. **Alokasi ke produk** dengan metode sisa-terbesar; bobot = penjualan 91 hari varian + 0,5 bila masih berstok. Jumlah per kombinasi selalu sama dengan angka kombinasi (diperiksa dengan asersi).
4. **Prioritas** dari cover = stok ÷ (prediksi ÷ 7): Kritis bila stok 0 atau cover ≤ 3 hari, Tinggi bila ≤ 7 hari, selain itu Sedang. Baris dengan saran 0 diberi Sedang (default tabel).
   - Pada `cover14/` ada 2 baris (Kemeja Flanel Tartan Biru ukuran XL dan Dress Midi Floral Biru ukuran XL, keduanya stok 0) dengan `prediksi_7_hari` 0 tetapi `saran_tambah_pcs` 1: prediksi 7 hari sel itu terbulatkan ke 0, sedangkan target 14 hari terbulatkan ke 1. Ini konsisten dengan definisinya, bukan galat; cukup diketahui saat membaca data.
5. **`mae` dan `rmse`** (1,12 dan 1,63 unit) adalah galat **level model** pada data uji (kategori × ukuran per minggu), sama di semua baris. Lihat `analysis/benchmark_forecasting.ipynb`.

## Hasil pada data sintetis
- 79 baris di seed utama dan 81 baris di `cover14/` (dari 1.750 produk); hanya produk dengan prediksi atau saran > 0 yang disertakan.
- Total prediksi 79 unit/minggu setelah pembulatan (77,8 sebelum dibulatkan). Total stok 613 unit.
- Dengan target 7 hari **tidak ada** baris yang butuh tambah stok, karena stok toko besar dibanding penjualan mingguan. Dengan target 14 hari ada 7 baris: 2 Kritis (Kemeja XL, Dress XL), 2 Tinggi (Celana Semua Ukuran), 3 Sedang (Cardigan S, Kemeja L ×2). Ini hasil data sintetis, bukan kesimpulan tentang toko Egi.

## Batasan
- Saran per produk hanya formalitas agar cocok dengan skema. Barang thrift unik, jadi arti sebenarnya adalah **"tambah stok kategori X ukuran Y"**.
- `mae`/`rmse` per kombinasi (bukan per produk) disalin ke tiap baris. Maknanya perlu dicatat di README repo.
- `POST /restock/narrative` menerima **maksimal 50 item**: backend perlu memilih baris dengan saran > 0 (urut prioritas), bukan mengirim seluruh tabel.
- Pembuktian model hanya 5 minggu uji tanpa periode Lebaran. **Di data uji model terlatih tidak terbukti lebih baik dari baseline rata-rata 56 hari × 7** (selang selisih MAE memuat 0), jadi jangan menyajikan ramalan ini sebagai lebih akurat dari aturan sederhana (lihat notebook).
- `periode_label` di contoh request diawali `CONTOH-`. Jangan kirim label asli (`2026-W49`) memakai data sintetis, karena `ai_weekly_narratives` meng-cache per `periode_label` (UNIQUE).

## Menjalankan ulang
```bash
cd scripts
python3 -I benchmark_models.py --splitdir ../data/split --outdir ../analysis/output --datadir ../data
python3 -I build_restock_seed.py --datadir ../data --outdir ../seed \
    --pred-file ../analysis/output/prediksi_sel_terbaru.csv --summary-json ../analysis/output/benchmark_ringkasan.json
python3 -I build_restock_seed.py --datadir ../data --outdir ../seed/cover14 --cover-hari 14 \
    --pred-file ../analysis/output/prediksi_sel_terbaru.csv --summary-json ../analysis/output/benchmark_ringkasan.json
```
