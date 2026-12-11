#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_dummy_data_v2.py
=========================
Generator dataset SINTETIS v2 untuk Royal Thrift Store (Tim A26-CS149, Asah 2026),
dibentuk persis mengikuti skema database/supabase_schema.sql:

  categories        6 kategori   : Blouse, Cardigan, Kemeja, Dress, Rok, Celana (Jaket dikeluarkan, 7 Des 2026)
  products          varian unik  : UNIQUE (nama_produk, warna, ukuran); ukuran S/M/L/XL/Semua Ukuran
  stock_mutations   jenis KELUAR/MASUK; kanal sesuai chk_mutations_kanal_jenis:
                      KELUAR -> Toko Offline | WhatsApp | Instagram | Penyesuaian
                      MASUK  -> Stok baru | Penyesuaian

PENTING
-------
* 100% SINTETIS. Bukan data transaksi Royal Thrift Store. Tidak ada kolom harga/laba/identitas.
* Parameter permintaan = ASUMSI (lihat DATA_README.md). Pola yang "ditemukan" pada analisis
  adalah pola yang ditanam di sini, BUKAN temuan bisnis tentang toko Egi.
* Kaos dan Sweater/Hoodie TIDAK ada karena tidak ada di master kategori skema. Bila ditambahkan,
  cukup ubah CATEGORY_SHARE, STYLES, RAMADAN_CAT_MULT, RAINY_CATS.
* Waktu dicatat dalam WIB (+07:00), sama seperti kolom TIMESTAMPTZ di database.

Cara pakai:
    python3 generate_dummy_data_v2.py --outdir ../data
Reproducible: seed tetap (default 149).
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from calendar_features import LEBARAN, daterange, is_payday_window, is_twin_date, phase_info  # noqa: E402

# --------------------------------------------------------------------------------------
# 0. KONFIGURASI UTAMA
# --------------------------------------------------------------------------------------
SEED = 149
START = date(2025, 1, 1)
END = date(2026, 11, 26)          # akhir Minggu 1 proyek (20-26 Nov 2026)
BASE_TOTAL = 7.5                  # ASUMSI: unit/hari pada hari "normal" sebelum pengali (toko kecil)
TREND_TOTAL_GROWTH = 0.20         # ASUMSI: pertumbuhan linier 20% sepanjang periode
NB_DISPERSION = 5.0               # ASUMSI: overdispersi Negative Binomial
DAY_SHOCK_SIGMA = 0.25            # ASUMSI: variasi ramai/sepi harian (foot traffic)
OPENING_STOCK_UNITS = 700         # ASUMSI: stok awal saat "digitalisasi" 1 Jan 2025
RESTOCK_COVER = (0.90, 1.08)      # ASUMSI: pemilik kulakan ~ 90-108% dari rata-rata penjualan 28 hari terakhir
P_OPNAME_FOUND = 0.15             # ASUMSI: sebagian koreksi opname adalah barang ditemukan (MASUK/Penyesuaian)
TZ = "+07:00"                     # WIB

# Master kategori. REVISI 7 Des 2026: Jaket dikeluarkan atas keputusan tim (stok thrift Egi didominasi
# Blouse/Cardigan/Kemeja). Sisa 6 kategori dengan urutan seed skema (Jaket dilewati).
CATEGORIES = ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]

# ASUMSI TIM: proporsi kategori. Diturunkan dari v1 dengan membuang Kaos & Sweater/Hoodie lalu
# menormalkan ulang (Kemeja/Blouse dibelah ~1:2 setelah Kemeja Flanel digabung ke Kemeja;
# tiga jenis celana digabung). Perlu dikalibrasi dengan catatan penjualan Egi.
# Setelah Jaket dikeluarkan (semula 12%), sisanya dinormalkan ulang secara proporsional.
_SHARE_RAW = {"Blouse": 0.10, "Cardigan": 0.08, "Kemeja": 0.19, "Dress": 0.14, "Rok": 0.07, "Celana": 0.30}
CATEGORY_SHARE = {c: v / sum(_SHARE_RAW.values()) for c, v in _SHARE_RAW.items()}

# Enum product_size di skema. Bentuk lonceng berpusat di M/L (heuristik size-curve ritel).
SIZES = ["S", "M", "L", "XL", "Semua Ukuran"]
SIZE_SHARE = np.array([0.23, 0.33, 0.25, 0.11, 0.08])

