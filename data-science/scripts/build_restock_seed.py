"""
Membuat seed tabel `restock_forecasts` (Supabase) dari dataset sintetis v2.

Alur (semua deterministik, tanpa harga):
 1. Ramal per KATEGORI x UKURAN (30 sel) -> dibulatkan ke INT. Sumber: --pred-file (model terpilih benchmark) atau,
    bila tidak diberikan, baseline rata-rata penjualan 56 hari terakhir x 7.
 2. saran_tambah (sel) = max(0, target - stok); target = prediksi (cover 7 hari) <- konvensi contoh API_CONTRACT (stok 2, prediksi 7, saran 5)
    (parameter --cover-hari mengubah target, mis. 14 = stok cukup 2 minggu)
 3. Alokasikan prediksi & saran sel ke PRODUK (varian) dengan metode sisa-terbesar (largest remainder),
    bobot = penjualan 91 hari varian + 0.5 bila masih berstok. Jumlah per sel tetap sama dengan angka sel.
 4. prioritas per sel dari cover = stok / (prediksi/7) hari:  Kritis <=3 hari atau stok 0 ; Tinggi <=7 ; selain itu Sedang.
    Baris dengan saran 0 diberi 'Sedang' (default tabel).
 5. mae/rmse = galat level MODEL (kategori x ukuran per minggu, 5 titik uji) -> sama di semua baris.

Pemakaian:  python3 build_restock_seed.py --datadir ../data --outdir ../seed
"""
import argparse, json, math
from pathlib import Path
import numpy as np
import pandas as pd

SALES = ["Toko Offline", "WhatsApp", "Instagram"]
SIZES = ["S", "M", "L", "XL", "Semua Ukuran"]
CATS = ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]
TEST_ORIGINS = ["2026-10-18", "2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15"]


