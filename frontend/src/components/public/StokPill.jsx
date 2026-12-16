import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';
import { useBahasa } from '../../i18n/index.js';

const gaya = {
  [STATUS_STOK.TERSEDIA]: { labelId: 'Tersedia', labelEn: 'In Stock', kelas: 'bg-emerald-50 text-emerald-700 border-emerald-200', titik: 'bg-emerald-500' },
  [STATUS_STOK.MENIPIS]: { labelId: 'Stok Menipis', labelEn: 'Low Stock', kelas: 'bg-amber-50 text-amber-700 border-amber-200', titik: 'bg-amber-500' },
  [STATUS_STOK.HABIS]: { labelId: 'Stok Habis', labelEn: 'Out of Stock', kelas: 'bg-red-50 text-red-700 border-red-200', titik: 'bg-red-500' },
};

export default function StokPill({ stok, className = '' }) {
  const { t } = useBahasa();
  const g = gaya[getStatusStok(stok)];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${g.kelas} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${g.titik}`} />
      {t(g.labelId, g.labelEn)}
    </span>
  );
}