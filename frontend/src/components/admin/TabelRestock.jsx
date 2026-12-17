import { useState } from 'react';
import { useBahasa } from '../../i18n/index.js';

const WARNA_PRIORITAS = {
  Kritis: 'bg-red-100 text-red-700',
  Tinggi: 'bg-amber-100 text-amber-800',
  Sedang: 'bg-blue-100 text-blue-800',
};

export default function TabelRestock({ data }) {
  const { t, labelKategori, labelUkuran, labelPrioritas } = useBahasa();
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
    ['semua', t('Semua', 'All'), normal],
    ['habis', t('Habis', 'Out of Stock'), habis],
    ['menipis', t('Menipis', 'Low Stock'), menipis],
  ];
  const tampil = daftarTab.find(([nilai]) => nilai === tab)[2];
  const kolom = [
    t('Kategori', 'Category'),
    t('Ukuran', 'Size'),
    t('Sisa Stok', 'Current Stock'),
    t('Prediksi 7 Hari', '7-Day Forecast'),
    t('Saran Tambah', 'Suggested Restock'),
    t('Prioritas', 'Priority'),
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t('Daftar Prioritas Restock', 'Restock Priority List')}</h2>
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

      <div className="mt-4">
        {tampil.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">{t('Tidak ada item prioritas.', 'No priority items.')}</p>
        ) : (
          <>
            {/* Tabel untuk layar md ke atas */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                    {kolom.map((k) => (
                      <th key={k} className="px-6 py-4 first:rounded-l-lg last:rounded-r-lg">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tampil.map((d) => (
                    <tr key={d.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-6 py-4">{labelKategori(d.kategori)}</td>
                      <td className="whitespace-nowrap px-6 py-4">{labelUkuran(d.ukuran)}</td>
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
                          {labelPrioritas(d.prioritas)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Kartu vertikal untuk ponsel */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {tampil.map((d) => (
                <li key={d.id} className="flex flex-col gap-3 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{labelKategori(d.kategori)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {t('Ukuran', 'Size')}: {labelUkuran(d.ukuran)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-bold ${
                        WARNA_PRIORITAS[d.prioritas] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {labelPrioritas(d.prioritas)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                    <div>
                      <p className="text-[11px] text-slate-500">{t('Sisa Stok', 'Stock Left')}</p>
                      <p className={`mt-0.5 text-sm font-bold tabular-nums ${d.stok === 0 ? 'text-red-700' : 'text-amber-700'}`}>
                        {d.stok} pcs
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">{t('Prediksi 7 Hari', '7-Day Est.')}</p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{d.prediksi} pcs</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">{t('Saran Tambah', 'Restock')}</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-blue-600">+{d.saran} pcs</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <p className="mt-4 border-t border-slate-100 pt-5 text-xs text-slate-500">
        {t(
          `Menampilkan ${tampil.length} dari ${normal.length} item prioritas · Diperbarui otomatis saat transaksi tercatat`,
          `Showing ${tampil.length} of ${normal.length} priority items · Updated automatically as transactions are recorded`,
        )}
      </p>
    </section>
  );
}
