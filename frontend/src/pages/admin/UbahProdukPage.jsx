import { Link, useNavigate, useParams } from 'react-router-dom';
import { Hash } from 'lucide-react';
import ProductForm from '../../components/admin/ProductForm.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { kodeProduk } from '../../utils/format.js';

export default function UbahProdukPage() {
  const { id } = useParams();
  const { produk, memuat, galat, muat, ubah } = useProducts();
  const { t } = useBahasa();
  const navigate = useNavigate();
  const item = produk.find((p) => String(p.id) === id);

  // Pesan berhasil ditampilkan oleh popup di dalam ProductForm.
  const simpan = (nilai) => ubah(item.id, nilai);

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <nav aria-label={t('Jejak halaman', 'Breadcrumb')} className="text-xs text-slate-500">
        <Link to="/admin/produk" className="hover:text-slate-800">
          {t('Produk', 'Products')}
        </Link>{' '}
        / <span className="font-semibold text-slate-900">{t('Ubah Produk', 'Edit Product')}</span>
      </nav>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{t('Ubah Produk', 'Edit Product')}</h1>
        {!memuat && item && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-600">
            <Hash size={12} className="text-blue-600" aria-hidden="true" />
            {kodeProduk(item)}
          </span>
        )}
      </div>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        {t('Perbarui data dan foto produk.', 'Update product details and photo.')}
      </p>

      {memuat && (
        <p className="flex items-center gap-2 py-16 text-sm text-slate-500" role="status">
          <Spinner /> {t('Memuat data produk...', 'Loading product data...')}
        </p>
      )}

      {!memuat && galat && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          {galat}{' '}
          <button type="button" onClick={muat} className="font-semibold underline">
            {t('Coba lagi', 'Try again')}
          </button>
        </div>
      )}

      {!memuat && !galat && !item && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="font-semibold text-slate-900">{t('Produk tidak ditemukan', 'Product not found')}</p>
          <p className="mt-1 text-sm text-slate-500">{t('Produk ini mungkin sudah dihapus.', 'This product may have been deleted.')}</p>
          <Link
            to="/admin/produk"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {t('Kembali ke daftar produk', 'Back to product list')}
          </Link>
        </div>
      )}

      {!memuat && item && (
        <ProductForm
          key={item.id}
          mode="ubah"
          nilaiAwal={{
            nama_produk: item.nama_produk,
            category_id: item.category_id,
            warna: item.warna,
            ukuran: item.ukuran,
            stok_pcs: String(item.stok_pcs),
            foto_url: item.foto_url ?? null,
            ai_detected_category: item.ai_detected_category ?? null,
            ai_detected_color: item.ai_detected_color ?? null,
          }}
          onSimpan={simpan}
          onBatal={() => navigate('/admin/produk')}
          onLihatProduk={() => navigate('/admin/produk')}
        />
      )}
    </div>
  );
}