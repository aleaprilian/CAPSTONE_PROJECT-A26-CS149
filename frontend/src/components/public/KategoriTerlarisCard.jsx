import { ArrowRight, Flame, Shirt } from 'lucide-react';
import StokPill from './StokPill.jsx';
import { useBahasa } from '../../i18n/index.js';

// Kartu "Koleksi Terlaris" per kategori pakaian (bukan per nama produk).
// Hanya menampilkan jumlah varian dan total unit yang tersedia, tanpa harga atau omzet.
export default function KategoriTerlarisCard({ kategori, peringkat, varian, totalPcs, onPilih }) {
  const { t, labelKategori } = useBahasa();
  const namaKat = labelKategori(kategori);

  return (
    <button
      type="button"
      onClick={() => onPilih(kategori)}
      aria-label={t(
        `Lihat koleksi ${namaKat}: ${varian} varian, ${totalPcs} pcs tersedia`,
        `Browse ${namaKat} collection: ${varian} variants, ${totalPcs} pcs available`,
      )}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:border-blue-300 hover:shadow-[0_10px_30px_-12px_rgba(37,99,235,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
    >
      <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400">
        <Shirt size={48} strokeWidth={1.5} />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white">
          <Flame size={12} /> {t(`Terlaris #${peringkat}`, `Top #${peringkat}`)}
        </span>
        <StokPill stok={totalPcs} className="absolute right-3 top-3" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-[20px] font-bold leading-snug text-slate-900 group-hover:text-[#2563EB]">{namaKat}</h3>
        <p className="text-[13px] font-medium text-slate-600">
          {t(`${varian} varian • ${totalPcs} pcs tersedia`, `${varian} ${varian === 1 ? 'variant' : 'variants'} • ${totalPcs} pcs available`)}
        </p>
        <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB]">
          {t('Lihat koleksi', 'View collection')} <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}