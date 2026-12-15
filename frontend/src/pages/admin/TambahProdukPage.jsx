import { Link, useNavigate } from 'react-router-dom';
import ProductForm from '../../components/admin/ProductForm.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';

export default function TambahProdukPage() {
  const { tambah } = useProducts();
  const { t } = useBahasa();
  const navigate = useNavigate();

  // Pesan berhasil ditampilkan oleh popup di dalam ProductForm.
  const simpan = (nilai) => tambah(nilai);

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <nav aria-label={t('Jejak halaman', 'Breadcrumb')} className="text-xs text-slate-500">
        <Link to="/admin/produk" className="hover:text-slate-800">
          {t('Produk', 'Products')}
        </Link>{' '}
        / <span className="font-semibold text-slate-900">{t('Tambah Produk', 'Add Product')}</span>
      </nav>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{t('Tambah Produk', 'Add Product')}</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        {t(
          'Unggah foto pakaian agar kategori dan warna terisi otomatis oleh AI.',
          'Upload a clothing photo to auto-fill category and color with AI.',
        )}
      </p>

      <ProductForm
        mode="tambah"
        onSimpan={simpan}
        onBatal={() => navigate('/admin/produk')}
        onLihatProduk={() => navigate('/admin/produk')}
      />
    </div>
  );
}