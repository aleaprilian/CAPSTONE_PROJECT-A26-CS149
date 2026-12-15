import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';
import { useBahasa } from '../../i18n/index.js';

const tampilan = {
  [STATUS_STOK.HABIS]: { labelId: 'Habis', labelEn: 'Out of Stock', kelas: 'bg-red-100 text-red-700' },
  [STATUS_STOK.MENIPIS]: { labelId: 'Menipis', labelEn: 'Low Stock', kelas: 'bg-amber-100 text-amber-800' },
  [STATUS_STOK.TERSEDIA]: { labelId: 'Tersedia', labelEn: 'In Stock', kelas: 'bg-emerald-100 text-emerald-800' },
};

export default function StatusBadge({ stok }) {
  const { t } = useBahasa();
  const { labelId, labelEn, kelas } = tampilan[getStatusStok(stok)];
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${kelas}`}>
      {t(labelId, labelEn)}
    </span>
  );
}
