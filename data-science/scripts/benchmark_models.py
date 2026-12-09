"""
Benchmark peramalan unit terjual 7 hari per KATEGORI x UKURAN (data sintetis v2).

Protokol
  * Hiperparameter dipilih di VALIDASI (MAE terkecil). Data UJI dibuka SEKALI untuk melaporkan hasil.
  * Pembanding (tanpa fitting): rata-rata 56 hari x 7 (baseline terbaik pada analisis Minggu 1), jumlah 7 hari terakhir.
  * Model terlatih (>= 2): (A) Poisson GLM berregularisasi, (B) Gradient Boosting berloss Poisson.
  * Ablasi: tiap model tanpa fitur stok (stok bisa menyensor penjualan; apakah fitur stok membantu?).
  * Metrik: MAE dan RMSE (satuan unit/minggu/sel), juga setelah dibulatkan ke INT (seperti kolom prediksi_7_hari),
    dan MAE total toko per minggu (jumlah semua sel).

Keluaran (../analysis/output/): benchmark_metrik.csv, benchmark_prediksi_uji.csv, benchmark_tuning.csv,
benchmark_ringkasan.json, prediksi_sel_terbaru.csv  (prediksi 7 hari ke depan dari hari data terakhir, dipakai seed restock).

Pemakaian: python3 -I benchmark_models.py --splitdir ../data/split --outdir ../analysis/output
"""
import argparse
import itertools
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import PoissonRegressor
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_split as bs  # noqa: E402

CAL = ["n_ramadan_awal", "n_pra_lebaran", "n_pasca_lebaran", "n_tutup_lebaran", "n_payday", "n_libur_utama", "n_twin"]
HIST = ["y_lag1", "y_lag2", "y_sum28", "y_mean56x7", "kat_mingguan_28", "toko_mingguan_28"]
STOK = ["stok_origin", "stok_nol", "cover_ratio"]
KAT = bs.CATS
UK = bs.SIZES


def prep_glm(df: pd.DataFrame, use_stok: bool, scaler=None):
    x = pd.DataFrame(index=df.index)
    for c in ["y_lag1", "y_lag2", "y_mean56x7", "kat_mingguan_28", "toko_mingguan_28"]:
        x["log_" + c] = np.log1p(df[c])
    if use_stok:
        x["log_stok"] = np.log1p(df.stok_origin.clip(lower=0))
        x["stok_nol"] = df.stok_nol
    for c in CAL:
        x[c] = df[c]
    x["t_minggu"] = df.t_minggu
    for k in KAT[1:]:
        x["kat_" + k] = (df.kategori == k).astype(int)
    for u in UK[1:]:
        x["uk_" + u] = (df.ukuran == u).astype(int)
    if scaler is None:
        scaler = StandardScaler().fit(x)
    return scaler.transform(x), scaler


def prep_gbm(df: pd.DataFrame, use_stok: bool):
    x = pd.DataFrame(index=df.index)
    for c in HIST + CAL:
        x[c] = df[c]
    if use_stok:
        for c in STOK:
            x[c] = df[c]
    x["kat_kode"] = df.kategori.map({k: i for i, k in enumerate(KAT)})
    x["uk_kode"] = df.ukuran.map({k: i for i, k in enumerate(UK)})
    return x


