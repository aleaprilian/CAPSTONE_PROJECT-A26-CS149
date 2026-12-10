import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PackagePlus,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import FilterSelect from '../../components/admin/FilterSelect.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import * as mutationService from '../../services/mutationService.js';
import * as restockService from '../../services/restockService.js';

const PER_HALAMAN = 8;

const GAYA_PRIORITAS = {
  Kritis: 'bg-red-100 text-red-700',
  Tinggi: 'bg-amber-100 text-amber-800',
  Sedang: 'bg-slate-100 text-slate-700',
};

function formatTanggalWaktu(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RekomendasiRestockPage() {
  const { sinkronProduk } = useProducts();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [memperbaruiNarasi, setMemperbaruiNarasi] = useState(false);

  const [filter, setFilter] = useState({ cari: '', kategori: 'semua', prioritas: 'semua' });
  const [halaman, setHalaman] = useState(1);

  // Modal quick restock
  const [targetRestock, setTargetRestock] = useState(null);
  const [jumlahRestock, setJumlahRestock] = useState('1');
  const [menyimpanRestock, setMenyimpanRestock] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat('');
    try {
      const hasil = await restockService.getRestockRecommendations();
      setData(hasil);
    } catch (err) {
      setGalat(err.message);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const perbaruiInsight = async () => {
    if (memperbaruiNarasi) return;
    setMemperbaruiNarasi(true);
    try {
      const narasiBaru = await restockService.refreshRestockNarrative({
        periode_label: data?.periode_label,
        force_refresh: true,
      });
      setData((lama) => (lama ? { ...lama, narrative: narasiBaru } : lama));
      toast.sukses(
        narasiBaru?.rate_limited_cooldown
          ? 'Menggunakan cache mingguan untuk menjaga kuota API AI.'
          : narasiBaru?.sumber === 'FALLBACK_RULE'
            ? 'Insight diperbarui menggunakan template aturan otomatis.'
            : 'Insight narasi AI mingguan berhasil diperbarui.',
      );
    } catch (err) {
      toast.gagal(err.message);
    } finally {
      setMemperbaruiNarasi(false);
    }
  };

  const bukaModalRestock = (item) => {
    setTargetRestock(item);
    setJumlahRestock(String(Math.max(item.saran_tambah_pcs || 1, 1)));
  };

  const simpanQuickRestock = async (e) => {
    e.preventDefault();
    if (!targetRestock) return;
    const qty = Number.parseInt(jumlahRestock, 10);
    if (!Number.isInteger(qty) || qty < 1) {
      toast.gagal('Jumlah restock minimal 1 pcs.');
      return;
    }

    setMenyimpanRestock(true);
    try {
      const res = await mutationService.recordRestock({
        product_id: targetRestock.product_id,
        jumlah: qty,
        kanal: 'Stok baru',
        catatan: 'Restock cepat dari Rekomendasi Restock',
      });
      if (res?.product) sinkronProduk(res.product);
      toast.sukses(
        `Berhasil menambah +${qty} pcs untuk "${targetRestock.nama_produk}". Stok baru: ${res?.product?.stok_pcs ?? '-'} pcs.`,
      );
      setTargetRestock(null);
      await muat();
    } catch (err) {
      toast.gagal(err.message);
    } finally {
      setMenyimpanRestock(false);
    }
  };

  const opsiKategori = useMemo(
    () => [
      { value: 'semua', label: 'Semua' },
      ...KATEGORI_MASTER.map((k) => ({ value: k.nama_kategori, label: k.nama_kategori })),
    ],
    [],
  );

  const daftarItem = useMemo(() => data?.items ?? [], [data]);
  const hasilFilter = useMemo(() => {
    const kata = filter.cari.trim().toLowerCase();
    return daftarItem.filter((item) => {
      if (filter.kategori !== 'semua' && item.nama_kategori !== filter.kategori) return false;
      if (filter.prioritas !== 'semua' && item.prioritas !== filter.prioritas) return false;
      if (kata) {
        const hay = `${item.nama_produk} ${item.nama_kategori} ${item.warna} ${item.ukuran}`.toLowerCase();
        if (!hay.includes(kata)) return false;
      }
      return true;
    });
  }, [daftarItem, filter]);

  const totalHalaman = Math.ceil(hasilFilter.length / PER_HALAMAN);
  const halamanAktif = Math.min(halaman, Math.max(totalHalaman, 1));
  const awal = (halamanAktif - 1) * PER_HALAMAN;
  const tampil = hasilFilter.slice(awal, awal + PER_HALAMAN);

  const ringkasanKategori = data?.ringkasan_kategori ?? [];
  const maksPrediksiKat = Math.max(...ringkasanKategori.map((k) => k.prediksi_7_hari || 0), 1);

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Rekomendasi Restock</h1>
          <p className="mt-1 text-sm text-slate-500">
            Prediksi kebutuhan 7 hari ke depan dan narasi strategi belanja bal mingguan berbasis unit (pcs).
          </p>
        </div>
        {data?.periode_label && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
            <TrendingUp size={14} /> Periode {data.periode_label}
          </span>
        )}
      </div>

      {memuat && (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
            <Spinner /> Menyusun prediksi dan narasi restock mingguan...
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
          {/* 4 KPI Cards */}
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Perlu Restock</dt>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{data.kpis?.perlu_restock_count ?? 0}</span>
                <span className="text-xs text-slate-500">varian produk</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Prioritas Kritis</dt>
              <dd className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-3xl font-extrabold ${
                    (data.kpis?.kritis_count ?? 0) > 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {data.kpis?.kritis_count ?? 0}
                </span>
                <span className="text-xs text-slate-500">stok habis / ≤ 1 pcs</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Saran Tambah</dt>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-blue-600">
                  +{data.kpis?.total_saran_tambah_pcs ?? 0}
                </span>
                <span className="text-xs text-slate-500">pcs minggu ini</span>
              </dd>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fokus Kategori Utama</dt>
              <dd className="mt-2">
                <p className="truncate text-2xl font-extrabold text-slate-900">
                  {data.kpis?.prioritas_utama_kategori || '-'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Akurasi Model: MAE {data.kpis?.mae ?? 1.08} • RMSE {data.kpis?.rmse ?? 1.55}
                </p>
              </dd>
            </div>
          </dl>

          {/* Kartu Narasi AI Mingguan + Ringkasan per Kategori */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Ringkasan Narasi AI Mingguan</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          data.narrative?.sumber === 'FALLBACK_RULE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {data.narrative?.sumber === 'FALLBACK_RULE' ? 'Rule-Based Fallback' : 'AI Narrative Engine'}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {data.narrative?.cache_hit ? 'Cache Mingguan Aktif' : 'Insight Terbaru'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={perbaruiInsight}
                  disabled={memperbaruiNarasi}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:opacity-50"
                >
                  <RefreshCw size={14} className={memperbaruiNarasi ? 'animate-spin' : ''} />
                  {memperbaruiNarasi ? 'Memperbarui...' : 'Perbarui Insight'}
                </button>
              </div>

              <ul className="mt-5 space-y-2.5">
                {(data.narrative?.narasi_poin ?? []).map((poin, idx) => {
                  const teks = typeof poin === 'string' ? poin : poin?.isi || poin?.judul || '';
                  const judul = typeof poin === 'object' && poin?.judul ? poin.judul : null;
                  return (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 shadow-2xs"
                    >
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-blue-600" />
                      <span>
                        {judul && <strong className="mr-1.5 text-slate-900">{judul}:</strong>}
                        {teks}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Disusun murni dari prediksi unit (pcs), tanpa data harga/omzet.</span>
                <span>Diperbarui: {formatTanggalWaktu(data.narrative?.generated_at)}</span>
              </p>
            </section>

            {/* Kebutuhan per 6 Kategori */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Estimasi per 6 Kategori</h2>
              <p className="mt-0.5 text-xs text-slate-500">Perbandingan prediksi 7 hari vs saran tambah stok</p>

              <div className="mt-5 space-y-4">
                {ringkasanKategori.map((kat) => {
                  const persen = Math.min(100, Math.round(((kat.prediksi_7_hari || 0) / maksPrediksiKat) * 100));
                  return (
                    <div key={kat.nama_kategori}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">{kat.nama_kategori}</span>
                        <span className="text-slate-500">
                          Sisa <strong>{kat.stok_tersisa}</strong> • Prediksi <strong>{kat.prediksi_7_hari}</strong> •{' '}
                          <strong className={kat.saran_tambah_pcs > 0 ? 'text-blue-600' : 'text-emerald-700'}>
                            +{kat.saran_tambah_pcs} pcs
                          </strong>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
                            kat.saran_tambah_pcs > 0 ? 'bg-blue-600' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(persen, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Tabel Prioritas Produk */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Daftar Prioritas Restock Produk</h2>
                <p className="text-xs text-slate-500">
                  Klik tombol <strong>+ Restock</strong> untuk langsung menambahkan stok barang masuk.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px]">
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={filter.cari}
                    onChange={(e) => {
                      setFilter((f) => ({ ...f, cari: e.target.value }));
                      setHalaman(1);
                    }}
                    placeholder="Cari produk atau warna..."
                    aria-label="Cari rekomendasi restock"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <FilterSelect
                  label="Kategori"
                  value={filter.kategori}
                  options={opsiKategori}
                  onChange={(v) => {
                    setFilter((f) => ({ ...f, kategori: v }));
                    setHalaman(1);
                  }}
                />
                <FilterSelect
                  label="Prioritas"
                  value={filter.prioritas}
                  options={[
                    { value: 'semua', label: 'Semua' },
                    { value: 'Kritis', label: 'Kritis' },
                    { value: 'Tinggi', label: 'Tinggi' },
                    { value: 'Sedang', label: 'Sedang' },
                  ]}
                  onChange={(v) => {
                    setFilter((f) => ({ ...f, prioritas: v }));
                    setHalaman(1);
                  }}
                />
              </div>
            </div>

            {hasilFilter.length === 0 ? (
              <p className="py-14 text-center text-sm text-slate-500">
                Tidak ada item rekomendasi yang cocok dengan filter.
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="rounded-l-lg px-4 py-3.5">Produk</th>
                        <th className="px-4 py-3.5">Kategori</th>
                        <th className="px-4 py-3.5">Stok Saat Ini</th>
                        <th className="px-4 py-3.5">Prediksi 7 Hari</th>
                        <th className="px-4 py-3.5">Saran Tambah</th>
                        <th className="px-4 py-3.5">Prioritas</th>
                        <th className="rounded-r-lg px-4 py-3.5">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tampil.map((item) => (
                        <tr
                          key={item.product_id}
                          className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60"
                        >
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{item.nama_produk}</p>
                            <p className="text-xs text-slate-500">
                              {item.warna} • Ukuran {item.ukuran}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{item.nama_kategori}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className={`font-bold ${item.stok_pcs === 0 ? 'text-red-600' : 'text-slate-900'}`}>
                                {item.stok_pcs} pcs
                              </span>
                              <StatusBadge stok={item.stok_pcs} />
                            </div>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-700">{item.prediksi_7_hari} pcs</td>
                          <td className="px-4 py-3">
                            {item.saran_tambah_pcs > 0 ? (
                              <span className="font-bold text-blue-600">+{item.saran_tambah_pcs} pcs</span>
                            ) : (
                              <span className="text-xs font-medium text-emerald-700">Stok Aman</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                                GAYA_PRIORITAS[item.prioritas] || GAYA_PRIORITAS.Sedang
                              }`}
                            >
                              {item.prioritas === 'Kritis' && <AlertTriangle size={12} />}
                              {item.prioritas}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => bukaModalRestock(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50"
                            >
                              <PackagePlus size={14} />
                              Restock
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {tampil.map((item) => (
                    <li key={item.product_id} className="space-y-2.5 py-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{item.nama_produk}</p>
                          <p className="text-xs text-slate-500">
                            {item.nama_kategori} • {item.warna} • {item.ukuran}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            GAYA_PRIORITAS[item.prioritas] || GAYA_PRIORITAS.Sedang
                          }`}
                        >
                          {item.prioritas}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600">
                          Stok: <strong>{item.stok_pcs} pcs</strong> • Prediksi:{' '}
                          <strong>{item.prediksi_7_hari} pcs</strong>
                        </span>
                        <span className="font-bold text-blue-600">
                          {item.saran_tambah_pcs > 0 ? `Saran +${item.saran_tambah_pcs} pcs` : 'Aman'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => bukaModalRestock(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        <PackagePlus size={14} /> Tambah Stok Cepat
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Menampilkan {awal + 1} sampai {awal + tampil.length} dari {hasilFilter.length} item
                  </p>
                  <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Modal Tambah Stok Cepat */}
      {targetRestock && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-restock"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="judul-modal-restock" className="text-lg font-bold text-slate-900">
                  Tambah Stok Cepat
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {targetRestock.nama_produk} ({targetRestock.warna}, {targetRestock.ukuran})
                </p>
              </div>
              <button
                type="button"
                onClick={() => !menyimpanRestock && setTargetRestock(null)}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={simpanQuickRestock} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                <div>
                  <span className="text-slate-500">Stok saat ini</span>
                  <p className="mt-0.5 text-base font-bold text-slate-900">{targetRestock.stok_pcs} pcs</p>
                </div>
                <div>
                  <span className="text-slate-500">Saran sistem</span>
                  <p className="mt-0.5 text-base font-bold text-blue-600">
                    +{Math.max(targetRestock.saran_tambah_pcs || 0, 0)} pcs
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="input-quick-restock" className="text-sm font-semibold text-slate-800">
                  Jumlah Stok Masuk (pcs)
                </label>
                <input
                  id="input-quick-restock"
                  type="number"
                  min={1}
                  max={9999}
                  value={jumlahRestock}
                  onChange={(e) => setJumlahRestock(e.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={menyimpanRestock}
                  onClick={() => setTargetRestock(null)}
                  className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={menyimpanRestock}
                  className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {menyimpanRestock ? (
                    <>
                      <Spinner /> Menyimpan...
                    </>
                  ) : (
                    'Simpan Stok Masuk'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
