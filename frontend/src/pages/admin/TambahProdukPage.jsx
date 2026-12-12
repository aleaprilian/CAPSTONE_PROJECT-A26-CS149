import { Link, useNavigate } from 'react-router-dom';
import ProductForm from '../../components/admin/ProductForm.jsx';
import { useProducts } from '../../context/ProductContext.jsx';

export default function TambahProdukPage() {
  const { tambah } = useProducts();
  const navigate = useNavigate();

  // Pesan berhasil ditampilkan oleh popup di dalam ProductForm.
  const simpan = (nilai) => tambah(nilai);

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <nav aria-label="Jejak halaman" className="text-xs text-slate-500">
        <Link to="/admin/produk" className="hover:text-slate-800">
          Produk
        </Link>{' '}
        / <span className="font-semibold text-slate-900">Tambah Produk</span>
      </nav>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Tambah Produk</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Unggah foto pakaian agar kategori dan warna terisi otomatis oleh AI.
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