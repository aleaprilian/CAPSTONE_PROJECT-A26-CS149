"""
Membangun tabel fitur + pembagian train / validasi / uji untuk peramalan unit terjual 7 hari ke depan
pada level KATEGORI x UKURAN (35 sel), sesuai payload advisor dan kolom `prediksi_7_hari`.

Unit data  : satu baris = (titik awal hari Minggu, kategori, ukuran).
Target `y` : unit terjual (kanal penjualan saja) pada 7 hari setelah titik awal (Senin-Minggu).
Fitur      : hanya dari data SAMPAI titik awal (lag penjualan, stok), ditambah kalender 7 hari target
             (kalender diketahui jauh hari). Tanpa kunci jawaban, tanpa harga.

Pembagian berdasarkan WAKTU, dengan embargo: jendela target sebuah baris tidak boleh melewati batas split.
  train : jendela target selesai <= 2026-08-31
  val   : jendela target di dalam 2026-09-01 .. 2026-10-15
  test  : jendela target di dalam 2026-10-16 .. 2026-11-26

Pemakaian: python3 build_split.py --datadir ../data --outdir ../data/split
"""
import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from calendar_features import calendar_row  # noqa: E402

SALES = ["Toko Offline", "WhatsApp", "Instagram"]
SIZES = ["S", "M", "L", "XL", "Semua Ukuran"]
CATS = ["Blouse", "Cardigan", "Kemeja", "Dress", "Jaket", "Rok", "Celana"]
IDX = pd.MultiIndex.from_product([CATS, SIZES], names=["kategori", "ukuran"])
H = 7
MIN_HISTORY = 56
SPLITS = {"train": (None, "2026-08-31"), "val": ("2026-09-01", "2026-10-15"), "test": ("2026-10-16", "2026-11-26")}


def load(datadir: Path):
    cat = pd.read_csv(datadir / "categories.csv")
    p = pd.read_csv(datadir / "products.csv").merge(
        cat.rename(columns={"id": "category_id", "nama_kategori": "kategori"})[["category_id", "kategori"]], on="category_id")
    m = pd.read_csv(datadir / "stock_mutations.csv").merge(
        p[["id", "kategori", "ukuran"]].rename(columns={"id": "product_id"}), on="product_id")
    m["tg"] = pd.to_datetime(m.waktu_transaksi.str[:10])     # WIB (di data ini sama dengan UTC; lihat notebook analisis)
    days = pd.date_range("2025-01-01", m.tg.max())
    sales = m[(m.jenis == "KELUAR") & m.kanal.isin(SALES)]
    d = sales.groupby(["tg", "kategori", "ukuran"]).jumlah.sum().unstack(["kategori", "ukuran"]).reindex(index=days, columns=IDX).fillna(0)
    m["delta"] = np.where(m.jenis == "MASUK", m.jumlah, -m.jumlah)
    stock = m.groupby(["tg", "kategori", "ukuran"]).delta.sum().unstack(["kategori", "ukuran"]).reindex(index=days, columns=IDX).fillna(0).cumsum()
    return d, stock


def week_calendar(start: pd.Timestamp) -> dict:
    """Hitung kemunculan tiap kondisi kalender dalam 7 hari target. Hanya dari tanggal."""
    c = dict(n_ramadan_awal=0, n_pra_lebaran=0, n_pasca_lebaran=0, n_tutup_lebaran=0, n_payday=0, n_libur_utama=0, n_twin=0)
    for k in range(H):
        day = (start + pd.Timedelta(days=k)).date()
        r = calendar_row(day)
        fase = r["fase_lebaran"]
        c["n_ramadan_awal"] += fase == "ramadan_awal"
        c["n_pra_lebaran"] += fase == "pra_lebaran"
        c["n_pasca_lebaran"] += fase == "pasca_lebaran"
        c["n_tutup_lebaran"] += fase == "tutup_lebaran"
        c["n_payday"] += r["is_payday_window"]
        c["n_libur_utama"] += r["is_libur_utama"]
        c["n_twin"] += r["is_twin_date"]
    return c


