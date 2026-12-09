import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';

const gaya = {
  [STATUS_STOK.TERSEDIA]: { label: 'Tersedia', kelas: 'bg-emerald-50 text-emerald-700 border-emerald-200', titik: 'bg-emerald-500' },
  [STATUS_STOK.MENIPIS]: { label: 'Stok Menipis', kelas: 'bg-amber-50 text-amber-700 border-amber-200', titik: 'bg-amber-500' },
  [STATUS_STOK.HABIS]: { label: 'Stok Habis', kelas: 'bg-red-50 text-red-700 border-red-200', titik: 'bg-red-500' },
};

export default function StokPill({ stok, className = '' }) {
  const g = gaya[getStatusStok(stok)];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${g.kelas} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${g.titik}`} />
      {g.label}
    </span>
  );
}