# Kanal penjualan (enum sales_channel). ASUMSI TIM dari wawancara: toko fisik + IG + WA.
CHANNEL_SHARE = {"Toko Offline": 0.55, "Instagram": 0.27, "WhatsApp": 0.18}
CHANNELS = list(CHANNEL_SHARE)
ONLINE = ("Instagram", "WhatsApp")

# ASUMSI: pola hari dalam seminggu, Senin..Minggu
DOW_MULT = [0.85, 0.80, 0.85, 0.90, 1.10, 1.45, 1.25]

# ASUMSI: efek kategori saat Ramadan (busana sopan naik) & musim hujan (outer naik).
# Celana: hanya sebagian (kulot/panjang) yang naik, jadi pengali gabungan kecil.
RAMADAN_CAT_MULT = {"Kemeja": 1.25, "Blouse": 1.25, "Dress": 1.30, "Rok": 1.25, "Celana": 1.06}
RAINY_CATS = {"Cardigan"}
RAINY_MONTHS = {10, 11, 12, 1}
RAINY_MULT = 1.12

STYLES = {
    "Blouse": ["Blouse Satin", "Blouse Floral", "Blouse Puff Sleeve", "Blouse Peplum Kerah", "Blouse Lengan Balon", "Blouse Polos"],
    "Cardigan": ["Cardigan Rajut", "Cardigan Oversize", "Cardigan Crop", "Cardigan Kancing"],
    "Kemeja": ["Kemeja Oxford", "Kemeja Linen", "Kemeja Stripe", "Kemeja Polos", "Kemeja Kotak-kotak",
               "Kemeja Flanel Kotak", "Kemeja Flanel Oversize", "Kemeja Flanel Tartan"],
    "Dress": ["Dress Midi Floral", "Dress Polos", "Dress Denim", "Dress Kotak", "Dress Rajut", "Dress A-Line"],
    "Rok": ["Rok Plisket", "Rok Denim", "Rok Mini", "Rok Midi", "Rok Layer"],
    "Celana": ["Jeans Highwaist", "Jeans Baggy", "Jeans Straight", "Jeans Mom Fit", "Jeans Wide Leg",
               "Kulot Polos", "Celana Wide Leg", "Cargo Pants", "Celana Bahan",
               "Celana Pendek Chino", "Hot Pants Denim", "Celana Pendek Katun"],
}
STYLE_TO_CAT = {s: c for c, ss in STYLES.items() for s in ss}
assert len(STYLE_TO_CAT) == sum(len(v) for v in STYLES.values()), "nama gaya harus unik antar kategori"

COLORS = {
    "Hitam": 0.18, "Putih": 0.12, "Biru": 0.12, "Abu-abu": 0.10, "Navy": 0.07, "Coklat": 0.07,
    "Krem": 0.08, "Hijau": 0.06, "Merah": 0.05, "Pink": 0.05, "Kuning": 0.02, "Ungu": 0.02, "Multicolor": 0.06,
}
JEANS_COLORS = {"Biru": 0.50, "Navy": 0.20, "Hitam": 0.15, "Abu-abu": 0.08, "Putih": 0.07}
STOCK_PER_PRODUCT_P = [0.58, 0.20, 0.12, 0.06, 0.04]   # P(unit per kemunculan varian dalam batch = 1..5)
BASKET_P = [0.70, 0.22, 0.06, 0.02]                    # P(isi keranjang = 1..4 unit)

# ASUMSI jam transaksi (WIB). Sengaja 09:00-23:59 sehingga tanggal WIB = tanggal UTC.
HOUR_W = {
    "Toko Offline": (list(range(10, 21)), [2, 3, 4, 5, 6, 8, 10, 11, 10, 7, 4]),
    "Instagram": (list(range(11, 24)), [2, 3, 3, 3, 3, 4, 5, 8, 11, 12, 9, 5, 2]),
    "WhatsApp": (list(range(9, 23)), [3, 4, 5, 5, 5, 5, 5, 5, 6, 8, 9, 8, 5, 2]),
}
RESTOCK_TIME = (8, 30)
OPNAME_TIME = (23, 55)


