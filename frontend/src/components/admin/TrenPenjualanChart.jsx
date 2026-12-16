import { useMemo } from 'react';
import { useBahasa } from '../../i18n/index.js';

function labelHariSingkat(isoTanggal, locale = 'id-ID') {
  if (!isoTanggal) return '-';
  const d = new Date(`${isoTanggal}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoTanggal.slice(5);
  return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
}

/**
 * Grafik batang SVG ringan untuk tren unit terjual vs stok masuk 7 hari terakhir.
 * Murni berbasis kuantitas pcs (tanpa nilai rupiah / omzet).
 */
export default function TrenPenjualanChart({ data = [], tampilkanMasuk = true }) {
  const { t, locale } = useBahasa();

  const { items, maksNilai } = useMemo(() => {
    const daftar = Array.isArray(data) ? data : [];
    const puncak = Math.max(
      ...daftar.map((d) => Math.max(Number(d.unit_terjual || 0), tampilkanMasuk ? Number(d.unit_masuk || 0) : 0)),
      4,
    );
    return { items: daftar, maksNilai: puncak };
  }, [data, tampilkanMasuk]);

  if (items.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
        {t('Belum ada data tren harian.', 'No daily trend data yet.')}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
          {t('Unit Terjual (pcs)', 'Units Sold (pcs)')}
        </span>
        {tampilkanMasuk && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" />
            {t('Stok Masuk (pcs)', 'Stock In (pcs)')}
          </span>
        )}
      </div>

      <div className="grid h-52 grid-cols-7 items-end gap-2 sm:gap-3" role="img" aria-label={t('Grafik tren unit 7 hari terakhir', 'Last 7 days unit trend chart')}>
        {items.map((item) => {
          const keluar = Number(item.unit_terjual || 0);
          const masuk = Number(item.unit_masuk || 0);
          const tinggiKeluar = Math.round((keluar / maksNilai) * 100);
          const tinggiMasuk = Math.round((masuk / maksNilai) * 100);
          const labelHari = labelHariSingkat(item.tanggal, locale);

          return (
            <div key={item.tanggal} className="flex h-full flex-col items-center justify-end gap-1.5">
              <div className="flex w-full flex-1 items-end justify-center gap-1 border-b border-slate-100 pb-1">
                <div className="group relative flex h-full w-4 flex-col justify-end sm:w-6">
                  <span className="mb-1 text-center text-[10px] font-bold text-slate-600">
                    {keluar > 0 ? keluar : ''}
                  </span>
                  <div
                    className="w-full rounded-t-md bg-blue-600 transition-all group-hover:bg-blue-700"
                    style={{ height: `${keluar > 0 ? Math.max(tinggiKeluar, 8) : 3}%` }}
                    title={t(`${labelHari}: ${keluar} pcs terjual`, `${labelHari}: ${keluar} pcs sold`)}
                  />
                </div>
                {tampilkanMasuk && (
                  <div className="group relative flex h-full w-3 flex-col justify-end sm:w-4">
                    <span className="mb-1 text-center text-[10px] font-semibold text-emerald-700">
                      {masuk > 0 ? `+${masuk}` : ''}
                    </span>
                    <div
                      className="w-full rounded-t-md bg-emerald-400 transition-all group-hover:bg-emerald-500"
                      style={{ height: `${masuk > 0 ? Math.max(tinggiMasuk, 8) : 2}%` }}
                      title={t(`${labelHari}: +${masuk} pcs stok masuk`, `${labelHari}: +${masuk} pcs restocked`)}
                    />
                  </div>
                )}
              </div>
              <span className="truncate text-[11px] font-medium text-slate-500">
                {labelHari}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
