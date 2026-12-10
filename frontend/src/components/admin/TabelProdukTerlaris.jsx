import { useState } from 'react';
import ProductThumb from './ProductThumb.jsx';
import StatusBadge from './StatusBadge.jsx';

const WARNA_KANAL = {
  Offline: 'bg-emerald-100 text-emerald-800',
  WhatsApp: 'bg-emerald-100 text-emerald-800',
  Instagram: 'bg-purple-100 text-purple-800',
};
const KOLOM = ['Nama Produk', 'Kategori', 'Ukuran', 'Unit Terjual', 'Sisa Stok', 'Kanal Utama', 'Status Stok'];

export default function TabelProdukTerlaris({ data }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? data : data.slice(0, 5);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Laporan Produk Terlaris</h2>
        {data.length > 5 && (
          <button
            type="button"
            onClick={() => setSemua((s) => !s)}
            aria-expanded={semua}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {semua ? 'Tampilkan 5 Teratas' : `Lihat Semua (${data.length})`}
          </button>
        )}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
              {KOLOM.map((k) => (
                <th key={k} className="px-4 py-3.5 first:rounded-l-lg last:rounded-r-lg">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tampil.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3 whitespace-nowrap font-semibold">
                    <ProductThumb foto={p.foto_url} nama={p.nama_produk} />
                    {p.nama_produk}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700">{p.nama_kategori}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{p.ukuran}</td>
                <td className="px-4 py-3 font-bold">{p.unit}</td>
                <td className="px-4 py-3 font-bold">{p.stok_pcs}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WARNA_KANAL[p.kanal]}`}>{p.kanal}</span>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge stok={p.stok_pcs} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}