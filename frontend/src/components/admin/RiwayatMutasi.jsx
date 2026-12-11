import { useEffect, useRef, useState } from 'react';
import { Search, Shapes, Store, X } from 'lucide-react';
import FilterSelect from './FilterSelect.jsx';
import Pagination from './Pagination.jsx';
import ProductThumb from './ProductThumb.jsx';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { formatWaktu } from '../../services/transaksiMock.js';

const PER_HALAMAN = 6;
const JENIS = ['Semua', 'Keluar', 'Masuk'];
const OPSI_KATEGORI = [
  { value: 'semua', label: 'Semua' },
  ...KATEGORI_MASTER.map((k) => ({ value: k.nama_kategori, label: k.nama_kategori })),
];
const OPSI_KANAL = [
  { value: 'semua', label: 'Semua' },
  ...['Offline', 'WhatsApp', 'Instagram', 'Stok baru'].map((k) => ({ value: k, label: k })),
];

const WARNA_KANAL = {
  Offline: 'bg-emerald-100 text-emerald-800',
  WhatsApp: 'bg-emerald-100 text-emerald-800',
  Instagram: 'bg-purple-100 text-purple-800',
  'Stok baru': 'bg-slate-100 text-slate-600',
};

function Label({ teks, warna }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${warna}`}>{teks}</span>;
}

const LabelJenis = ({ jenis }) => (
  <Label teks={jenis} warna={jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'} />
);

function DetailMutasi({ mutasi, onTutup }) {
  const tombol = useRef(null);

  useEffect(() => {
    const sebelumnya = document.activeElement;
    tombol.current.focus();
    const tekan = (e) => e.key === 'Escape' && onTutup();
    window.addEventListener('keydown', tekan);
    return () => {
      window.removeEventListener('keydown', tekan);
      sebelumnya?.focus();
    };
  }, [onTutup]);

  const baris = [
    ['Nama Produk', mutasi.nama],
    ['Kategori', mutasi.kategori],
    ['Warna', mutasi.warna],
    ['Ukuran', mutasi.ukuran],
    ['Jenis', mutasi.jenis],
    ['Jumlah', `${mutasi.jumlah} pcs`],
    ['Kanal', mutasi.kanal],
    ['Tanggal - Waktu', formatWaktu(mutasi.waktu)],
    ['Stok Saat Ini', mutasi.stokKini === null ? (mutasi.restock ? 'Dicatat per kategori' : 'Produk sudah dihapus') : `${mutasi.stokKini} pcs`],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onTutup}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detail mutasi"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Detail Mutasi</h3>
          <button ref={tombol} type="button" onClick={onTutup} aria-label="Tutup" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <dl className="mt-4 divide-y divide-slate-100 text-sm">
          {baris.map(([nama, nilai]) => (
            <div key={nama} className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">{nama}</dt>
              <dd className="text-right font-semibold">{nilai}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export default function RiwayatMutasi({ mutasi }) {
  const [filter, setFilter] = useState({ cari: '', jenis: 'Semua', kategori: 'semua', kanal: 'semua' });
  const [halaman, setHalaman] = useState(1);
  const [detail, setDetail] = useState(null);
  const [tutupDetail] = useState(() => () => setDetail(null));

  const ubah = (kunci, nilai) => {
    setFilter((f) => ({ ...f, [kunci]: nilai }));
    setHalaman(1);
  };

  const kata = filter.cari.trim().toLowerCase();
  const hasil = mutasi.filter(
    (m) =>
      (!kata || m.nama.toLowerCase().includes(kata)) &&
      (filter.jenis === 'Semua' || m.jenis === filter.jenis) &&
      (filter.kategori === 'semua' || m.kategori === filter.kategori) &&
      (filter.kanal === 'semua' || m.kanal === filter.kanal),
  );
  const total = (jenis) => hasil.filter((m) => m.jenis === jenis).reduce((n, m) => n + m.jumlah, 0);
  const totalHalaman = Math.ceil(hasil.length / PER_HALAMAN);
  const halamanAktif = Math.min(halaman, Math.max(totalHalaman, 1));
  const awal = (halamanAktif - 1) * PER_HALAMAN;
  const tampil = hasil.slice(awal, awal + PER_HALAMAN);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Riwayat Transaksi &amp; Mutasi</h2>
        <div className="flex gap-2">
          {JENIS.map((j) => (
            <button
              key={j}
              type="button"
              aria-pressed={filter.jenis === j}
              onClick={() => ubah('jenis', j)}
              className={`h-10 rounded-xl border px-4 text-sm font-medium transition-colors ${
                filter.jenis === j ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {j}
            </button>
          ))}
        </div>
      </div>

      <label className="relative mt-4 block">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={filter.cari}
          onChange={(e) => ubah('cari', e.target.value)}
          placeholder="Cari nama produk di riwayat..."
          aria-label="Cari nama produk di riwayat"
          className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        />
      </label>
      <div className="mt-3 grid gap-3 sm:flex sm:flex-wrap">
        <FilterSelect label="Kategori" icon={Shapes} value={filter.kategori} options={OPSI_KATEGORI} onChange={(v) => ubah('kategori', v)} />
        <FilterSelect label="Kanal" icon={Store} value={filter.kanal} options={OPSI_KANAL} onChange={(v) => ubah('kanal', v)} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
        {[
          ['Mutasi', hasil.length],
          ['Barang Keluar', `${total('Keluar')} pcs`],
          ['Barang Masuk', `${total('Masuk')} pcs`],
        ].map(([nama, nilai]) => (
          <div key={nama} className="rounded-xl bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-500">{nama}</p>
            <p className="font-bold">{nilai}</p>
          </div>
        ))}
      </div>

      {hasil.length === 0 ? (
        <p className="py-14 text-center text-sm text-slate-500">Mutasi tidak ditemukan.</p>
      ) : (
        <>
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="rounded-l-lg px-3 py-3.5">Nama Produk</th>
                  <th className="px-3 py-3.5">Ukuran</th>
                  <th className="px-3 py-3.5">Jumlah</th>
                  <th className="px-3 py-3.5">Jenis</th>
                  <th className="px-3 py-3.5">Kanal</th>
                  <th className="rounded-r-lg px-3 py-3.5">Tanggal - Waktu</th>
                </tr>
              </thead>
              <tbody>
                {tampil.map((m) => (
                  <tr key={m.id} onClick={() => setDetail(m)} className="cursor-pointer border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-3">
                      <button type="button" className="flex items-center gap-3 text-left font-semibold" aria-label={`Lihat detail ${m.nama}`}>
                        <ProductThumb foto={m.foto} nama={m.nama} />
                        {m.nama}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-slate-700">{m.ukuran}</td>
                    <td className="px-3 py-3 text-slate-700">{m.jumlah}</td>
                    <td className="px-3 py-3">
                      <LabelJenis jenis={m.jenis} />
                    </td>
                    <td className="px-3 py-3">
                      <Label teks={m.kanal} warna={WARNA_KANAL[m.kanal]} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">{formatWaktu(m.waktu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-3 divide-y divide-slate-100 md:hidden">
            {tampil.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => setDetail(m)} className="flex w-full items-start gap-3 py-3 text-left">
                  <ProductThumb foto={m.foto} nama={m.nama} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{m.nama}</span>
                    <span className="block text-xs text-slate-500">
                      {m.ukuran} · {m.jumlah} pcs · {m.kanal}
                    </span>
                    <span className="block text-xs text-slate-400">{formatWaktu(m.waktu)}</span>
                  </span>
                  <LabelJenis jenis={m.jenis} />
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500" aria-live="polite">
              Menampilkan {awal + 1} sampai {awal + tampil.length} dari {hasil.length} mutasi
            </p>
            <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
          </div>
        </>
      )}

      {detail && <DetailMutasi mutasi={detail} onTutup={tutupDetail} />}
    </>
  );
}