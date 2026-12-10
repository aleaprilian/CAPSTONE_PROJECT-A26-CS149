#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_features.py
=================
Menurunkan tabel analisis harian dari TIGA tabel skema Supabase (categories, products, stock_mutations).
Pipeline yang sama berlaku untuk data sintetis maupun data asli Egi / ekspor database aplikasi.

Aturan yang dikunci di sini (lihat README v2):
  1. PENJUALAN = jenis 'KELUAR' DAN kanal IN ('Toko Offline','WhatsApp','Instagram').
     KELUAR dengan kanal 'Penyesuaian' (opname: hilang/rusak) mengubah stok tetapi BUKAN permintaan.
  2. waktu_transaksi (TIMESTAMPTZ) dikonversi ke Asia/Jakarta sebelum dipotong menjadi tanggal.
  3. Stok historis TIDAK disimpan di products (hanya stok saat ini); direkonstruksi dari kumulatif
     mutasi (+MASUK, -KELUAR). Wajib: stok awal tercatat sebagai MASUK.
  4. Fitur kalender dihitung hanya dari tanggal (calendar_features.py).

Keluaran (folder --outdir):
  demand_harian_kategori.csv   satu baris per (tanggal, kategori)
  stok_harian_kat_ukuran.csv   satu baris per (tanggal, kategori, ukuran)

Pakai:  python3 build_features.py --datadir ../data --outdir ../data
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from calendar_features import calendar_row  # noqa: E402

SALES_CHANNELS = ("Toko Offline", "WhatsApp", "Instagram")
ONLINE_CHANNELS = ("WhatsApp", "Instagram")
SIZES = ["S", "M", "L", "XL", "Semua Ukuran"]
TZ = "Asia/Jakarta"


def load_mutations(datadir: Path):
    cat = pd.read_csv(datadir / "categories.csv")
    prod = pd.read_csv(datadir / "products.csv")
    mut = pd.read_csv(datadir / "stock_mutations.csv")
    w = pd.to_datetime(mut["waktu_transaksi"], utc=True).dt.tz_convert(TZ)      # aturan 2
    mut["tanggal"] = w.dt.tz_localize(None).dt.normalize()
    mut["jam"] = w.dt.hour
    prod = prod.merge(cat.rename(columns={"id": "category_id", "nama_kategori": "kategori"}), on="category_id")
    mut = mut.merge(prod[["id", "kategori", "ukuran"]].rename(columns={"id": "product_id"}), on="product_id")
    return cat, prod, mut


def build(datadir: Path, outdir: Path):
    cat, prod, mut = load_mutations(datadir)
    days = pd.date_range(mut["tanggal"].min(), mut["tanggal"].max(), freq="D")
    cats = list(cat.sort_values("id")["nama_kategori"])

    mut["is_sale"] = (mut["jenis"] == "KELUAR") & mut["kanal"].isin(SALES_CHANNELS)   # aturan 1
    mut["delta"] = np.where(mut["jenis"] == "MASUK", mut["jumlah"], -mut["jumlah"])

    # --- penjualan harian per kategori & kanal ---
    s = mut[mut["is_sale"]]
    idx = pd.MultiIndex.from_product([days, cats], names=["tanggal", "kategori"])
    unit = s.groupby(["tanggal", "kategori"])["jumlah"].sum().reindex(idx, fill_value=0).rename("unit_terjual")
    toko = s[s["kanal"] == "Toko Offline"].groupby(["tanggal", "kategori"])["jumlah"].sum() \
        .reindex(idx, fill_value=0).rename("unit_toko_offline")
    onl = s[s["kanal"].isin(ONLINE_CHANNELS)].groupby(["tanggal", "kategori"])["jumlah"].sum() \
        .reindex(idx, fill_value=0).rename("unit_online")

    # --- rekonstruksi stok akhir hari per produk (aturan 3) ---
    net = mut.groupby(["tanggal", "product_id"])["delta"].sum().unstack(fill_value=0).reindex(days, fill_value=0)
    stock = net.cumsum()                                           # hari x produk
    assert (stock.to_numpy() >= 0).all(), "stok hasil rekonstruksi tidak boleh negatif"
    meta = prod.set_index("id").loc[stock.columns]
    stok_cat = stock.T.groupby(meta["kategori"].to_numpy()).sum().T.reindex(columns=cats)
    sku_cat = (stock > 0).T.groupby(meta["kategori"].to_numpy()).sum().T.reindex(columns=cats)
    stok_cs = stock.T.groupby([meta["kategori"].to_numpy(), meta["ukuran"].to_numpy()]).sum().T
    stok_cs = stok_cs.reindex(columns=pd.MultiIndex.from_product([cats, SIZES]), fill_value=0)

    habis = pd.DataFrame({c: (stok_cs[c] == 0).sum(axis=1) for c in cats})

    daily = pd.concat([unit, toko, onl], axis=1).reset_index()
    daily["stok_akhir"] = stok_cat.stack().reindex(idx).to_numpy()
    daily["sku_tersedia"] = sku_cat.stack().reindex(idx).to_numpy()
    daily["jumlah_ukuran_habis"] = habis.stack().reindex(idx).to_numpy()
    cal = pd.DataFrame([dict(tanggal=pd.Timestamp(d), **calendar_row(d.date())) for d in days])
    daily = daily.merge(cal, on="tanggal", how="left")
    daily.to_csv(outdir / "demand_harian_kategori.csv", index=False)

    # --- stok & penjualan per kategori x ukuran ---
    sz = s.groupby(["tanggal", "kategori", "ukuran"])["jumlah"].sum()
    idx3 = pd.MultiIndex.from_product([days, cats, SIZES], names=["tanggal", "kategori", "ukuran"])
    cs = pd.DataFrame({
        "stok_akhir": stok_cs.stack([0, 1], future_stack=True).reindex(idx3, fill_value=0),
        "unit_terjual": sz.reindex(idx3, fill_value=0),
    }).reset_index()
    cs.to_csv(outdir / "stok_harian_kat_ukuran.csv", index=False)
    print(f"Selesai. demand_harian_kategori={len(daily)} baris, stok_harian_kat_ukuran={len(cs)} baris, "
          f"{days.min().date()} s.d. {days.max().date()}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--datadir", default="../data")
    ap.add_argument("--outdir", default="../data")
    a = ap.parse_args()
    build(Path(a.datadir), Path(a.outdir))