def largest_remainder(total: int, weights: pd.Series) -> pd.Series:
    """Bagi `total` (INT) ke indeks `weights` sehingga jumlahnya tepat `total`. Deterministik."""
    if total <= 0 or weights.sum() <= 0:
        return pd.Series(0, index=weights.index, dtype=int)
    q = total * weights / weights.sum()
    base = np.floor(q).astype(int)
    rem = int(total - base.sum())
    order = pd.DataFrame({"frac": q - base, "w": weights, "pid": weights.index}).sort_values(
        ["frac", "w", "pid"], ascending=[False, False, True])
    base.loc[order.index[:rem]] += 1
    return base.astype(int)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--datadir", default="../data")
    ap.add_argument("--outdir", default="../seed")
    ap.add_argument("--pred-file", default=None,
                    help="CSV prediksi per sel (kategori, ukuran, prediksi_float) dari benchmark_models.py; bila kosong dipakai baseline 56 hari x 7")
    ap.add_argument("--summary-json", default=None, help="benchmark_ringkasan.json (sumber MAE/RMSE level model)")
    ap.add_argument("--cover-hari", type=float, default=7.0,
                    help="target cover untuk saran (7 = sesuai contoh API_CONTRACT: saran = prediksi - stok)")
    a = ap.parse_args()
    dd, out = Path(a.datadir), Path(a.outdir); out.mkdir(parents=True, exist_ok=True)

    cat = pd.read_csv(dd / "categories.csv")
    p = pd.read_csv(dd / "products.csv").merge(
        cat.rename(columns={"id": "category_id", "nama_kategori": "kategori"})[["category_id", "kategori"]], on="category_id")
    m = pd.read_csv(dd / "stock_mutations.csv").merge(
        p[["id", "kategori", "ukuran"]].rename(columns={"id": "product_id"}), on="product_id")
    m["tg"] = pd.to_datetime(m.waktu_transaksi.str[:10])      # WIB; pada data ini 0 baris berbeda dari UTC (lihat notebook)
    s = m[(m.jenis == "KELUAR") & m.kanal.isin(SALES)]
    last = m.tg.max()
    days = pd.date_range("2025-01-01", last)
    idx = pd.MultiIndex.from_product([CATS, SIZES], names=["kategori", "ukuran"])
    d = s.groupby(["tg", "kategori", "ukuran"]).jumlah.sum().unstack(["kategori", "ukuran"]).reindex(index=days, columns=idx).fillna(0)

    # --- galat model (level sel kategori x ukuran per minggu), baseline rata-rata 56 hari x 7 ---
    err = []
    for o in pd.to_datetime(TEST_ORIGINS):
        f = d.loc[:o].iloc[-56:].mean() * 7
        act = d.loc[o + pd.Timedelta(days=1): o + pd.Timedelta(days=7)].sum()
        err.append((f - act).values)
    err = np.concatenate(err)
    mae, rmse = round(float(np.abs(err).mean()), 2), round(float(np.sqrt((err ** 2).mean())), 2)

    # --- ramalan sel ---
    model_name = "Baseline: rata-rata 56 hari x 7"
    if a.pred_file:
        pf = pd.read_csv(a.pred_file)
        assert pf.data_terakhir.iloc[0] == str(last.date()), "prediksi dibuat dari hari data terakhir yang berbeda"
        fc = pf.set_index(["kategori", "ukuran"]).prediksi_float.reindex(idx)
        assert fc.notna().all()
        model_name = pf.model.iloc[0]
        if a.summary_json:
            sm = json.loads(Path(a.summary_json).read_text(encoding="utf-8"))["uji"]
            mae, rmse = round(float(sm["MAE"]), 2), round(float(sm["RMSE"]), 2)
    else:
        fc = d.iloc[-56:].mean() * 7
    cell = pd.DataFrame({"prediksi_float": fc})
    cell["prediksi"] = np.floor(cell.prediksi_float + 0.5).astype(int)
    cell["terjual_7_hari"] = d.iloc[-7:].sum().astype(int)
    stok_cell = p.groupby(["kategori", "ukuran"]).stok_pcs.sum().reindex(idx).fillna(0).astype(int)
    cell["stok"] = stok_cell
    target = cell.prediksi if a.cover_hari == 7 else np.floor(cell.prediksi_float * a.cover_hari / 7 + 0.5).astype(int)
    cell["saran"] = (target - cell.stok).clip(lower=0).astype(int)
    cover = cell.stok / (cell.prediksi_float / 7).replace(0, np.nan)
    cell["cover_hari"] = cover.round(1)
    cell["prioritas"] = np.where(cell.saran <= 0, "Sedang",
                         np.where((cell.stok == 0) | (cover <= 3), "Kritis", np.where(cover <= 7, "Tinggi", "Sedang")))

    # --- alokasi ke produk ---
    cut = last - pd.Timedelta(days=90)
    sales91 = s[s.tg > cut].groupby("product_id").jumlah.sum()
    p["sales91"] = p.id.map(sales91).fillna(0)
    p["w"] = p.sales91 + 0.5 * (p.stok_pcs > 0)
    life = s.groupby("product_id").jumlah.sum()
    rows = []
    for (k, u), r in cell.iterrows():
        if r.prediksi <= 0 and r.saran <= 0:
            continue
        g = p[(p.kategori == k) & (p.ukuran == u)]
        c = g[g.w > 0]
        if c.empty:                                   # fallback: varian yang pernah laku
            c = g[g.id.map(life).fillna(0) > 0].assign(w=1.0)
        w = c.set_index("id").w
        pred_i = largest_remainder(int(r.prediksi), w)
        sar_i = largest_remainder(int(r.saran), w)
        for pid in w.index:
            if pred_i[pid] > 0 or sar_i[pid] > 0:
                rows.append((int(pid), int(pred_i[pid]), int(sar_i[pid]), r.prioritas if sar_i[pid] > 0 else "Sedang", k, u))
    seed = pd.DataFrame(rows, columns=["product_id", "prediksi_7_hari", "saran_tambah_pcs", "prioritas", "kategori", "ukuran"])
    seed["mae"], seed["rmse"] = mae, rmse
    seed = seed.sort_values("product_id").reset_index(drop=True)

    # --- cek kendala tabel & konsistensi ---
    assert seed.product_id.is_unique and set(seed.product_id) <= set(p.id)
    assert (seed.prediksi_7_hari >= 0).all() and (seed.saran_tambah_pcs >= 0).all()
    assert set(seed.prioritas) <= {"Kritis", "Tinggi", "Sedang"}
    for (k, u), r in cell.iterrows():
        g = seed[(seed.kategori == k) & (seed.ukuran == u)]
        assert g.prediksi_7_hari.sum() == r.prediksi, (k, u, "prediksi")      # tanpa pengecualian: tak ada unit yang hilang
        assert g.saran_tambah_pcs.sum() == r.saran, (k, u, "saran")
    assert seed.prediksi_7_hari.sum() == cell.prediksi.sum() and seed.saran_tambah_pcs.sum() == cell.saran.sum()

    # --- keluaran ---
    seed[["product_id", "prediksi_7_hari", "saran_tambah_pcs", "prioritas", "mae", "rmse"]].to_csv(out / "restock_forecasts_seed.csv", index=False)
    review = seed.merge(p[["id", "nama_produk", "warna", "stok_pcs"]], left_on="product_id", right_on="id").drop(columns="id")
    review.to_csv(out / "restock_forecasts_seed_untuk_review.csv", index=False)
    cell.reset_index()[["kategori", "ukuran", "stok", "terjual_7_hari", "prediksi", "saran", "cover_hari", "prioritas"]].rename(
        columns={"stok": "stok_tersisa", "prediksi": "prediksi_minggu_depan", "saran": "saran_restock_unit"}).to_csv(
        out / "ringkasan_kategori_ukuran.csv", index=False)

    # contoh request /api/v1/restock/narrative (sesuai API_CONTRACT: per produk)
    top = review[review.saran_tambah_pcs > 0].copy()
    top["o"] = top.prioritas.map({"Kritis": 0, "Tinggi": 1, "Sedang": 2})
    top = top.sort_values(["o", "saran_tambah_pcs"], ascending=[True, False]).head(10)
    cn = cat.set_index("nama_kategori").index  # noqa
    req = {"periode_label": "CONTOH-2026-W49", "prefer_local_llm": False, "items": [
        {"product_id": int(x.product_id), "nama_produk": x.nama_produk, "nama_kategori": x.kategori, "warna": x.warna,
         "ukuran": x.ukuran, "stok_pcs": int(x.stok_pcs), "prediksi_7_hari": int(x.prediksi_7_hari),
         "saran_tambah_pcs": int(x.saran_tambah_pcs), "prioritas": x.prioritas} for x in top.itertuples()]}
    req_path = out / "contoh_request_restock_narrative.json"
    if req["items"]:
        req_path.write_text(json.dumps(req, indent=2, ensure_ascii=False), encoding="utf-8")
    else:
        # kontrak API mewajibkan minimal 1 item; tanpa saran restock tidak ada yang perlu dinarasikan
        req_path.unlink(missing_ok=True)
        print("PERINGATAN: tidak ada baris dengan saran > 0, contoh request narasi tidak dibuat.")

    # contoh payload agregat kategori x ukuran (format saran advisor)
    agg = cell.reset_index()
    agg = agg[(agg.prediksi > 0) | (agg.stok > 0)]
    payload = [{"kategori": r.kategori, "ukuran": r.ukuran, "stok_tersisa": int(r.stok), "terjual_7_hari": int(r.terjual_7_hari),
                "prediksi_minggu_depan": int(r.prediksi), "saran_restock_unit": int(r.saran)} for r in agg.itertuples()]
    (out / "contoh_payload_llm_kategori_ukuran.json").write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    print("model:", model_name)
    print(f"data sampai {last.date()} | baris seed: {len(seed)} dari {len(p)} produk | MAE={mae} RMSE={rmse}")
    print("prioritas:", seed[seed.saran_tambah_pcs > 0].prioritas.value_counts().to_dict())
    print("sel dgn saran>0:", int((cell.saran > 0).sum()), "| total saran:", int(cell.saran.sum()), "| total prediksi:", int(cell.prediksi.sum()))
    print("saran_i > prediksi_i:", int((seed.saran_tambah_pcs > seed.prediksi_7_hari).sum()), "baris")


if __name__ == "__main__":
    main()
