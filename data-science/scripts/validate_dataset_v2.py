#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
validate_dataset_v2.py
======================
Validasi otomatis dataset Royal Thrift Store (A26-CS149) terhadap skema database/supabase_schema.sql.

Memenuhi skenario uji "Kualitas data dan dataset" pada Project Plan:
  - 100% bebas duplikasi
  - tidak ada null pada kolom wajib
  - tidak ada data finansial privat (harga, nominal, laba, margin, biaya)
Ditambah: constraint skema (enum, UNIQUE varian, kanal-jenis, jumlah > 0, stok >= 0),
integritas referensial, rekonsiliasi stok, stok tidak pernah negatif menurut urutan waktu,
dan konsistensi tabel turunan (demand_harian_kategori.csv) terhadap stock_mutations.

Pakai:   python3 -I validate_dataset_v2.py --datadir ../data
Exit code 0 = semua lolos, 1 = ada yang gagal. Mandiri (hanya butuh pandas).
"""
import argparse
import re
import sys
from pathlib import Path

import pandas as pd

FORBIDDEN = re.compile(r"harga|price|nominal|rp\b|rupiah|untung|laba|profit|margin|biaya|cost|revenue|omzet|"
                       r"nama_pelanggan|customer|pembeli|telepon|phone|no_hp|alamat|email", re.I)

# --- mirror skema (database/supabase_schema.sql) ---
SIZES = {"S", "M", "L", "XL", "Semua Ukuran"}                        # ENUM product_size
JENIS = {"KELUAR", "MASUK"}                                           # ENUM mutation_type
KANAL = {"Toko Offline", "WhatsApp", "Instagram", "Stok baru", "Penyesuaian"}   # ENUM sales_channel
KANAL_PER_JENIS = {"KELUAR": {"Toko Offline", "WhatsApp", "Instagram", "Penyesuaian"},   # chk_mutations_kanal_jenis
                   "MASUK": {"Stok baru", "Penyesuaian"}}
SALES = {"Toko Offline", "WhatsApp", "Instagram"}
EXPECTED_CATS = ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]   # 6 kategori (Jaket dikeluarkan 7 Des 2026)

REQUIRED = {
    "categories.csv": ["id", "nama_kategori"],
    "products.csv": ["id", "category_id", "nama_produk", "warna", "ukuran", "stok_pcs", "created_at"],
    "stock_mutations.csv": ["id", "product_id", "jenis", "jumlah", "kanal", "waktu_transaksi"],
    "demand_harian_kategori.csv": ["tanggal", "kategori", "unit_terjual", "stok_akhir", "toko_buka"],
}

results = []


def check(name: str, ok: bool, detail: str = ""):
    results.append((name, ok, detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f"  -> {detail}" if detail else ""))


def main(datadir: Path) -> int:
    dfs = {}
    for f in REQUIRED:
        path = datadir / f
        if not path.exists():
            check(f"File ada: {f}", False, "tidak ditemukan (jalankan build_features.py untuk tabel turunan)")
            return 1
        dfs[f] = pd.read_csv(path)
    cat, prod, mut, day = (dfs[k] for k in REQUIRED)

    # 1. Kolom finansial / identitas terlarang
    bad = {}
    for p in sorted(datadir.glob("*.csv")):
        cols = [c for c in pd.read_csv(p, nrows=0).columns if FORBIDDEN.search(c)]
        if cols:
            bad[p.name] = cols
    check("Tidak ada kolom harga/finansial/identitas pelanggan", not bad, str(bad) if bad else "")
    free = mut["catatan"].dropna().astype(str)
    check("kolom catatan tidak memuat nominal/identitas (kata terlarang)", not free.str.contains(FORBIDDEN).any())

    # 2. Kolom wajib ada & tidak null
    for f, cols in REQUIRED.items():
        df = dfs[f]
        missing = [c for c in cols if c not in df.columns]
        nulls = {c: int(df[c].isna().sum()) for c in cols if c in df.columns and df[c].isna().any()}
        check(f"{f}: kolom wajib lengkap & tanpa null", not missing and not nulls, f"hilang={missing} null={nulls}")

    # 3. Duplikasi & UNIQUE constraint skema
    for f, df in dfs.items():
        check(f"{f}: tanpa baris duplikat penuh", int(df.duplicated().sum()) == 0, f"{int(df.duplicated().sum())} duplikat")
    check("categories.id unik", cat["id"].is_unique)
    check("uq_categories_nama: nama_kategori unik", cat["nama_kategori"].is_unique)
    check("products.id unik", prod["id"].is_unique)
    n_uq = int(prod.duplicated(subset=["nama_produk", "warna", "ukuran"]).sum())
    check("uq_products_variant: (nama_produk, warna, ukuran) unik", n_uq == 0, f"{n_uq} pelanggaran")
    check("stock_mutations.id unik", mut["id"].is_unique)
    content = [c for c in mut.columns if c != "id"]
    n_dup = int(mut.duplicated(subset=content).sum())
    check("stock_mutations: tanpa baris identik selain id", n_dup == 0, f"{n_dup} baris identik")
    check("demand_harian: kunci (tanggal, kategori) unik", int(day.duplicated(subset=["tanggal", "kategori"]).sum()) == 0)

    # 4. Domain nilai & CHECK constraint
    check("master kategori = 6 kategori (Jaket dikeluarkan; urutan seed skema)", list(cat.sort_values("id")["nama_kategori"]) == EXPECTED_CATS,
          str(list(cat["nama_kategori"])))
    check("ENUM product_size valid", set(prod["ukuran"]) <= SIZES, str(set(prod["ukuran"]) - SIZES))
    check("ENUM mutation_type valid", set(mut["jenis"]) <= JENIS, str(set(mut["jenis"]) - JENIS))
    check("ENUM sales_channel valid", set(mut["kanal"]) <= KANAL, str(set(mut["kanal"]) - KANAL))
    bad_kj = mut[[k not in KANAL_PER_JENIS.get(j, set()) for j, k in zip(mut["jenis"], mut["kanal"])]]
    check("chk_mutations_kanal_jenis terpenuhi", bad_kj.empty, f"{len(bad_kj)} baris")
    check("chk_mutations_jumlah_pos: jumlah bulat > 0",
          bool(pd.api.types.is_integer_dtype(mut["jumlah"]) and (mut["jumlah"] > 0).all()))
    check("chk_products_stok_non_neg: stok_pcs bulat >= 0",
          bool(pd.api.types.is_integer_dtype(prod["stok_pcs"]) and (prod["stok_pcs"] >= 0).all()))
    check("nama_produk & warna tidak kosong",
          bool(prod["nama_produk"].astype(str).str.strip().ne("").all() and prod["warna"].astype(str).str.strip().ne("").all()))
    check("demand_harian.unit_terjual bulat >= 0",
          bool(pd.api.types.is_integer_dtype(day["unit_terjual"]) and (day["unit_terjual"] >= 0).all()))

    # 5. Integritas referensial
    check("products.category_id ada di categories", set(prod["category_id"]) <= set(cat["id"]))
    check("stock_mutations.product_id ada di products", set(mut["product_id"]) <= set(prod["id"]))
    check("setiap produk punya minimal satu mutasi", set(prod["id"]) <= set(mut["product_id"]))

    # 6. Waktu: TIMESTAMPTZ lengkap dengan offset
    has_tz = mut["waktu_transaksi"].astype(str).str.contains(r"(?:[+-]\d{2}:?\d{2}|Z)$", regex=True).all()
    check("waktu_transaksi memuat offset zona waktu (TIMESTAMPTZ)", bool(has_tz))
    w = pd.to_datetime(mut["waktu_transaksi"], utc=True)
    mut = mut.assign(_w=w, _tgl=w.dt.tz_convert("Asia/Jakarta").dt.tz_localize(None).dt.normalize())

    # 7. Rekonsiliasi stok: stok_pcs == total MASUK - total KELUAR
    mut["_d"] = mut["jumlah"].where(mut["jenis"] == "MASUK", -mut["jumlah"])
    net = mut.groupby("product_id")["_d"].sum()
    diff = prod.set_index("id")["stok_pcs"].sub(net, fill_value=0)
    check("stok_pcs == sum(MASUK) - sum(KELUAR) untuk semua produk", bool((diff == 0).all()), f"selisih pada {(diff != 0).sum()} produk")

    # 8. Stok tidak pernah negatif menurut urutan waktu (aturan record_stock_sale)
    m = mut.sort_values(["_w", "id"])
    run = m.groupby("product_id")["_d"].cumsum()
    check("stok produk tidak pernah negatif menurut urutan waktu", bool((run >= 0).all()), f"min={run.min()}")
    first = m.groupby("product_id").head(1)
    check("mutasi pertama tiap produk = MASUK (prasyarat rekonstruksi stok)", bool((first["jenis"] == "MASUK").all()))

    # 9. Konsistensi tabel turunan vs stock_mutations
    day["tanggal"] = pd.to_datetime(day["tanggal"])
    sale = mut[(mut["jenis"] == "KELUAR") & mut["kanal"].isin(SALES)]
    t = sale.groupby("_tgl")["jumlah"].sum()
    d = day.groupby("tanggal")["unit_terjual"].sum()
    j = pd.concat([t, d], axis=1, keys=["mut", "day"], sort=True).fillna(0)
    check("unit_terjual harian == total penjualan di stock_mutations (WIB, tanpa Penyesuaian)",
          bool((j["mut"] == j["day"]).all()), f"beda pada {(j['mut'] != j['day']).sum()} hari")
    if {"unit_toko_offline", "unit_online"} <= set(day.columns):
        check("unit_terjual == unit_toko_offline + unit_online",
              bool((day["unit_terjual"] == day["unit_toko_offline"] + day["unit_online"]).all()))
    check("hari toko tutup tidak punya penjualan", int(day.loc[day.toko_buka == 0, "unit_terjual"].sum()) == 0)
    full = pd.date_range(day["tanggal"].min(), day["tanggal"].max())
    check("rentang tanggal harian kontinu (tanpa bolong)", day["tanggal"].nunique() == len(full))
    last = day[day["tanggal"] == day["tanggal"].max()].set_index("kategori")["stok_akhir"]
    from_prod = prod.merge(cat.rename(columns={"id": "category_id"}), on="category_id") \
        .groupby("nama_kategori")["stok_pcs"].sum()
    dd = last.sub(from_prod, fill_value=0)
    check("stok_akhir hari terakhir per kategori == sum stok_pcs produk", bool((dd == 0).all()),
          f"selisih={dd[dd != 0].to_dict()}")

    n_fail = sum(1 for _, ok, _ in results if not ok)
    print(f"\nRingkasan: {len(results) - n_fail}/{len(results)} pemeriksaan lolos.")
    return 0 if n_fail == 0 else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--datadir", default="../data")
    sys.exit(main(Path(ap.parse_args().datadir)))
