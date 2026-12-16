import { Link } from 'react-router-dom';
import { Flame, Shirt } from 'lucide-react';
import StokPill from './StokPill.jsx';
import { useBahasa } from '../../i18n/index.js';
import { teksStokPublik } from '../../utils/stock.js';

export default function ProductCard({ produk, terlaris = false }) {
  const { t, labelKategori, labelWarna } = useBahasa();

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <Link to={`/katalog/${produk.id}`} className="block" tabIndex={-1} aria-hidden="true">
        <div className="relative flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400">
          {produk.foto_url ? (
            <img src={produk.foto_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <>
              <Shirt size={48} strokeWidth={1.5} />
              <span className="text-xs font-medium text-slate-500">{labelKategori(produk.nama_kategori)}</span>
            </>
          )}
          {terlaris && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white">
              <Flame size={12} /> {t('Terlaris', 'Best Seller')}
            </span>
          )}
          <StokPill stok={produk.stok_pcs} className="absolute right-3 top-3" />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="text-[16px] font-bold leading-snug text-slate-900">
          <Link to={`/katalog/${produk.id}`} className="hover:text-[#2563EB]">
            {produk.nama_produk}
          </Link>
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB]">
            {labelKategori(produk.nama_kategori)}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {labelWarna(produk.warna)}
          </span>
          <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
            {t('Ukuran:', 'Size:')} {produk.ukuran === 'Semua Ukuran' ? t('Semua', 'All') : produk.ukuran}
          </span>
        </div>
        <p className="text-[13px] font-medium text-slate-600">{teksStokPublik(produk.stok_pcs)}</p>
      </div>
    </article>
  );
}