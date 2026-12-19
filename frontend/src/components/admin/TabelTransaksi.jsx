import { Link } from 'react-router-dom';
import ProductThumb from './ProductThumb.jsx';
import { infoKanal } from '../../constants/transaksi.js';
import { useBahasa } from '../../i18n/index.js';
import { formatWaktu } from '../../services/transaksiMock.js';

// Tabel riwayat transaksi penjualan. Satu baris = satu transaksi (bisa berisi beberapa produk).
export default function TabelTransaksi({ transaksi, onHapus }) {
  const { t, labelKategori, labelKanal, labelUkuran, labelWarna } = useBahasa();
  const teksUkuran = (u) => (u === 'Semua Ukuran' ? labelUkuran(u) : `${t('Ukuran', 'Size')} ${u}`);

  return (
    <>
      {/* Tabel untuk layar md ke atas */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead>
            <tr className="bg-slate-50 text-[13px] font-semibold text-slate-700">
              <th className="rounded-l-xl px-4 py-3.5 font-semibold">{t('Foto', 'Photo')}</th>
              <th className="px-4 py-3.5 font-semibold">{t('Produk Terjual', 'Items Sold')}</th>
              <th className="px-4 py-3.5 font-semibold">{t('Total (pcs)', 'Total (pcs)')}</th>
              <th className="px-4 py-3.5 font-semibold">{t('Kanal', 'Channel')}</th>
              <th className="px-4 py-3.5 font-semibold">{t('Tanggal - Waktu', 'Date - Time')}</th>
              <th className="rounded-r-xl px-4 py-3.5 font-semibold">{t('Aksi', 'Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {transaksi.map((trx) => {
              const pertama = trx.items[0];
              const fotoUtama = trx.items.find((i) => i.foto)?.foto ?? pertama.foto;
              const lebih = trx.items.length - 1;
              const total = trx.items.reduce((n, i) => n + i.jumlah, 0);
              const kanal = infoKanal(trx.kanal);
              return (
                <tr key={trx.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3.5 align-middle">
                    <div className="relative h-10 w-10">
                      <ProductThumb foto={fotoUtama} nama={pertama.nama} sizeClass="h-10 w-10" />
                      {lebih > 0 && (
                        <span className="absolute -bottom-1 -right-1 rounded-full bg-blue-600 px-1.5 text-[10px] font-bold leading-4 text-white ring-2 ring-white dark:ring-[#111a2c]">
                          +{lebih}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    {trx.items.length === 1 ? (
                      <div>
                        <p className="font-semibold text-slate-900">{pertama.nama}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {labelKategori(pertama.kategori)} · {labelWarna(pertama.warna)} · {teksUkuran(pertama.ukuran)}
                        </p>
                      </div>
                    ) : (
                      <ul className="space-y-1">
                        {trx.items.map((i, idx) => (
                          <li key={`${i.produkId}-${idx}`} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            <span className="text-slate-500" aria-hidden="true">•</span>
                            <span className="font-semibold text-slate-900">{i.nama}</span>
                            <span className="text-xs text-slate-500">
                              · {labelWarna(i.warna)} · {labelUkuran(i.ukuran)} · {i.jumlah} pcs
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                    <p className="font-semibold tabular-nums text-slate-900">{total} pcs</p>
                    <p className="text-xs text-slate-500">
                      {t(`${trx.items.length} produk`, `${trx.items.length} ${trx.items.length === 1 ? 'item' : 'items'}`)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${kanal.kelas}`}>
                      {labelKanal(kanal.label)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 align-middle tabular-nums text-slate-700">{formatWaktu(trx.waktu)}</td>
                  <td className="px-4 py-3.5 align-middle">
                    <div className="flex gap-2">
                      <Link
                        to={`/admin/transaksi/${encodeURIComponent(trx.id)}/ubah`}
                        className="flex h-9 items-center rounded-lg border border-blue-300 bg-white px-3.5 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        {t('Ubah', 'Edit')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => onHapus(trx)}
                        className="h-9 rounded-lg border border-red-200 bg-red-50 px-3.5 text-sm font-semibold text-red-600 hover:bg-red-100"
                      >
                        {t('Hapus', 'Delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Kartu vertikal untuk ponsel */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {transaksi.map((trx) => {
          const pertama = trx.items[0];
          const fotoUtama = trx.items.find((i) => i.foto)?.foto ?? pertama.foto;
          const lebih = trx.items.length - 1;
          const total = trx.items.reduce((n, i) => n + i.jumlah, 0);
          const kanal = infoKanal(trx.kanal);
          return (
            <li key={trx.id} className="flex flex-col gap-3 py-4">
              <div className="flex items-start gap-3">
                <div className="relative h-10 w-10 shrink-0">
                  <ProductThumb foto={fotoUtama} nama={pertama.nama} sizeClass="h-10 w-10" />
                  {lebih > 0 && (
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-blue-600 px-1.5 text-[10px] font-bold leading-4 text-white ring-2 ring-white dark:ring-[#111a2c]">
                      +{lebih}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {trx.items.length === 1 ? (
                    <>
                      <p className="font-bold text-slate-900">{pertama.nama}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {labelKategori(pertama.kategori)} · {labelWarna(pertama.warna)} · {teksUkuran(pertama.ukuran)}
                      </p>
                    </>
                  ) : (
                    <ul className="space-y-1">
                      {trx.items.map((i, idx) => (
                        <li key={`${i.produkId}-${idx}`} className="text-sm">
                          <p className="font-bold text-slate-900">{i.nama}</p>
                          <p className="text-xs text-slate-500">
                            {labelWarna(i.warna)} · {labelUkuran(i.ukuran)} · {i.jumlah} pcs
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-bold tabular-nums text-slate-900">{total} pcs</span>
                  <span className="text-[11px] text-slate-500">
                    {t(`${trx.items.length} produk`, `${trx.items.length} ${trx.items.length === 1 ? 'item' : 'items'}`)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${kanal.kelas}`}>
                    {labelKanal(kanal.label)}
                  </span>
                  <span className="text-xs tabular-nums text-slate-500">{formatWaktu(trx.waktu)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/admin/transaksi/${encodeURIComponent(trx.id)}/ubah`}
                    className="flex h-8 items-center rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50"
                  >
                    {t('Ubah', 'Edit')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onHapus(trx)}
                    className="h-8 rounded-lg border border-red-100 bg-red-50 px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100"
                  >
                    {t('Hapus', 'Delete')}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}