# --------------------------------------------------------------------------------------
# 1. PENGALI PERMINTAAN (ASUMSI; hanya dipakai generator)
# --------------------------------------------------------------------------------------
def other_mult(d: date) -> float:
    pay = 1.15 if is_payday_window(d) else 1.0
    yearend = 1.10 if (d.month == 12 and d.day >= 20) or (d.month == 1 and d.day <= 3) else 1.0
    school = 1.10 if date(d.year, 7, 14) <= d <= date(d.year, 8, 31) else 1.0
    return max(pay, yearend, school)


def twin_mult(d: date, channel: str) -> float:
    """Efek 11.11 / 12.12 (Harbolnas) hanya pada kanal online (IG/WA)."""
    if channel not in ONLINE:
        return 1.0
    for m, dd in ((11, 11), (12, 12)):
        k = abs((d - date(d.year, m, dd)).days)
        if k == 0:
            return 1.30
        if k == 1:
            return 1.10
    return 1.0


def trend_mult(d: date) -> float:
    return 1.0 + TREND_TOTAL_GROWTH * (d - START).days / (END - START).days


def cal_mult_det(d: date) -> float:
    """Pengali kalender deterministik (dipakai pemilik untuk mengantisipasi kebutuhan restock)."""
    _, pm, _, _ = phase_info(d)
    return DOW_MULT[d.weekday()] * trend_mult(d) * pm * other_mult(d)


def cat_mult(cat: str, d: date, is_ramadan: bool) -> float:
    m = 1.0
    if is_ramadan:
        m *= RAMADAN_CAT_MULT.get(cat, 1.0)
    if cat in RAINY_CATS and d.month in RAINY_MONTHS:
        m *= RAINY_MULT
    return m


def nb_draw(rng, mu: float) -> int:
    if mu <= 0:
        return 0
    p = NB_DISPERSION / (NB_DISPERSION + mu)
    return int(rng.negative_binomial(NB_DISPERSION, p))


def ts(d: date, hh: int, mm: int) -> str:
    return f"{d.isoformat()}T{hh:02d}:{mm:02d}:00{TZ}"


