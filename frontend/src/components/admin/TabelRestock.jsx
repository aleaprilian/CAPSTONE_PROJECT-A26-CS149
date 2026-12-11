import { useState } from 'react';

const WARNA_PRIORITAS = {
  Kritis: 'bg-red-100 text-red-700',
  Tinggi: 'bg-amber-100 text-amber-800',
  Sedang: 'bg-blue-100 text-blue-800',
};
const KOLOM = ['Kategori', 'Ukuran', 'Sisa Stok', 'Prediksi 7 Hari', 'Saran Tambah', 'Prioritas'];

export default function TabelRestock({ data }) {
  const [tab, setTab] = useState('semua');
  const normal = data.map((d, idx) => ({
    ...d,
    id: d.id ?? d.product_id ?? `row-${idx}`,
    kategori: d.kategori ?? d.nama_kategori ?? '-',
    ukuran: d.ukuran ?? 'Semua Ukuran',
    stok: Number(d.stok ?? d.stok_pcs ?? 0),
    prediksi: Number(d.prediksi ?? d.prediksi_7_hari ?? 0),
    saran: Number(d.saran ?? d.saran_tambah_pcs ?? 0),
    prioritas: d.prioritas ?? 'Sedang',
  }));

  const habis = normal.filter((d) => d.stok === 0);
  const menipis = normal.filter((d) => d.stok > 0);
  const daftarTab = [
    ['semua', 'Semua', normal],
    ['habis', 'Habis', habis],
    ['menipis', 'Menipis', menipis],
  ];
  const tampil = daftarTab.find(([nilai]) => nilai === tab)[2];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Daftar Prioritas Restock</h2>
        <div className="flex flex-wrap gap-2">
          {daftarTab.map(([nilai, label, isi]) => (
            <button
              key={nilai}
              type="button"
              aria-pressed={tab === nilai}
              onClick={() => setTab(nilai)}
              className={`h-10 rounded-xl border px-4 text-sm font-semibold ${
                tab === nilai ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label} ({isi.length})
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
              {KOLOM.map((k) => (
                <th key={k} className="px-6 py-4 first:rounded-l-lg last:rounded-r-lg">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tampil.map((d) => (
              <tr key={d.id} className="border-b border-slate-100 last:border-0">
                <td className="px-6 py-4">{d.kategori}</td>
                <td className="whitespace-nowrap px-6 py-4">{d.ukuran}</td>
                <td className={`whitespace-nowrap px-6 py-4 font-bold ${d.stok === 0 ? 'text-red-700' : 'text-amber-700'}`}>
                  {d.stok} pcs
                </td>
                <td className="whitespace-nowrap px-6 py-4">{d.prediksi} pcs</td>
                <td className="whitespace-nowrap px-6 py-4 font-bold text-blue-600">+{d.saran} pcs</td>
                <td className="px-6 py-4">
                  <span
                    className={`rounded-md px-3 py-1 text-xs font-bold ${
                      WARNA_PRIORITAS[d.prioritas] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {d.prioritas}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tampil.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Tidak ada item prioritas.</p>}
      </div>

      <p className="mt-4 border-t border-slate-100 pt-5 text-xs text-slate-500">
        Menampilkan {tampil.length} dari {normal.length} item prioritas · Diperbarui otomatis saat transaksi tercatat
      </p>
    </section>
  );
}
