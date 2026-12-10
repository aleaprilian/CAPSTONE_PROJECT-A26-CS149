import { Link, useNavigate, useParams } from 'react-router-dom';
import ProductForm from '../../components/admin/ProductForm.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function UbahProdukPage() {
  const { id } = useParams();
  const { produk, memuat, galat, muat, ubah } = useProducts();
  const toast = useToast();
  const navigate = useNavigate();
  const item = produk.find((p) => String(p.id) === id);

  const simpan = async (nilai) => {
    const baru = await ubah(item.id, { ...nilai, foto_url: item.foto_url ?? null });
    toast.sukses(`Perubahan "${baru.nama_produk}" berhasil disimpan.`);
    navigate('/admin/produk');
  };

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <nav aria-label="Jejak halaman" className="text-xs text-slate-500">
        <Link to="/admin/produk" className="hover:text-slate-800">
          Produk
        </Link>{' '}
        / <span className="font-semibold text-slate-900">Ubah Produk</span>
      </nav>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Ubah Produk</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Perbarui data produk.</p>

      {memuat && (
        <p className="flex items-center gap-2 py-16 text-sm text-slate-500" role="status">
          <Spinner /> Memuat data produk...
        </p>
      )}

      {!memuat && galat && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          {galat}{' '}
          <button type="button" onClick={muat} className="font-semibold underline">
            Coba lagi
          </button>
        </div>
      )}

      {!memuat && !galat && !item && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="font-semibold text-slate-900">Produk tidak ditemukan</p>
          <p className="mt-1 text-sm text-slate-500">Produk ini mungkin sudah dihapus.</p>
          <Link
            to="/admin/produk"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Kembali ke daftar produk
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
          }}
          onSimpan={simpan}
          onBatal={() => navigate('/admin/produk')}
        />
      )}
    </div>
  );
}