# --------------------------------------------------------------------------------------
# 2. SIMULASI
# --------------------------------------------------------------------------------------
def run(outdir: Path, seed: int = SEED):
    rng = np.random.default_rng(seed)
    cat_p = np.array([CATEGORY_SHARE[c] for c in CATEGORIES])
    cat_p = cat_p / cat_p.sum()
    size_p = SIZE_SHARE / SIZE_SHARE.sum()
    color_names = list(COLORS)
    color_p = np.array(list(COLORS.values())) / sum(COLORS.values())
    jcolor_names = list(JEANS_COLORS)
    jcolor_p = np.array(list(JEANS_COLORS.values())) / sum(JEANS_COLORS.values())

    variants = {}                 # (nama_produk, warna, ukuran) -> id (int)
    products = {}                 # id -> dict
    qty_now = {}                  # id -> stok sekarang
    pool = {(c, s): {} for c in CATEGORIES for s in SIZES}   # (cat,size) -> {id: qty>0}
    mutasi = []                   # baris stock_mutations (urut simulasi)
    gt_rows = []
    batch_counter = 0

    def add_stock(pid: int, q: int):
        qty_now[pid] += q
        pr = products[pid]
        pool[(pr["kategori"], pr["ukuran"])][pid] = qty_now[pid]

    def new_batch(d: date, total_units: int, is_opening: bool = False):
        nonlocal batch_counter
        bid = f"B{batch_counter:03d}"
        batch_counter += 1
        cat_mix = rng.dirichlet(cat_p * (60 if is_opening else 25))
        per_cat = rng.multinomial(total_units, cat_mix)
        batch_in = Counter()
        for ci, ncat in enumerate(per_cat):
            if ncat == 0:
                continue
            cat = CATEGORIES[ci]
            size_mix = rng.dirichlet(size_p * (40 if is_opening else 15))
            per_size = rng.multinomial(int(ncat), size_mix)
            for si, n in enumerate(per_size):
                n = int(n)
                size = SIZES[si]
                while n > 0:
                    q = min(n, int(rng.choice([1, 2, 3, 4, 5], p=STOCK_PER_PRODUCT_P)))
                    n -= q
                    style = str(rng.choice(STYLES[cat]))
                    if style.startswith("Jeans"):
                        color = str(rng.choice(jcolor_names, p=jcolor_p))
                    else:
                        color = str(rng.choice(color_names, p=color_p))
                    key = (style, color, size)
                    pid = variants.get(key)
                    if pid is None:                                  # varian baru
                        pid = len(variants) + 1
                        variants[key] = pid
                        products[pid] = dict(id=pid, kategori=cat, nama_produk=style, warna=color,
                                             ukuran=size, created_date=d)
                        qty_now[pid] = 0
                    add_stock(pid, q)
                    batch_in[pid] += q
        catatan = "Stok awal digitalisasi" if is_opening else f"Kulakan {bid}"
        for pid, q in batch_in.items():
            mutasi.append(dict(product_id=pid, jenis="MASUK", jumlah=int(q), kanal="Stok baru",
                               catatan=catatan, waktu_transaksi=ts(d, *RESTOCK_TIME)))
        return bid

    def take(cat: str, size: str, k: int):
        p = pool[(cat, size)]
        sold = []
        for _ in range(k):
            if not p:
                break
            pids = list(p.keys())
            w = np.array([p[x] for x in pids], dtype=float)
            pid = pids[int(rng.choice(len(pids), p=w / w.sum()))]
            qty_now[pid] -= 1
            if qty_now[pid] == 0:
                del p[pid]
            else:
                p[pid] = qty_now[pid]
            sold.append(pid)
        return sold

    new_batch(START, OPENING_STOCK_UNITS, is_opening=True)

    sales_hist = []
    next_restock = START + timedelta(days=int(rng.integers(4, 8)))
    all_days = list(daterange(START, END))
    month_last_open = {}
    for d in all_days:
        if not phase_info(d)[3]:
            month_last_open[(d.year, d.month)] = d

    for d in all_days:
        fase, pm, is_ram, closed = phase_info(d)
        dow = d.weekday()

        # ---- restock (pagi hari, hanya saat buka) ----
        if (not closed) and d >= next_restock:
            interval = int(rng.integers(5, 10))
            avg28 = np.mean(sales_hist[-28:]) if sales_hist else BASE_TOTAL
            past = np.mean([cal_mult_det(x) for x in daterange(max(START, d - timedelta(days=28)), d - timedelta(days=1))]) \
                if d > START else 1.0
            fut = np.mean([cal_mult_det(x) for x in daterange(d, d + timedelta(days=interval + 3))])
            ratio = float(np.clip(fut / past, 0.8, 1.6))
            qty = int(round(avg28 * interval * rng.uniform(*RESTOCK_COVER) * ratio))
            new_batch(d, max(qty, 25))
            next_restock = d + timedelta(days=interval)

        # ---- permintaan & penjualan ----
        sold_by_ch = {ch: [] for ch in CHANNELS}
        demand_cat = Counter()
        unmet_cat = Counter()
        if not closed:
            shock = float(np.exp(rng.normal(0, DAY_SHOCK_SIGMA) - DAY_SHOCK_SIGMA ** 2 / 2))
            base = BASE_TOTAL * DOW_MULT[dow] * trend_mult(d) * pm * other_mult(d) * shock
            for cat in CATEGORIES:
                cm = cat_mult(cat, d, is_ram)
                for ch in CHANNELS:
                    mu = base * CATEGORY_SHARE[cat] * CHANNEL_SHARE[ch] * cm * twin_mult(d, ch)
                    n = nb_draw(rng, mu)
                    if n == 0:
                        continue
                    per_size = rng.multinomial(n, size_p)
                    for si, k in enumerate(per_size):
                        k = int(k)
                        if k == 0:
                            continue
                        size = SIZES[si]
                        sold = take(cat, size, k)
                        sold_by_ch[ch].extend(sold)
                        demand_cat[cat] += k
                        miss = k - len(sold)
                        if miss > 0:
                            unmet_cat[cat] += miss

        # ---- bentuk transaksi (keranjang) per kanal -> satu baris mutasi KELUAR per produk ----
        day_baskets = []
        for ch, items in sold_by_ch.items():
            if not items:
                continue
            items = list(items)
            rng.shuffle(items)
            i = 0
            hours, w = HOUR_W[ch]
            w = np.array(w, dtype=float) / sum(w)
            while i < len(items):
                b = int(rng.choice([1, 2, 3, 4], p=BASKET_P))
                chunk = items[i:i + b]
                i += b
                day_baskets.append((int(rng.choice(hours, p=w)), int(rng.integers(0, 60)), ch, Counter(chunk)))
        day_baskets.sort(key=lambda x: (x[0], x[1]))
        for n_i, (hh, mm, ch, cnt) in enumerate(day_baskets, start=1):
            tid = f"TRX-{d:%Y%m%d}-{n_i:03d}"
            for pid, q in cnt.items():
                mutasi.append(dict(product_id=pid, jenis="KELUAR", jumlah=int(q), kanal=ch,
                                   catatan=tid, waktu_transaksi=ts(d, hh, mm)))

        # ---- stock opname akhir bulan (koreksi kecil) -> kanal Penyesuaian ----
        if month_last_open.get((d.year, d.month)) == d:
            n_corr = int(rng.poisson(1.2))
            instock = [p for p, q in qty_now.items() if q > 0]
            for _ in range(n_corr):
                if rng.random() < P_OPNAME_FOUND:                    # barang ditemukan -> MASUK/Penyesuaian
                    pid = int(rng.choice(list(products)))
                    add_stock(pid, 1)
                    mutasi.append(dict(product_id=pid, jenis="MASUK", jumlah=1, kanal="Penyesuaian",
                                       catatan=f"Opname {d:%Y-%m}: barang ditemukan", waktu_transaksi=ts(d, *OPNAME_TIME)))
                    continue
                instock = [p for p, q in qty_now.items() if q > 0]
                if not instock:
                    continue
                pid = int(rng.choice(instock))
                qty_now[pid] -= 1
                pl = pool[(products[pid]["kategori"], products[pid]["ukuran"])]
                if qty_now[pid] == 0:
                    pl.pop(pid, None)
                else:
                    pl[pid] = qty_now[pid]
                mutasi.append(dict(product_id=pid, jenis="KELUAR", jumlah=1, kanal="Penyesuaian",
                                   catatan=f"Opname {d:%Y-%m}: hilang/rusak/salah catat", waktu_transaksi=ts(d, *OPNAME_TIME)))

        # ---- ground truth harian per kategori (HANYA untuk evaluasi) ----
        sold_cat = Counter()
        for ch, items in sold_by_ch.items():
            for pid in items:
                sold_cat[products[pid]["kategori"]] += 1
        for cat in CATEGORIES:
            gt_rows.append(dict(tanggal=d, kategori=cat, permintaan_sebenarnya=demand_cat[cat],
                                unit_terjual=sold_cat[cat], permintaan_tak_terpenuhi=unmet_cat[cat]))
        sales_hist.append(sum(sold_cat.values()))

    # ---- susun tabel sesuai skema ----
    cat_id = {c: i + 1 for i, c in enumerate(CATEGORIES)}
    df_cat = pd.DataFrame({"id": list(cat_id.values()), "nama_kategori": list(cat_id.keys())})

    df_mut = pd.DataFrame(mutasi)
    df_mut = df_mut.sort_values("waktu_transaksi", kind="mergesort").reset_index(drop=True)
    df_mut.insert(0, "id", range(1, len(df_mut) + 1))
    df_mut.insert(2, "user_id", pd.array([pd.NA] * len(df_mut), dtype="Int64"))
    df_mut = df_mut[["id", "product_id", "user_id", "jenis", "jumlah", "kanal", "catatan", "waktu_transaksi"]]

    delta = np.where(df_mut["jenis"] == "MASUK", df_mut["jumlah"], -df_mut["jumlah"])
    final_stock = pd.Series(delta, index=df_mut["product_id"]).groupby(level=0).sum()
    last_mut = df_mut.groupby("product_id")["waktu_transaksi"].max()

    rows = []
    for pid, pr in products.items():
        rows.append(dict(id=pid, category_id=cat_id[pr["kategori"]], nama_produk=pr["nama_produk"],
                         warna=pr["warna"], ukuran=pr["ukuran"], stok_pcs=int(final_stock.get(pid, 0)),
                         created_at=ts(pr["created_date"], *RESTOCK_TIME), updated_at=last_mut.get(pid)))
    df_prod = pd.DataFrame(rows)
    assert (df_prod["stok_pcs"].to_numpy() == np.array([qty_now[i] for i in df_prod["id"]])).all(), \
        "stok_pcs hasil mutasi harus sama dengan stok simulasi"

    df_gt = pd.DataFrame(gt_rows)

    outdir.mkdir(parents=True, exist_ok=True)
    df_cat.to_csv(outdir / "categories.csv", index=False)
    df_prod.to_csv(outdir / "products.csv", index=False)
    df_mut.to_csv(outdir / "stock_mutations.csv", index=False)
    df_gt.to_csv(outdir / "_ground_truth_hanya_untuk_evaluasi.csv", index=False)

    # kalender event (sumber dikutip / diturunkan / asumsi) ------------------------------
    cal = [
        ("2025-03-01", "2025-03-30", "Ramadan 1446 H (perkiraan awal 1 Maret 2025)", "Ramadan",
         "https://www.kompas.tv/nasional/576061/apakah-tanggal-1-maret-2025-libur-begini-menurut-skb-dan-seb-3-menteri-terbaru",
         "dikutip (prediksi pemerintah; akhir = diturunkan dari 1 Syawal)"),
        ("2025-03-31", "2025-04-01", "Libur nasional Idulfitri 1446 H", "Lebaran",
         "https://kabar24.bisnis.com/read/20250109/15/1830186/daftar-libur-lebaran-2025-berdasarkan-skb-3-menteri",
         "dikutip (SKB 3 Menteri)"),
        ("2025-04-02", "2025-04-07", "Cuti bersama Idulfitri 1446 H (2,3,4,7 April)", "Cuti bersama",
         "https://setkab.go.id/pemerintah-tetapkan-hari-libur-nasional-dan-cuti-bersama-tahun-2025/",
         "dikutip (SKB 3 Menteri)"),
        ("2026-02-20", "2026-03-20", "Ramadan 1447 H (diturunkan: 29 hari sebelum 1 Syawal)", "Ramadan",
         "https://news.detik.com/berita/d-8121956/tanggal-cuti-bersama-lebaran-2026-cek-jadwalnya",
         "DITURUNKAN dari tanggal Idulfitri; tanggal awal Ramadan belum diverifikasi ke sumber resmi"),
        ("2026-03-21", "2026-03-22", "Libur nasional Idulfitri 1447 H", "Lebaran",
         "https://news.detik.com/berita/d-8121956/tanggal-cuti-bersama-lebaran-2026-cek-jadwalnya",
         "dikutip (SKB 3 Menteri No. 1497/2025, 2/2025, 5/2025)"),
        ("2026-03-20", "2026-03-24", "Cuti bersama Idulfitri 1447 H (20, 23, 24 Maret)", "Cuti bersama",
         "https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026",
         "dikutip (SKB 3 Menteri)"),
        ("2025-11-11", "2025-11-11", "Tanggal kembar 11.11", "Promo e-commerce",
         "https://www.bigseller.com/blog/articleDetails/4080/jadwal-promo-ecommerce.htm", "dikutip (keberadaan event); EFEK ke toko = ASUMSI"),
        ("2025-12-12", "2025-12-12", "Harbolnas 12.12", "Promo e-commerce",
         "https://www.bigseller.com/blog/articleDetails/4080/jadwal-promo-ecommerce.htm", "dikutip (keberadaan event); EFEK ke toko = ASUMSI"),
        ("2026-11-11", "2026-11-11", "Tanggal kembar 11.11", "Promo e-commerce",
         "https://www.bigseller.com/blog/articleDetails/4080/jadwal-promo-ecommerce.htm", "dikutip (keberadaan event); EFEK ke toko = ASUMSI"),
    ]
    pd.DataFrame(cal, columns=["tanggal_mulai", "tanggal_selesai", "nama_event", "jenis", "sumber", "status_verifikasi"]) \
        .drop_duplicates().to_csv(outdir / "kalender_event.csv", index=False)

    jual = df_mut[(df_mut["jenis"] == "KELUAR") & df_mut["kanal"].isin(CHANNELS)]
    print(f"Selesai. kategori={len(df_cat)}, produk(varian unik)={len(df_prod)}, mutasi={len(df_mut)}, "
          f"hari={len(all_days)}, total unit terjual={int(jual['jumlah'].sum())}, "
          f"penyesuaian={int((df_mut['kanal'] == 'Penyesuaian').sum())}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--outdir", default="../data")
    ap.add_argument("--seed", type=int, default=SEED)
    a = ap.parse_args()
    run(Path(a.outdir), a.seed)