def metrics(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    return dict(MAE=np.abs(y - p).mean(), RMSE=np.sqrt(((y - p) ** 2).mean()),
                MAE_INT=np.abs(y - np.floor(p + 0.5)).mean(), pct_pred0=100 * (np.floor(p + 0.5) == 0).mean())


def store_mae(df, p):
    t = df.assign(p=p).groupby("origin_date").agg(y=("y", "sum"), p=("p", "sum"))
    return float(np.abs(t.y - t.p).mean())


def fit_predict(name, tr, te_list, params, use_stok):
    """Latih di `tr`, kembalikan prediksi untuk tiap df di te_list."""
    if name == "glm":
        Xtr, sc = prep_glm(tr, use_stok)
        m = PoissonRegressor(alpha=params["alpha"], max_iter=2000).fit(Xtr, tr.y)
        return [m.predict(prep_glm(t, use_stok, sc)[0]) for t in te_list]
    Xtr = prep_gbm(tr, use_stok)
    m = HistGradientBoostingRegressor(loss="poisson", early_stopping=False, random_state=0,
                                      categorical_features=["kat_kode", "uk_kode"], **params).fit(Xtr, tr.y)
    return [m.predict(prep_gbm(t, use_stok)) for t in te_list]


GRIDS = {
    "glm": [dict(alpha=a) for a in [0.001, 0.01, 0.03, 0.1, 0.3, 1.0, 3.0]],
    "gbm": [dict(learning_rate=lr, max_depth=md, min_samples_leaf=ml, max_iter=it, l2_regularization=1.0)
            for lr, md, ml, it in itertools.product([0.03, 0.06, 0.1], [2, 3, 4], [20, 40], [100, 250])],
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--splitdir", default="../data/split")
    ap.add_argument("--outdir", default="../analysis/output")
    ap.add_argument("--datadir", default="../data")
    a = ap.parse_args()
    sd, out = Path(a.splitdir), Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
    rd = lambda n: pd.read_csv(sd / f"{n}.csv", parse_dates=["origin_date", "target_start", "target_end"])
    tr, va, te = rd("train"), rd("val"), rd("test")

    rows, pred_te, tuning, best = [], {}, [], {}
    # ---- pembanding tanpa fitting ----
    comp = {"Baseline: rata-rata 56 hari x 7": "y_mean56x7", "Baseline: jumlah 7 hari terakhir": "y_lag1"}
    for nm, col in comp.items():
        for sp, df in (("val", va), ("test", te)):
            rows.append(dict(model=nm, split=sp, **metrics(df.y, df[col]), MAE_toko_mingguan=store_mae(df, df[col])))
        pred_te[nm] = te[col].values
    # ---- model terlatih + ablasi ----
    for mname, label in (("glm", "Poisson GLM"), ("gbm", "Gradient Boosting (Poisson)")):
        for use_stok in (True, False):
            tag = f"{label}" + ("" if use_stok else " (tanpa fitur stok)")
            scores = []
            for prm in GRIDS[mname]:
                pv, = fit_predict(mname, tr, [va], prm, use_stok)
                m = metrics(va.y, pv)
                scores.append((m["MAE"], m["RMSE"], prm))
                tuning.append(dict(model=tag, params=json.dumps(prm), val_MAE=m["MAE"], val_RMSE=m["RMSE"]))
            scores.sort(key=lambda s: (s[0], s[1]))
            prm = scores[0][2]; best[tag] = prm
            pv, pt = fit_predict(mname, tr, [va, te], prm, use_stok)
            for sp, df, p in (("val", va, pv), ("test", te, pt)):
                rows.append(dict(model=tag, split=sp, **metrics(df.y, p), MAE_toko_mingguan=store_mae(df, p)))
            pred_te[tag] = pt
    res = pd.DataFrame(rows)
    res.to_csv(out / "benchmark_metrik.csv", index=False)
    pd.DataFrame(tuning).to_csv(out / "benchmark_tuning.csv", index=False)
    pt = te[["origin_date", "kategori", "ukuran", "y"]].copy()
    for k, v in pred_te.items():
        pt[k] = v
    pt.to_csv(out / "benchmark_prediksi_uji.csv", index=False)

    # ---- pilih model akhir HANYA dari validasi (di antara yang tidak memakai ablasi) ----
    cand = res[(res.split == "val") & (~res.model.str.contains("tanpa"))].sort_values(["MAE", "RMSE"])
    chosen = cand.iloc[0].model
    tv = res[(res.split == "test") & (res.model == chosen)].iloc[0]
    base_te = res[(res.split == "test") & (res.model == "Baseline: rata-rata 56 hari x 7")].iloc[0]

    # ---- ramalan terbaru: latih ulang di SEMUA data berlabel (train+val+test), prediksi dari hari data terakhir ----
    d, stock = bs.load(Path(a.datadir))
    last = d.index.max()
    feat = bs.make_features(d, stock, last)
    allv = pd.concat([tr, va, te], ignore_index=True)
    if chosen.startswith("Baseline"):
        col = comp[chosen]; pnew = feat[col].values
    else:
        mname = "glm" if chosen.startswith("Poisson") else "gbm"
        pnew, = fit_predict(mname, allv, [feat], best[chosen], True)
    latest = feat[["kategori", "ukuran"]].copy()
    latest["prediksi_float"] = np.round(pnew, 4)
    latest["model"] = chosen
    latest["data_terakhir"] = str(last.date())
    latest.to_csv(out / "prediksi_sel_terbaru.csv", index=False)

    summary = dict(
        model_terpilih_dari_validasi=chosen,
        hiperparameter=best.get(chosen),
        uji=dict(MAE=round(float(tv.MAE), 3), RMSE=round(float(tv.RMSE), 3), MAE_INT=round(float(tv.MAE_INT), 3), MAE_toko_mingguan=round(float(tv.MAE_toko_mingguan), 2)),
        baseline_uji=dict(MAE=round(float(base_te.MAE), 3), RMSE=round(float(base_te.RMSE), 3), MAE_toko_mingguan=round(float(base_te.MAE_toko_mingguan), 2)),
        n=dict(train=len(tr), val=len(va), test=len(te)), data_terakhir=str(last.date()))
    (out / "benchmark_ringkasan.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    pd.set_option("display.width", 200)
    print(res.pivot_table(index="model", columns="split", values=["MAE", "RMSE"]).round(3).to_string())
    print("\nmodel terpilih (validasi):", chosen, best.get(chosen))
    print(json.dumps(summary["uji"]), "| baseline uji:", json.dumps(summary["baseline_uji"]))


if __name__ == "__main__":
    main()
