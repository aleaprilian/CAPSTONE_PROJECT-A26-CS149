import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ChartColumn,
  ChevronRight,
  Layers,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import ProductThumb from '../../components/admin/ProductThumb.jsx';
import TrenPenjualanChart from '../../components/admin/TrenPenjualanChart.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { MUTASI_TERBARU, TREN_MINGGUAN, UNIT_TERJUAL_BULAN_INI } from '../../data/mockBeranda.js';
import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';

const AKSI_CEPAT = [
  { to: '/admin/produk', label: 'Produk', keterangan: 'Kelola data dan stok', ikon: Package },
  { to: '/admin/transaksi', label: 'Transaksi', keterangan: 'Catat penjualan', ikon: ArrowLeftRight },
  { to: '/admin/analitik-penjualan', label: 'Analitik Penjualan', keterangan: 'Lihat tren penjualan', ikon: ChartColumn },
  { to: '/admin/rekomendasi-restock', label: 'Rekomendasi Restock', keterangan: 'Cek saran isi ulang', ikon: RefreshCw },
];

const jumlahStok = (daftar) => daftar.reduce((total, p) => total + p.stok_pcs, 0);
const jumlahStatus = (daftar, status) => daftar.filter((p) => getStatusStok(p.stok_pcs) === status).length;

