#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
seed_sensitivity_trend.py
=========================
Seberapa besar estimasi tren (RR sepanjang periode) berubah antar-seed generator, dan apakah CI 95%
dari regresi Negative Binomial + SE robust (HC1) benar-benar memuat nilai tanam 1,20?

Menjawab pertanyaan metodologis pada notebook: "estimasi tren seed 149 = 1,45 (CI tidak memuat 1,20);
apakah itu cacat metode atau satu realisasi acak?"

Pakai:  python3 seed_sensitivity_trend.py --seeds 1 42 --out ../analysis/output/seed_sensitivity_trend.csv
"""
import argparse
import contextlib
import io
import sys
import tempfile
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

warnings.filterwarnings("ignore")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate_dummy_data_v2 as G  # noqa: E402
from calendar_features import calendar_row  # noqa: E402

PLANTED = 1.0 + G.TREND_TOTAL_GROWTH
FORM = "{y} ~ C(dowc) + C(fase_lebaran, Treatment('normal')) + is_payday_window + t"


def fit_trend(daily: pd.DataFrame, y: str):
    d = daily.merge(pd.DataFrame([dict(tanggal=pd.Timestamp(x), **calendar_row(x)) for x in daily.tanggal.dt.date]), on="tanggal")
    d = d[d.toko_buka == 1].copy()
    d["t"] = (d.tanggal - d.tanggal.min()).dt.days / (d.tanggal.max() - d.tanggal.min()).days
    d["dowc"] = d.hari_minggu.astype(str)
    m = smf.negativebinomial(FORM.format(y=y), data=d).fit(disp=0, cov_type="HC1")
    ci = np.exp(m.conf_int().loc["t"])
    return float(np.exp(m.params["t"])), float(ci[0]), float(ci[1])


def main(s0: int, s1: int, out: Path):
    rows = []
    for seed in range(s0, s1 + 1):
        tmp = Path(tempfile.mkdtemp())
        with contextlib.redirect_stdout(io.StringIO()):
            G.run(tmp, seed)
        gt = pd.read_csv(tmp / "_ground_truth_hanya_untuk_evaluasi.csv", parse_dates=["tanggal"])
        daily = gt.groupby("tanggal")[["permintaan_sebenarnya", "unit_terjual"]].sum().reset_index()
        for name, col in (("permintaan", "permintaan_sebenarnya"), ("penjualan", "unit_terjual")):
            rr, lo, hi = fit_trend(daily, col)
            rows.append(dict(seed=seed, target=name, RR_tren=rr, CI_low=lo, CI_high=hi, tanam_dlm_CI=int(lo <= PLANTED <= hi)))
    df = pd.DataFrame(rows)
    out.parent.mkdir(parents=True, exist_ok=True)
    df.round(4).to_csv(out, index=False)
    print(df.groupby("target").agg(n=("seed", "size"), RR_rata2=("RR_tren", "mean"), RR_SD=("RR_tren", "std"),
                                   cakupan_CI=("tanam_dlm_CI", "mean")).round(3).to_string())


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seeds", nargs=2, type=int, default=[1, 42])
    ap.add_argument("--out", default="../analysis/output/seed_sensitivity_trend.csv")
    a = ap.parse_args()
    main(a.seeds[0], a.seeds[1], Path(a.out))
