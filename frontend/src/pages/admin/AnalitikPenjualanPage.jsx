import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, Filter, Layers, Package, RefreshCw, RotateCcw, TrendingUp } from 'lucide-react';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import TrenPenjualanChart from '../../components/admin/TrenPenjualanChart.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import { useKanalAktif } from '../../context/PengaturanContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import * as analyticsService from '../../services/analyticsService.js';

const WARNA_KANAL = ['bg-blue-600', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500'];

export default function AnalitikPenjualanPage() {
  const { t, isEn, labelKategori, labelKanal, labelUkuran, labelWarna } = useBahasa();
  const kanalAktif = useKanalAktif();
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [filterKanal, setFilterKanal] = useState('Semua');
  const [filterUkuran, setFilterUkuran] = useState('Semua');

  const opsiKanal = useMemo(
    () => [
      ...new Set([
        ...(Array.isArray(kanalAktif) ? kanalAktif : []),
        ...(data?.distribusi_kanal ?? []).map((d) => d.kanal).filter(Boolean),
      ]),
    ],
    [kanalAktif, data?.distribusi_kanal],
  );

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
          <h1 className="text-3xl font-extrabold tracking-tight">{t('Analitik Penjualan', 'Sales Analytics')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t(
              'Performa perputaran unit pakaian berdasarkan 6 kategori, ukuran, dan kanal penjualan (murni kuantitas pcs).',
              'Unit turnover performance across 6 categories, sizes, and sales channels (pure unit quantity in pcs).',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={muat}
          disabled={memuat}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={memuat ? 'animate-spin' : ''} />
          {t('Muat Ulang', 'Refresh')}
        </button>
      </div>

      {/* Bar Filter Interaktif Analitik */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter size={14} className="text-blue-600" />
          {t('Filter Data', 'Filter Data')}
        </div>

        <select
          aria-label={t('Filter kategori analitik', 'Filter analytics category')}
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">{t('Kategori: Semua (6 Kategori)', 'Category: All (6 Categories)')}</option>
          {KATEGORI_MASTER.map((k) => (
            <option key={k.id} value={k.nama_kategori}>
              {t('Kategori:', 'Category:')} {labelKategori(k.nama_kategori)}
            </option>
          ))}
        </select>

        <select
          aria-label={t('Filter kanal penjualan analitik', 'Filter analytics sales channel')}
          value={filterKanal}
          onChange={(e) => setFilterKanal(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">{t('Kanal: Semua Kanal', 'Channel: All Channels')}</option>
          {opsiKanal.map((kanal) => (
            <option key={kanal} value={kanal}>
              {t('Kanal:', 'Channel:')} {labelKanal(kanal)}
            </option>
          ))}
        </select>

        <select
          aria-label={t('Filter ukuran pakaian analitik', 'Filter analytics size')}
          value={filterUkuran}
          onChange={(e) => setFilterUkuran(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="Semua">{t('Ukuran: Semua Ukuran', 'Size: All Sizes')}</option>
          {UKURAN_OPSI.map((uk) => (
            <option key={uk} value={uk}>
              {t('Ukuran:', 'Size:')} {labelUkuran(uk)}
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
            {t('Reset Filter', 'Reset Filters')}
          </button>
        )}
      </div>

      {memuat && (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
            <Spinner /> {t('Menghitung ringkasan analitik penjualan...', 'Calculating sales analytics summary...')}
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
            {t('Coba lagi', 'Try again')}
          </button>
        </div>
      )}

      {!memuat && !galat && data && (
        <div className="space-y-6">
          {/* 4 KPI Utama */}
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('Terjual 7 Hari', 'Sold (7 Days)')}</dt>
                <TrendingUp size={18} className="text-blue-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.unit_terjual_7_hari ?? 0}</span>
                <span className="text-xs text-slate-500">pcs</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('Terjual 30 Hari', 'Sold (30 Days)')}</dt>
                <BarChart3 size={18} className="text-emerald-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.unit_terjual_30_hari ?? 0}</span>
                <span className="text-xs text-slate-500">pcs</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('Total Stok Aktif', 'Active Total Stock')}</dt>
                <Package size={18} className="text-slate-600" />
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.total_stok_pcs ?? 0}</span>
                <span className="text-xs text-slate-500">
                  {t(`pcs (${data.kpis?.total_produk ?? 0} produk)`, `pcs (${data.kpis?.total_produk ?? 0} products)`)}
                </span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('Kategori Terlaris', 'Top Category')}</dt>
                <Award size={18} className="text-amber-500" />
              </div>
              <dd className="mt-2">
                <p className="truncate text-2xl font-extrabold text-blue-600">
                  {data.kpis?.kategori_terlaris ? labelKategori(data.kpis.kategori_terlaris) : '-'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{t('Berdasarkan volume unit terjual', 'Based on unit sales volume')}</p>
              </dd>
            </div>
          </dl>

          {/* Tren 7 Hari + Kanal Penjualan */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">{t('Tren Pergerakan Stok 7 Hari Terakhir', 'Last 7 Days Stock Movement Trend')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t('Perbandingan jumlah unit terjual dan restock masuk setiap hari', 'Daily comparison of units sold vs incoming restock')}
              </p>
              <div className="mt-5">
                <TrenPenjualanChart data={data.tren_harian} tampilkanMasuk />
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">{t('Distribusi Kanal Penjualan', 'Sales Channel Distribution')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('Proporsi unit terjual di tiap kanal aktif toko', 'Proportion of units sold per active store channel')}</p>

              <div className="mt-5 space-y-4">
                {(data.distribusi_kanal ?? []).map((item, idx) => (
                  <div key={item.kanal}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{labelKanal(item.kanal)}</span>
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
                <p className="font-semibold text-slate-800">{t('Kepatuhan Privasi Data UMKM', 'MSME Data Privacy Compliance')}</p>
                <p className="mt-1 leading-relaxed text-slate-500">
                  {isEn ? (
                    <>
                      All analytics metrics use physical unit quantities (<strong>pcs</strong>) without storing or calculating cost, selling price, revenue, or profit margins.
                    </>
                  ) : (
                    <>
                      Seluruh metrik analitik menggunakan satuan kuantitas fisik (<strong>pcs</strong>) tanpa menyimpan atau menghitung harga modal, harga jual, omzet, maupun margin laba.
                    </>
                  )}
                </p>
              </div>
            </section>
          </div>

          {/* 6 Kategori + Distribusi Ukuran */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{t('Performa 6 Kategori Resmi', '6 Official Categories Performance')}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{t('Urutan kategori berdasarkan unit terjual', 'Categories ranked by units sold')}</p>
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
                          {idx + 1}. {labelKategori(kat.nama_kategori)}
                        </span>
                        <span className="text-slate-500">
                          {t('Terjual', 'Sold')} <strong className="text-blue-600">{kat.unit_terjual} pcs</strong> • {t('Sisa', 'Left')}{' '}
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
              <h2 className="text-lg font-bold text-slate-900">{t('Sebaran Ukuran (Size Demand)', 'Size Demand Distribution')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t('Bantu menentukan proporsi ukuran saat belanja bal pakaian thrift', 'Helps plan size mix when purchasing thrift bales')}
              </p>

              <div className="mt-5 space-y-4">
                {distribusiUkuran.map((uk) => {
                  const pJual = Math.round(((uk.unit_terjual || 0) / maksUkuran) * 100);
                  const pStok = Math.round(((uk.stok_pcs || 0) / maksUkuran) * 100);
                  return (
                    <div key={uk.ukuran} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">
                          {t('Ukuran', 'Size')} {labelUkuran(uk.ukuran)}
                        </span>
                        <span className="text-slate-600">
                          {t('Terjual', 'Sold')} <strong className="text-blue-600">{uk.unit_terjual} pcs</strong> • {t('Stok', 'Stock')}{' '}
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
            <h2 className="text-lg font-bold text-slate-900">{t('Top 10 Produk Terlaris', 'Top 10 Best-Selling Products')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('Daftar produk dengan volume penjualan unit tertinggi', 'Products with the highest unit sales volume')}</p>

            {(data.ranking_produk ?? []).length === 0 ? (
              <p className="mt-4 py-8 text-center text-sm text-slate-500">
                {t('Tidak ada produk yang cocok dengan kombinasi filter analitik saat ini.', 'No products match the current analytics filter combination.')}
              </p>
            ) : (
              <>
                {/* Tabel untuk layar md ke atas */}
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[660px] text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="rounded-l-lg px-4 py-3">#</th>
                        <th className="px-4 py-3">{t('Nama Produk', 'Product Name')}</th>
                        <th className="px-4 py-3">{t('Kategori', 'Category')}</th>
                        <th className="px-4 py-3">{t('Warna & Ukuran', 'Color & Size')}</th>
                        <th className="px-4 py-3">{t('Terjual', 'Sold')}</th>
                        <th className="px-4 py-3">{t('Sisa Stok', 'Stock Left')}</th>
                        <th className="rounded-r-lg px-4 py-3">{t('Status', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.ranking_produk ?? []).map((p, idx) => (
                        <tr key={p.product_id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                          <td className="px-4 py-3 text-xs font-bold text-slate-400">{idx + 1}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{p.nama_produk}</td>
                          <td className="px-4 py-3 text-slate-700">{labelKategori(p.nama_kategori)}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {labelWarna(p.warna)} • {labelUkuran(p.ukuran)}
                          </td>
                          <td className="px-4 py-3 font-bold text-blue-600">{p.unit_terjual} pcs</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{p.stok_pcs} pcs</td>
                          <td className="px-4 py-3">
                            <StatusBadge stok={p.stok_pcs} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Kartu vertikal untuk ponsel */}
                <ul className="mt-3 divide-y divide-slate-100 md:hidden">
                  {(data.ranking_produk ?? []).map((p, idx) => (
                    <li key={p.product_id} className="flex flex-col gap-2.5 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">{p.nama_produk}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {labelKategori(p.nama_kategori)} · {labelWarna(p.warna)} · {labelUkuran(p.ukuran)}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <StatusBadge stok={p.stok_pcs} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pl-8 text-xs">
                        <span className="text-slate-500">
                          {t('Terjual:', 'Sold:')} <strong className="font-bold tabular-nums text-blue-600">{p.unit_terjual} pcs</strong>
                        </span>
                        <span className="text-slate-500">
                          {t('Sisa Stok:', 'Stock Left:')} <strong className="font-semibold tabular-nums text-slate-900">{p.stok_pcs} pcs</strong>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