function KartuRingkasan({ judul, nilai, satuan, keterangan, ikon: Ikon, warnaIkon, bahaya = false, to }) {
  const isi = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">{judul}</p>
          <p className={`mt-1 text-3xl font-extrabold tracking-tight ${bahaya ? 'text-red-700' : 'text-slate-900'}`}>
            {nilai}
            {satuan && <span className="ml-2 text-sm font-medium text-slate-500">{satuan}</span>}
          </p>
        </div>
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${warnaIkon}`}>
          <Ikon size={20} strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-500">{keterangan}</p>
    </>
  );
  const kelas = `block rounded-2xl border bg-white p-5 ${bahaya ? 'border-red-200' : 'border-slate-200'}`;
  if (!to) return <div className={kelas}>{isi}</div>;
  return (
    <Link to={to} className={`${kelas} transition-shadow hover:shadow-md`}>
      {isi}
    </Link>
  );
}

function TautanLanjut({ to, children }) {
  return (
    <Link to={to} className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700">
      {children}
      <ChevronRight size={15} />
    </Link>
  );
}

export default function BerandaPage() {
  const { produk, memuat, galat, muat } = useProducts();

  if (memuat) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
        <Spinner /> Memuat ringkasan toko...
      </p>
    );
  }

  if (galat) {
    return (
      <div role="alert" className="py-24 text-center">
        <p className="text-sm text-red-600">{galat}</p>
        <button
          type="button"
          onClick={muat}
          className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const habis = jumlahStatus(produk, STATUS_STOK.HABIS);
  const menipis = jumlahStatus(produk, STATUS_STOK.MENIPIS);
  const perKategori = KATEGORI_MASTER.map(({ id, nama_kategori }) => {
    const daftar = produk.filter((p) => p.nama_kategori === nama_kategori);
    return {
      id,
      nama: nama_kategori,
      varian: daftar.length,
      stok: jumlahStok(daftar),
      habis: jumlahStatus(daftar, STATUS_STOK.HABIS),
      menipis: jumlahStatus(daftar, STATUS_STOK.MENIPIS),
    };
  });
  const mutasi = MUTASI_TERBARU.map((m) => ({ ...m, produk: produk.find((p) => p.id === m.produkId) })).filter(
    (m) => m.produk,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Beranda</h1>
          <p className="mt-1 text-sm text-slate-500">Ringkasan stok Royal Thrift Store.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/produk/tambah"
            className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus size={16} strokeWidth={2.2} />
            Tambah Produk
          </Link>
          <Link
            to="/admin/transaksi"
            className="flex h-11 items-center gap-2 rounded-xl border border-blue-200 bg-white px-5 text-sm font-semibold text-blue-600 transition-colors hover:bg-blue-50"
          >
            <ShoppingBag size={16} strokeWidth={2} />
            Catat Penjualan
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KartuRingkasan
          judul="Total Produk"
          nilai={produk.length}
          keterangan="Produk terdaftar"
          ikon={Package}
          warnaIkon="bg-blue-100 text-blue-700"
          to="/admin/produk"
        />
        <KartuRingkasan
          judul="Total Stok"
          nilai={jumlahStok(produk)}
          satuan="pcs"
          keterangan="Gabungan semua ukuran"
          ikon={Layers}
          warnaIkon="bg-amber-100 text-amber-700"
        />
        <KartuRingkasan
          judul="Unit Terjual Bulan Ini"
          nilai={UNIT_TERJUAL_BULAN_INI}
          satuan="pcs"
          keterangan="Toko offline + online"
          ikon={TrendingUp}
          warnaIkon="bg-emerald-100 text-emerald-700"
        />
        <KartuRingkasan
          judul="Stok Menipis / Habis"
          nilai={habis + menipis}
          satuan="produk"
          keterangan={`${habis} habis & ${menipis} stok menipis`}
          ikon={TriangleAlert}
          warnaIkon="bg-red-100 text-red-700"
          bahaya
          to="/admin/rekomendasi-restock"
        />
      </div>

      <nav aria-label="Aksi cepat" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {AKSI_CEPAT.map(({ to, label, keterangan, ikon: Ikon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            <Ikon size={18} strokeWidth={1.8} className="shrink-0 text-blue-600" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900">{label}</span>
              <span className="block text-xs text-slate-500">{keterangan}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-slate-400" />
          </Link>
        ))}
      </nav>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Tren Penjualan &amp; Proyeksi Penjualan</h2>
            <div className="mt-2 flex gap-5 text-xs font-semibold text-slate-700">
              <span className="flex items-center gap-2">
                <span className="w-6 border-t-[3px] border-blue-600" aria-hidden="true" />
                Aktual
              </span>
              <span className="flex items-center gap-2">
                <span className="w-6 border-t-[3px] border-dashed border-amber-600" aria-hidden="true" />
                Prediksi AI
              </span>
            </div>
          </div>
          <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-500">
            7–13 Desember 2026
          </span>
        </div>
        <p className="mt-4 text-xs text-slate-500">Jumlah penjualan (pcs) per hari · data contoh</p>
        <TrenPenjualanChart data={TREN_MINGGUAN} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Ringkasan per Kategori</h2>
          <TautanLanjut to="/admin/produk">Lihat Produk</TautanLanjut>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {perKategori.map((k) => (
            <li key={k.id} className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-700">{k.nama}</p>
              <p className="mt-1 text-2xl font-extrabold">
                {k.stok}
                <span className="ml-1 text-xs font-medium text-slate-500">pcs</span>
              </p>
              <p className="text-xs text-slate-500">{k.varian} produk</p>
              <div className="mt-2 flex flex-wrap gap-1 text-xs font-semibold">
                {k.habis > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">{k.habis} habis</span>}
                {k.menipis > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">{k.menipis} menipis</span>
                )}
                {k.habis + k.menipis === 0 && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">Aman</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Mutasi Stok Terbaru</h2>
          <TautanLanjut to="/admin/transaksi">Lihat Transaksi</TautanLanjut>
        </div>
        {mutasi.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">Belum ada mutasi stok.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="rounded-l-lg px-4 py-3.5">Nama Produk</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Ukuran</th>
                  <th className="px-4 py-3.5">Jenis</th>
                  <th className="px-4 py-3.5">Jumlah</th>
                  <th className="px-4 py-3.5">Kanal</th>
                  <th className="rounded-r-lg px-4 py-3.5">Tanggal - Waktu</th>
                </tr>
              </thead>
              <tbody>
                {mutasi.map((m) => (
                  <tr key={m.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3 whitespace-nowrap">
                        <ProductThumb foto={m.produk.foto_url} nama={m.produk.nama_produk} />
                        {m.produk.nama_produk}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{m.produk.nama_kategori}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{m.ukuran}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          m.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {m.jenis}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{m.jumlah}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{m.kanal}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{m.waktu}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}