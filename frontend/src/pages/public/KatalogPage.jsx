import { useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import ProductCard from '../../components/public/ProductCard.jsx';
import KategoriTerlarisCard from '../../components/public/KategoriTerlarisCard.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_FILTER } from '../../constants/produk.js';
import { TERLARIS_KATEGORI } from '../../data/mockProducts.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { getBatasMenipis } from '../../utils/stock.js';

const PER_HALAMAN = 8;
const FILTER_AWAL = { cari: '', kategori: 'semua', ukuran: 'semua' };

function Pilihan({ label, value, onChange, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label className="text-xs font-semibold text-slate-700">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-200"
        >
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
    </div>
  );
}

export default function KatalogPage() {
  const { produk, memuat, galat, muat } = useProducts();
  const [filter, setFilter] = useState(FILTER_AWAL);
  const [halaman, setHalaman] = useState(1);
  const [lihatSemua, setLihatSemua] = useState(false);
  const katalogRef = useRef(null);

  // Hanya produk yang stoknya masih ada yang tampil ke pelanggan (produk Habis disembunyikan).
  const tersedia = useMemo(() => produk.filter((p) => p.stok_pcs > 0), [produk]);

  // Koleksi terlaris disusun per kategori: jumlah varian dan total unit dari produk yang masih tersedia.
  const terlaris = useMemo(
    () =>
      TERLARIS_KATEGORI.map((nama) => {
        const item = tersedia.filter((p) => p.nama_kategori === nama);
        return { kategori: nama, varian: item.length, totalPcs: item.reduce((jml, p) => jml + p.stok_pcs, 0) };
      })
        .filter((k) => k.varian > 0)
        .map((k, i) => ({ ...k, peringkat: i + 1 })),
    [tersedia],
  );

  const hasil = useMemo(() => {
    const kata = filter.cari.trim().toLowerCase();
    return tersedia
      .filter((p) => {
        if (kata && !p.nama_produk.toLowerCase().includes(kata)) return false;
        if (filter.kategori !== 'semua' && p.nama_kategori !== filter.kategori) return false;
        if (filter.ukuran !== 'semua' && p.ukuran !== filter.ukuran && p.ukuran !== 'Semua Ukuran') return false;
        return true;
      })
      .sort((a, b) => b.id - a.id);
  }, [tersedia, filter]);

  const total = hasil.length;
  const totalHalaman = lihatSemua ? 1 : Math.ceil(total / PER_HALAMAN);
  const halamanAktif = Math.min(halaman, Math.max(totalHalaman, 1));
  const awal = lihatSemua ? 0 : (halamanAktif - 1) * PER_HALAMAN;
  const tampil = lihatSemua ? hasil : hasil.slice(awal, awal + PER_HALAMAN);

  const ubah = (kunci) => (nilai) => {
    setFilter((f) => ({ ...f, [kunci]: nilai }));
    setHalaman(1);
  };

  const gantiHalaman = (n) => {
    setHalaman(n);
    katalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Klik kartu kategori terlaris: terapkan filter kategori lalu gulir ke daftar katalog.
  const pilihKategoriTerlaris = (nama) => {
    setFilter({ ...FILTER_AWAL, kategori: nama });
    setHalaman(1);
    setTimeout(() => katalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const adaFilter = filter.cari || filter.kategori !== 'semua' || filter.ukuran !== 'semua';

  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-10 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto max-w-[820px] text-center">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Katalog Stok Real-Time
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[40px]">
            Temukan Koleksi Thrift Pilihan & Cek Ketersediaan Ukuran Secara Real-Time
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-500 md:text-[17px]">
            Telusuri koleksi pakaian thrift terbaru dan pantau ketersediaan ukuran secara akurat.
          </p>
        </div>

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            katalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="mx-auto mt-10 max-w-[1100px] rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_-12px_rgba(37,99,235,0.18)] md:p-6"
        >
          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
            <div className="flex flex-col gap-1.5 md:col-span-5">
              <label htmlFor="cari-nama" className="text-xs font-semibold text-slate-700">
                Nama Pakaian
              </label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="cari-nama"
                  type="text"
                  value={filter.cari}
                  onChange={(e) => ubah('cari')(e.target.value)}
                  placeholder="Cari nama pakaian, mis. blouse, kemeja flanel..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
            </div>
            <div className="md:col-span-3">
              <Pilihan label="Kategori" value={filter.kategori} onChange={ubah('kategori')}>
                <option value="semua">Semua Kategori</option>
                {KATEGORI_MASTER.map((k) => (
                  <option key={k.id} value={k.nama_kategori}>
                    {k.nama_kategori}
                  </option>
                ))}
              </Pilihan>
            </div>
            <div className="md:col-span-2">
              <Pilihan label="Ukuran" value={filter.ukuran} onChange={ubah('ukuran')}>
                <option value="semua">Semua Ukuran</option>
                {UKURAN_FILTER.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </Pilihan>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Search size={16} /> Cari
              </button>
            </div>
          </div>
        </form>
      </section>

      {memuat && (
        <p className="flex items-center justify-center gap-2 px-4 py-20 text-sm text-slate-500" role="status">
          <Spinner /> Memuat koleksi...
        </p>
      )}

      {!memuat && galat && (
        <div className="mx-auto max-w-[480px] px-4 py-16 text-center" role="alert">
          <p className="text-sm text-red-700">{galat}</p>
          <button
            type="button"
            onClick={muat}
            className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Coba lagi
          </button>
        </div>
      )}

      {!memuat && !galat && (
        <>
          {terlaris.length > 0 && !adaFilter && (
            <section className="mx-auto max-w-[1440px] px-4 pb-14 md:px-10" aria-labelledby="judul-terlaris">
              <div className="mb-6">
                <h2 id="judul-terlaris" className="text-[24px] font-bold text-slate-900 md:text-[28px]">
                  Koleksi Terlaris
                </h2>
                <p className="mt-1 text-sm text-slate-500">Kategori pakaian favorit pelanggan dengan stok yang masih tersedia.</p>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {terlaris.map((k) => (
                  <KategoriTerlarisCard key={k.kategori} {...k} onPilih={pilihKategoriTerlaris} />
                ))}
              </div>
            </section>
          )}

          <section ref={katalogRef} id="katalog" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pb-28 md:px-10">
            <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-[24px] font-bold text-slate-900 md:text-[28px]">Katalog Pakaian</h2>
                <p className="mt-1 text-sm text-slate-500">Status stok diperbarui otomatis saat penjualan dicatat.</p>
              </div>
              <p className="text-sm font-medium text-slate-500" aria-live="polite">
                Menampilkan {tampil.length} dari {total} koleksi tersedia
              </p>
            </div>

            {total === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <p className="font-semibold text-slate-900">Produk tidak ditemukan</p>
                <p className="mt-1 text-sm text-slate-500">
                  {adaFilter
                    ? 'Coba kata kunci lain, atau tampilkan semua kategori dan ukuran.'
                    : 'Belum ada koleksi dengan stok tersedia. Pantau terus katalog ini.'}
                </p>
                {adaFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilter(FILTER_AWAL);
                      setHalaman(1);
                    }}
                    className="mt-5 h-10 rounded-xl border border-[#2563EB] px-5 text-sm font-semibold text-[#2563EB] hover:bg-blue-50"
                  >
                    Hapus filter
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {tampil.map((p) => (
                    <ProductCard key={p.id} produk={p} />
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Tersedia: lebih dari {getBatasMenipis()} pcs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Stok Menipis: 1–{getBatasMenipis()} pcs
                  </span>
                </div>

                <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 md:flex-row">
                  <p className="text-sm text-slate-500">
                    {lihatSemua
                      ? `Menampilkan semua ${total} koleksi tersedia`
                      : `Menampilkan ${awal + 1}–${awal + tampil.length} dari ${total} koleksi tersedia`}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {!lihatSemua && <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={gantiHalaman} />}
                    {total > PER_HALAMAN && (
                      <button
                        type="button"
                        onClick={() => {
                          setLihatSemua((s) => !s);
                          setHalaman(1);
                        }}
                        className="h-10 rounded-xl border border-[#2563EB] px-4 text-sm font-semibold text-[#2563EB] hover:bg-blue-50 md:ml-2"
                      >
                        {lihatSemua ? 'Tampilkan per halaman' : 'Lihat Semua'}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}