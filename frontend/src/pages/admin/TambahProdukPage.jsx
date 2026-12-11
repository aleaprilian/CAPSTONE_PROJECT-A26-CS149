import { Link, useNavigate } from 'react-router-dom';
import ProductForm from '../../components/admin/ProductForm.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function TambahProdukPage() {
  const { tambah } = useProducts();
  const toast = useToast();
  const navigate = useNavigate();

  const simpan = async (nilai) => {
    const baru = await tambah(nilai);
    toast.sukses(`Produk "${baru.nama_produk}" berhasil ditambahkan.`);
    navigate('/admin/produk');
  };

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

      <ProductForm mode="tambah" onSimpan={simpan} onBatal={() => navigate('/admin/produk')} />
    </div>
  );
}