import { Link } from 'react-router-dom';
import ProductThumb from './ProductThumb.jsx';
import { infoKanal } from '../../constants/transaksi.js';
import { formatWaktu } from '../../services/transaksiMock.js';

const teksUkuran = (u) => (u === 'Semua Ukuran' ? u : `Ukuran ${u}`);

// Tabel riwayat transaksi penjualan. Satu baris = satu transaksi (bisa berisi beberapa produk).
export default function TabelTransaksi({ transaksi, onHapus }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead>
          <tr className="bg-slate-50 text-[13px] font-semibold text-slate-700">
            <th className="rounded-l-xl px-4 py-3.5 font-semibold">Foto</th>
            <th className="px-4 py-3.5 font-semibold">Produk Terjual</th>
            <th className="px-4 py-3.5 font-semibold">Total (pcs)</th>
            <th className="px-4 py-3.5 font-semibold">Kanal</th>
            <th className="px-4 py-3.5 font-semibold">Tanggal - Waktu</th>
            <th className="rounded-r-xl px-4 py-3.5 font-semibold">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {transaksi.map((t) => {
            const pertama = t.items[0];
            const lebih = t.items.length - 1;
            const total = t.items.reduce((n, i) => n + i.jumlah, 0);
            const kanal = infoKanal(t.kanal);
            return (
              <tr key={t.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3.5 align-middle">
                  <div className="relative w-8">
                    <ProductThumb foto={pertama.foto} nama={pertama.nama} />
                    {lebih > 0 && (
                      <span className="absolute -bottom-1.5 -right-1.5 rounded-full bg-blue-600 px-1.5 text-[10px] font-bold leading-4 text-white ring-2 ring-white">
                        +{lebih}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5 align-middle">
                  {t.items.length === 1 ? (
                    <div>
                      <p className="font-semibold text-slate-900">{pertama.nama}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {pertama.kategori} · {pertama.warna} · {teksUkuran(pertama.ukuran)}
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-1">
                      {t.items.map((i, idx) => (
                        <li key={`${i.produkId}-${idx}`} className="flex items-baseline gap-1.5">
                          <span className="text-slate-400" aria-hidden="true">•</span>
                          <span className="font-semibold text-slate-900">{i.nama}</span>
                          <span className="text-xs text-slate-500">
                            · {i.warna} · {i.ukuran} · {i.jumlah} pcs
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                  <p className="font-semibold tabular-nums text-slate-900">{total} pcs</p>
                  <p className="text-xs text-slate-500">{t.items.length} produk</p>
                </td>
                <td className="px-4 py-3.5 align-middle">
                  <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${kanal.kelas}`}>
                    {kanal.label}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 align-middle tabular-nums text-slate-700">{formatWaktu(t.waktu)}</td>
                <td className="px-4 py-3.5 align-middle">
                  <div className="flex gap-2">
                    <Link
                      to={`/admin/transaksi/${encodeURIComponent(t.id)}/ubah`}
                      className="flex h-9 items-center rounded-lg border border-blue-300 bg-white px-3.5 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      Ubah
                    </Link>
                    <button
                      type="button"
                      onClick={() => onHapus(t)}
                      className="h-9 rounded-lg border border-red-200 bg-red-50 px-3.5 text-sm font-semibold text-red-600 hover:bg-red-100"
                    >
                      Hapus
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}