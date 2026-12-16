import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import TrenPenjualanChart from '../../components/admin/TrenPenjualanChart.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import * as analyticsService from '../../services/analyticsService.js';
import * as mutationService from '../../services/mutationService.js';
import * as restockService from '../../services/restockService.js';
import { STATUS_STOK, getBatasMenipis, getStatusStok } from '../../utils/stock.js';

function formatWaktuRingkas(iso, locale = 'id-ID') {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function BerandaPage() {
  const { profil } = usePengaturan();
  const { produk } = useProducts();
  const { t, locale, labelKategori, labelKanal, labelUkuran, labelWarna } = useBahasa();

  const [analitik, setAnalitik] = useState(null);
  const [restock, setRestock] = useState(null);
  const [mutasiTerbaru, setMutasiTerbaru] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');

  const muatSemua = useCallback(async () => {
    setMemuat(true);
    setGalat('');
    try {
      const [resAnalitik, resRestock, resMutasi] = await Promise.all([
        analyticsService.getAnalyticsSummary(),
        restockService.getRestockRecommendations(),
        mutationService.getMutations({ limit: 5 }),
      ]);
      setAnalitik(resAnalitik);
      setRestock(resRestock);
      setMutasiTerbaru(Array.isArray(resMutasi) ? resMutasi.slice(0, 5) : []);
    } catch (err) {
      setGalat(err.message);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muatSemua();
  }, [muatSemua]);

  // Daftar produk butuh perhatian langsung dari ProductContext agar selalu real-time
  const produkPerhatian = useMemo(
    () =>
      produk
        .filter((p) => getStatusStok(p.stok_pcs) !== STATUS_STOK.TERSEDIA)
        .sort((a, b) => a.stok_pcs - b.stok_pcs || a.nama_produk.localeCompare(b.nama_produk, 'id'))
        .slice(0, 5),
    [produk],
  );

  const totalStokLive = useMemo(() => produk.reduce((acc, p) => acc + p.stok_pcs, 0), [produk]);
  const perhatianLiveCount = useMemo(
    () => produk.filter((p) => getStatusStok(p.stok_pcs) !== STATUS_STOK.TERSEDIA).length,
    [produk],
  );

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      {/* Header sambutan & aksi cepat */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t('Beranda', 'Dashboard')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t(
              `Ringkasan operasional stok Royal Thrift Store — selamat bertugas, ${profil?.namaLengkap || 'Admin'}.`,
              `Royal Thrift Store inventory overview — welcome back, ${profil?.namaLengkap || 'Admin'}.`,
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/transaksi"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ShoppingBag size={16} />
            {t('Catat Penjualan', 'Record Sale')}
          </Link>
          <Link
            to="/admin/produk/tambah"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus size={16} strokeWidth={2.2} />
            {t('Tambah Produk', 'Add Product')}
          </Link>
        </div>
      </div>

      {memuat && (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
            <Spinner /> {t('Memuat ringkasan dashboard...', 'Loading dashboard overview...')}
          </p>
        </div>
      )}

      {!memuat && galat && (
        <div role="alert" className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
          <p className="text-sm text-red-600">{galat}</p>
          <button
            type="button"
            onClick={muatSemua}
            className="mt-4 h-10 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('Coba lagi', 'Try again')}
          </button>
        </div>
      )}

      {!memuat && !galat && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('Total Stok Aktif', 'Active Total Stock')}
                </dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Package size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {produk.length > 0 ? totalStokLive : (analitik?.kpis?.total_stok_pcs ?? 0)}
                </span>
                <span className="text-xs text-slate-500">
                  {t(
                    `pcs (${produk.length || analitik?.kpis?.total_produk || 0} varian)`,
                    `pcs (${produk.length || analitik?.kpis?.total_produk || 0} variants)`,
                  )}
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('Terjual 7 Hari', 'Sold (7 Days)')}
                </dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <TrendingUp size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {analitik?.kpis?.unit_terjual_7_hari ?? 0}
                </span>
                <span className="text-xs text-slate-500">
                  {t(
                    `pcs (30 hari: ${analitik?.kpis?.unit_terjual_30_hari ?? 0} pcs)`,
                    `pcs (30 days: ${analitik?.kpis?.unit_terjual_30_hari ?? 0} pcs)`,
                  )}
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('Perlu Restock', 'Needs Restock')}
                </dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <AlertTriangle size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-amber-600">
                  {produk.length > 0 ? perhatianLiveCount : (analitik?.kpis?.perlu_perhatian_count ?? 0)}
                </span>
                <span className="text-xs text-slate-500">
                  {t(`produk ≤ ${getBatasMenipis()} pcs`, `items ≤ ${getBatasMenipis()} pcs`)}
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('Kategori Terlaris', 'Top Category')}
                </dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Award size={18} />
                </span>
              </div>
              <dd className="mt-3">
                <p className="truncate text-2xl font-extrabold text-slate-900">
                  {analitik?.kpis?.kategori_terlaris ? labelKategori(analitik.kpis.kategori_terlaris) : '-'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t(
                    `Saran restock minggu ini: +${restock?.kpis?.total_saran_tambah_pcs ?? 0} pcs`,
                    `Suggested weekly restock: +${restock?.kpis?.total_saran_tambah_pcs ?? 0} pcs`,
                  )}
                </p>
              </dd>
            </div>
          </dl>

          {/* Grid Utama: Grafik Tren + Cuplikan AI Restock */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {t('Tren Penjualan 7 Hari Terakhir', 'Last 7 Days Sales Trend')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t('Volume unit pakaian keluar dan masuk per hari', 'Daily outgoing and incoming unit volume')}
                  </p>
                </div>
                <Link
                  to="/admin/analitik-penjualan"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  {t('Analitik lengkap', 'Full analytics')} <ArrowRight size={14} />
                </Link>
              </div>
              <div className="mt-5">
                <TrenPenjualanChart data={analitik?.tren_harian} tampilkanMasuk />
              </div>
            </section>

            {/* Cuplikan Narasi AI Restock */}
            <section className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-white p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Sparkles size={16} />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">{t('Insight Restock AI', 'AI Restock Insights')}</h2>
                      <p className="text-[11px] text-slate-500">
                        {t(`Periode ${restock?.periode_label || 'Minggu ini'}`, `Period: ${restock?.periode_label || 'This week'}`)}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    +{restock?.kpis?.total_saran_tambah_pcs ?? 0} pcs
                  </span>
                </div>

                <ul className="mt-4 space-y-2.5">
                  {(restock?.narrative?.narasi_poin ?? []).slice(0, 2).map((poin, idx) => {
                    const teks = typeof poin === 'string' ? poin : poin?.isi || poin?.judul || '';
                    const judul = typeof poin === 'object' && poin?.judul ? poin.judul : null;
                    return (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-slate-100 bg-white p-3 text-xs leading-relaxed text-slate-700"
                      >
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-blue-600" />
                        <span>
                          {judul && <strong className="mr-1 text-slate-900">{judul}:</strong>}
                          {teks}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <Link
                to="/admin/rekomendasi-restock"
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                {t('Lihat Semua Rekomendasi Restock', 'View All Restock Recommendations')} <ArrowRight size={14} />
              </Link>
            </section>
          </div>

          {/* Grid Bawah: Peringatan Stok + Aktivitas Transaksi Terbaru */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Peringatan Stok Menipis / Habis */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {t('Peringatan Stok Habis & Menipis', 'Out-of-Stock & Low-Stock Alerts')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t(`Ambang menipis saat ini: ≤ ${getBatasMenipis()} pcs`, `Current low-stock threshold: ≤ ${getBatasMenipis()} pcs`)}
                  </p>
                </div>
                <Link
                  to="/admin/produk?status=menipis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  {t('Lihat di Produk', 'View in Products')} <ArrowRight size={14} />
                </Link>
              </div>

              {produkPerhatian.length === 0 ? (
                <p className="rounded-xl bg-emerald-50 px-4 py-6 text-center text-sm font-medium text-emerald-800">
                  {t('Semua produk berada di atas batas stok menipis.', 'All products are above the low-stock threshold.')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {produkPerhatian.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{p.nama_produk}</p>
                        <p className="text-xs text-slate-500">
                          {labelKategori(p.nama_kategori)} • {labelWarna(p.warna)} • {labelUkuran(p.ukuran)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className={`text-sm font-bold ${p.stok_pcs === 0 ? 'text-red-600' : 'text-slate-900'}`}>
                          {p.stok_pcs} pcs
                        </span>
                        <StatusBadge stok={p.stok_pcs} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Aktivitas Transaksi Terbaru */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {t('Aktivitas Transaksi Terbaru', 'Recent Transaction Activity')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t('5 pergerakan stok keluar & masuk terakhir', 'Last 5 outgoing & incoming stock movements')}
                  </p>
                </div>
                <Link
                  to="/admin/transaksi"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  {t('Semua transaksi', 'All transactions')} <ArrowRight size={14} />
                </Link>
              </div>

              {mutasiTerbaru.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  {t('Belum ada aktivitas transaksi tercatat.', 'No transaction activity recorded yet.')}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {mutasiTerbaru.map((m) => {
                    const keluar = m.jenis === 'KELUAR';
                    return (
                      <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              keluar ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                            }`}
                          >
                            {keluar ? <ArrowUpRight size={15} /> : <ArrowDownLeft size={15} />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {m.nama_produk || t(`Produk #${m.product_id}`, `Product #${m.product_id}`)}
                            </p>
                            <p className="text-xs text-slate-500">
                              {labelKanal(m.kanal)} • {formatWaktuRingkas(m.waktu_transaksi, locale)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold ${keluar ? 'text-red-600' : 'text-emerald-700'}`}
                        >
                          {keluar ? `-${m.jumlah}` : `+${m.jumlah}`} pcs
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
