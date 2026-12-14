import { useCallback, useEffect, useState } from 'react';
import { Award, BarChart3, Filter, Layers, Package, RefreshCw, RotateCcw, TrendingUp } from 'lucide-react';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import TrenPenjualanChart from '../../components/admin/TrenPenjualanChart.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import * as analyticsService from '../../services/analyticsService.js';

const WARNA_KANAL = ['bg-blue-600', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500'];
const KANAL_OPSI = ['Toko Offline', 'WhatsApp', 'Instagram'];

export default function AnalitikPenjualanPage() {
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [filterKanal, setFilterKanal] = useState('Semua');
  const [filterUkuran, setFilterUkuran] = useState('Semua');

  const adaFilterAktif =
    filterKategori !== 'Semua' || filterKanal !== 'Semua' || filterUkuran !== 'Semua';

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat('');
    try {
      const hasil = await analyticsService.getAnalyticsSummary({
        kategori: filterKategori,
        kanal: filterKanal,
        ukuran: filterUkuran,
      });
      setData(hasil);
    } catch (err) {
      setGalat(err.message);
    } finally {
      setMemuat(false);
    }
  }, [filterKategori, filterKanal, filterUkuran]);

  const resetFilter = () => {
    setFilterKategori('Semua');
    setFilterKanal('Semua');
    setFilterUkuran('Semua');
  };

  useEffect(() => {
    muat();
  }, [muat]);

  const rankingKategori = data?.ranking_kategori ?? [];
  const maksKategori = Math.max(...rankingKategori.map((k) => k.unit_terjual || 0), 1);

  const distribusiUkuran = data?.distribusi_ukuran ?? [];
  const maksUkuran = Math.max(...distribusiUkuran.map((u) => Math.max(u.unit_terjual || 0, u.stok_pcs || 0)), 1);

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Analitik Penjualan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Performa perputaran unit pakaian berdasarkan 6 kategori, ukuran, dan kanal penjualan (murni kuantitas pcs).
          </p>
        </div>
        <button
          type="button"
          onClick={muat}
          disabled={memuat}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={memuat ? 'animate-spin' : ''} />
          Muat Ulang
        </button>
      </div>

      {/* Bar Filter Interaktif Analitik */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter size={14} className="text-blue-600" />
          Filter Data
        </div>

        <select
          aria-label="Filter kategori analitik"
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">Kategori: Semua (6 Kategori)</option>
          {KATEGORI_MASTER.map((k) => (
            <option key={k.id} value={k.nama_kategori}>
              Kategori: {k.nama_kategori}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter kanal penjualan analitik"
          value={filterKanal}
          onChange={(e) => setFilterKanal(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">Kanal: Semua Kanal</option>
          {KANAL_OPSI.map((kanal) => (
            <option key={kanal} value={kanal}>
              Kanal: {kanal}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter ukuran pakaian analitik"
          value={filterUkuran}
          onChange={(e) => setFilterUkuran(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">Ukuran: Semua Ukuran</option>
          {UKURAN_OPSI.map((uk) => (
            <option key={uk} value={uk}>
              Ukuran: {uk}
            </option>
          ))}
        </select>

        {adaFilterAktif && (
          <button
            type="button"
            onClick={resetFilter}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <RotateCcw size={13} />
            Reset Filter
          </button>
        )}
      </div>

      {memuat && (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
            <Spinner /> Menghitung ringkasan analitik penjualan...
          </p>
        </div>
      )}

      {!memuat && galat && (
        <div role="alert" className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
          <p className="text-sm text-red-600">{galat}</p>
          <button
            type="button"
            onClick={muat}
            className="mt-4 h-10 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Coba lagi
          </button>
        </div>
      )}

      {!memuat && !galat && data && (
        <div className="space-y-6">
          {/* 4 KPI Utama */}
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Terjual 7 Hari</dt>
                <TrendingUp size={18} className="text-blue-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.unit_terjual_7_hari ?? 0}</span>
                <span className="text-xs text-slate-500">pcs</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Terjual 30 Hari</dt>
                <BarChart3 size={18} className="text-emerald-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.unit_terjual_30_hari ?? 0}</span>
                <span className="text-xs text-slate-500">pcs</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Stok Aktif</dt>
                <Package size={18} className="text-slate-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.total_stok_pcs ?? 0}</span>
                <span className="text-xs text-slate-500">pcs ({data.kpis?.total_produk ?? 0} produk)</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kategori Terlaris</dt>
                <Award size={18} className="text-amber-500" />
              </div>
              <dd className="mt-2">
                <p className="truncate text-2xl font-extrabold text-blue-600">
                  {data.kpis?.kategori_terlaris || '-'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">Berdasarkan volume unit terjual</p>
              </dd>
            </div>
          </dl>

          {/* Tren 7 Hari + Kanal Penjualan */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Tren Pergerakan Stok 7 Hari Terakhir</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan jumlah unit terjual dan restock masuk setiap hari
              </p>
              <div className="mt-5">
                <TrenPenjualanChart data={data.tren_harian} tampilkanMasuk />
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Distribusi Kanal Penjualan</h2>
              <p className="mt-0.5 text-xs text-slate-500">Proporsi unit terjual di tiap kanal aktif toko</p>

              <div className="mt-5 space-y-4">
                {(data.distribusi_kanal ?? []).map((item, idx) => (
                  <div key={item.kanal}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{item.kanal}</span>
                      <span className="text-xs text-slate-500">
                        <strong className="text-slate-900">{item.unit_terjual} pcs</strong> ({item.persentase}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${WARNA_KANAL[idx % WARNA_KANAL.length]}`}
                        style={{ width: `${Math.max(item.persentase, item.unit_terjual > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Kepatuhan Privasi Data UMKM</p>
                <p className="mt-1 leading-relaxed text-slate-500">
                  Seluruh metrik analitik menggunakan satuan kuantitas fisik (<strong>pcs</strong>) tanpa menyimpan atau
                  menghitung harga modal, harga jual, omzet, maupun margin laba.
                </p>
              </div>
            </section>
          </div>

          {/* 6 Kategori + Distribusi Ukuran */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Performa 6 Kategori Resmi</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Urutan kategori berdasarkan unit terjual</p>
                </div>
                <Layers size={18} className="text-slate-400" />
              </div>

              <div className="mt-5 space-y-4">
                {rankingKategori.map((kat, idx) => {
                  const persen = Math.round(((kat.unit_terjual || 0) / maksKategori) * 100);
                  return (
                    <div key={kat.id ?? kat.nama_kategori}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          {idx + 1}. {kat.nama_kategori}
                        </span>
                        <span className="text-slate-500">
                          Terjual <strong className="text-blue-600">{kat.unit_terjual} pcs</strong> • Sisa{' '}
                          <strong className="text-slate-800">{kat.total_stok_pcs} pcs</strong>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${kat.unit_terjual > 0 ? Math.max(persen, 8) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Sebaran Ukuran (Size Demand)</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Bantu menentukan proporsi ukuran saat belanja bal pakaian thrift
              </p>

              <div className="mt-5 space-y-4">
                {distribusiUkuran.map((uk) => {
                  const pJual = Math.round(((uk.unit_terjual || 0) / maksUkuran) * 100);
                  const pStok = Math.round(((uk.stok_pcs || 0) / maksUkuran) * 100);
                  return (
                    <div key={uk.ukuran} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">Ukuran {uk.ukuran}</span>
                        <span className="text-slate-600">
                          Terjual <strong className="text-blue-600">{uk.unit_terjual} pcs</strong> • Stok{' '}
                          <strong className="text-slate-900">{uk.stok_pcs} pcs</strong>
                        </span>
                      </div>
                      <div className="mt-2 space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${uk.unit_terjual > 0 ? Math.max(pJual, 5) : 0}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className="h-full rounded-full bg-slate-400"
                            style={{ width: `${uk.stok_pcs > 0 ? Math.max(pStok, 5) : 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Tabel Produk Terlaris */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="text-lg font-bold text-slate-900">Top 10 Produk Terlaris</h2>
            <p className="mt-0.5 text-xs text-slate-500">Daftar produk dengan volume penjualan unit tertinggi</p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[660px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="rounded-l-lg px-4 py-3">#</th>
                    <th className="px-4 py-3">Nama Produk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Warna & Ukuran</th>
                    <th className="px-4 py-3">Terjual</th>
                    <th className="px-4 py-3">Sisa Stok</th>
                    <th className="rounded-r-lg px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.ranking_produk ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                        Tidak ada produk yang cocok dengan kombinasi filter analitik saat ini.
                      </td>
                    </tr>
                  ) : (
                    (data.ranking_produk ?? []).map((p, idx) => (
                      <tr key={p.product_id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-xs font-bold text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{p.nama_produk}</td>
                        <td className="px-4 py-3 text-slate-700">{p.nama_kategori}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {p.warna} • {p.ukuran}
                        </td>
                        <td className="px-4 py-3 font-bold text-blue-600">{p.unit_terjual} pcs</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{p.stok_pcs} pcs</td>
                        <td className="px-4 py-3">
                          <StatusBadge stok={p.stok_pcs} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