def make_features(d: pd.DataFrame, stock: pd.DataFrame, o: pd.Timestamp) -> pd.DataFrame:
    """Fitur untuk SEMUA 35 sel pada titik awal `o`. Hanya membaca baris <= o (dijaga dengan .loc[:o])."""
    h = d.loc[:o]
    s = stock.loc[:o]
    assert h.index.max() == o and len(h) >= MIN_HISTORY
    lag1 = h.iloc[-7:].sum()
    lag2 = h.iloc[-14:-7].sum()
    sum28 = h.iloc[-28:].sum()
    mean56 = h.iloc[-56:].mean() * 7
    cat28 = h.iloc[-28:].T.groupby(level="kategori").sum().T.sum() / 4          # unit/minggu per kategori, 28 hari
    store28 = h.iloc[-28:].values.sum() / 4
    stok_o = s.iloc[-1]
    f = pd.DataFrame({"y_lag1": lag1, "y_lag2": lag2, "y_sum28": sum28, "y_mean56x7": mean56}).reset_index()
    f["kat_mingguan_28"] = f.kategori.map(cat28)
    f["toko_mingguan_28"] = store28
    f["stok_origin"] = f.set_index(["kategori", "ukuran"]).index.map(stok_o).values
    f["stok_nol"] = (f.stok_origin <= 0).astype(int)
    f["cover_ratio"] = f.stok_origin / (f.y_mean56x7 + 0.5)
    cal = week_calendar(o + pd.Timedelta(days=1))
    for k, v in cal.items():
        f[k] = int(v)
    f["t_minggu"] = (o - pd.Timestamp("2025-01-01")).days / 7.0
    f["origin_date"] = o
    f["target_start"] = o + pd.Timedelta(days=1)
    f["target_end"] = o + pd.Timedelta(days=H)
    return f


def split_of(ts, te):
    for name, (a, b) in SPLITS.items():
        if (a is None or ts >= pd.Timestamp(a)) and te <= pd.Timestamp(b):
            return name
    return None          # embargo: jendela target melewati batas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--datadir", default="../data")
    ap.add_argument("--outdir", default="../data/split")
    a = ap.parse_args()
    out = Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
    d, stock = load(Path(a.datadir))
    last = d.index.max()
    origins = [o for o in pd.date_range(d.index.min() + pd.Timedelta(days=MIN_HISTORY - 1), last, freq="D")
               if o.weekday() == 6 and o + pd.Timedelta(days=H) <= last]
    rows = []
    for o in origins:
        f = make_features(d, stock, o)
        y = d.loc[o + pd.Timedelta(days=1): o + pd.Timedelta(days=H)].sum()
        f["y"] = f.set_index(["kategori", "ukuran"]).index.map(y).values.astype(int)
        f["split"] = split_of(f.target_start.iloc[0], f.target_end.iloc[0])
        rows.append(f)
    df = pd.concat(rows, ignore_index=True)
    emb = df[df.split.isna()].origin_date.dt.date.unique().tolist()
    df = df[df.split.notna()].copy()
    cols = ["split", "origin_date", "target_start", "target_end", "kategori", "ukuran", "y"] + [
        c for c in df.columns if c not in ("split", "origin_date", "target_start", "target_end", "kategori", "ukuran", "y")]
    df = df[cols]
    # ---- uji kebocoran: fitur dihitung ulang dari data yang DIPOTONG di titik awal harus identik ----
    rng = np.random.default_rng(0)
    for o in rng.choice(df.origin_date.unique(), size=6, replace=False):
        o = pd.Timestamp(o)
        f_full = make_features(d, stock, o)
        f_cut = make_features(d.loc[:o], stock.loc[:o], o)
        pd.testing.assert_frame_equal(f_full, f_cut)
    for name in ["train", "val", "test"]:
        part = df[df.split == name]
        part.drop(columns="split").to_csv(out / f"{name}.csv", index=False)
        print(f"{name:5s}: {len(part):5d} baris | {part.origin_date.nunique():3d} minggu | target {part.target_start.min().date()} .. {part.target_end.max().date()} | rata-rata y = {part.y.mean():.2f} | y=0: {100*(part.y==0).mean():.1f}%")
    print("origin dibuang (embargo):", emb)
    tr, va, te = (df[df.split == s] for s in ("train", "val", "test"))
    assert tr.target_end.max() < va.target_start.min() and va.target_end.max() < te.target_start.min()
    print("uji kebocoran fitur (6 titik awal acak): LOLOS | urutan waktu antar-split: LOLOS")


if __name__ == "__main__":
    main()
