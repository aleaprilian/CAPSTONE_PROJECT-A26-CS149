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
import * as analyticsService from '../../services/analyticsService.js';
import * as mutationService from '../../services/mutationService.js';
import * as restockService from '../../services/restockService.js';
import { STATUS_STOK, getBatasMenipis, getStatusStok } from '../../utils/stock.js';

function formatWaktuRingkas(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function BerandaPage() {
  const { profil } = usePengaturan();
  const { produk } = useProducts();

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
            Beranda
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan operasional stok Royal Thrift Store — selamat bertugas, {profil?.namaLengkap || 'Admin'}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/transaksi"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ShoppingBag size={16} />
            Catat Penjualan
          </Link>
          <Link
            to="/admin/produk/tambah"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus size={16} strokeWidth={2.2} />
            Tambah Produk
          </Link>
        </div>
      </div>

      {memuat && (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
            <Spinner /> Memuat ringkasan dashboard...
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
            Coba lagi
          </button>
        </div>
      )}

      {!memuat && !galat && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Stok Aktif</dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Package size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {produk.length > 0 ? totalStokLive : (analitik?.kpis?.total_stok_pcs ?? 0)}
                </span>
                <span className="text-xs text-slate-500">pcs ({produk.length || analitik?.kpis?.total_produk || 0} varian)</span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Terjual 7 Hari</dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <TrendingUp size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {analitik?.kpis?.unit_terjual_7_hari ?? 0}
                </span>
                <span className="text-xs text-slate-500">
                  pcs (30 hari: {analitik?.kpis?.unit_terjual_30_hari ?? 0} pcs)
                </span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Perlu Restock</dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <AlertTriangle size={18} />
                </span>
              </div>
              <dd className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-amber-600">
                  {produk.length > 0 ? perhatianLiveCount : (analitik?.kpis?.perlu_perhatian_count ?? 0)}
                </span>
                <span className="text-xs text-slate-500">produk ≤ {getBatasMenipis()} pcs</span>
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kategori Terlaris</dt>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Award size={18} />
                </span>
              </div>
              <dd className="mt-3">
                <p className="truncate text-2xl font-extrabold text-slate-900">
                  {analitik?.kpis?.kategori_terlaris || '-'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Saran restock minggu ini: +{restock?.kpis?.total_saran_tambah_pcs ?? 0} pcs
                </p>
              </dd>
            </div>
          </dl>

          {/* Grid Utama: Grafik Tren + Cuplikan AI Restock */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Tren Penjualan 7 Hari Terakhir</h2>
                  <p className="text-xs text-slate-500">Volume unit pakaian keluar dan masuk per hari</p>
                </div>
                <Link
                  to="/admin/analitik-penjualan"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Analitik lengkap <ArrowRight size={14} />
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
                      <h2 className="text-base font-bold text-slate-900">Insight Restock AI</h2>
                      <p className="text-[11px] text-slate-500">Periode {restock?.periode_label || 'Minggu ini'}</p>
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
                Lihat Semua Rekomendasi Restock <ArrowRight size={14} />
              </Link>
            </section>
          </div>

          {/* Grid Bawah: Peringatan Stok + Aktivitas Transaksi Terbaru */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Peringatan Stok Menipis / Habis */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Peringatan Stok Habis & Menipis</h2>
                  <p className="text-xs text-slate-500">Ambang menipis saat ini: ≤ {getBatasMenipis()} pcs</p>
                </div>
                <Link
                  to="/admin/produk?status=menipis"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Lihat di Produk <ArrowRight size={14} />
                </Link>
              </div>

              {produkPerhatian.length === 0 ? (
                <p className="rounded-xl bg-emerald-50 px-4 py-6 text-center text-sm font-medium text-emerald-800">
                  Semua produk berada di atas batas stok menipis.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {produkPerhatian.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{p.nama_produk}</p>
                        <p className="text-xs text-slate-500">
                          {p.nama_kategori} • {p.warna} • {p.ukuran}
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
                  <h2 className="text-lg font-bold text-slate-900">Aktivitas Transaksi Terbaru</h2>
                  <p className="text-xs text-slate-500">5 pergerakan stok keluar & masuk terakhir</p>
                </div>
                <Link
                  to="/admin/transaksi"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Semua transaksi <ArrowRight size={14} />
                </Link>
              </div>

              {mutasiTerbaru.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Belum ada aktivitas transaksi tercatat.</p>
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
                              {m.nama_produk || `Produk #${m.product_id}`}
                            </p>
                            <p className="text-xs text-slate-500">
                              {m.kanal} • {formatWaktuRingkas(m.waktu_transaksi)}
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
