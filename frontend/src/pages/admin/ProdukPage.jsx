import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import ProductToolbar from '../../components/admin/ProductToolbar.jsx';
import ProductTable from '../../components/admin/ProductTable.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { kodeProduk } from '../../utils/format.js';
import { getBatasMenipis, getStatusStok } from '../../utils/stock.js';

const JUMLAH_PER_HALAMAN = 8;
const FILTER_AWAL = { cari: '', kategori: 'semua', ukuran: 'semua', status: 'semua', urut: 'stok-asc' };

function urutkan(daftar, urut) {
  const hasil = [...daftar];
  const cmpNama = (a, b) => a.nama_produk.localeCompare(b.nama_produk, 'id');
  switch (urut) {
    case 'stok-desc':
      return hasil.sort((a, b) => b.stok_pcs - a.stok_pcs || cmpNama(a, b));
    case 'nama-asc':
      return hasil.sort(cmpNama);
    case 'terbaru':
      return hasil.sort((a, b) => b.id - a.id);
    case 'stok-asc':
    default:
      return hasil.sort((a, b) => a.stok_pcs - b.stok_pcs || cmpNama(a, b));
  }
}

export default function ProdukPage() {
  const { produk, memuat, galat, muat, hapus } = useProducts();
  const toast = useToast();
  const { t, labelKategori, labelUkuran, labelWarna } = useBahasa();
  const navigate = useNavigate();

  const [params] = useSearchParams();
  const statusDariTautan = ['habis', 'menipis'].includes(params.get('status')) ? params.get('status') : 'semua';
  const [filter, setFilter] = useState({ ...FILTER_AWAL, status: statusDariTautan });
  const [halaman, setHalaman] = useState(1);
  const [target, setTarget] = useState(null);
  const [menghapus, setMenghapus] = useState(false);
  const [galatHapus, setGalatHapus] = useState('');

  // Tautan "Lihat semua di Produk" dari notifikasi membawa ?status=habis atau ?status=menipis.
  useEffect(() => {
    setFilter((f) => ({ ...f, status: statusDariTautan }));
    setHalaman(1);
  }, [statusDariTautan]);

  const opsiKategori = useMemo(
    () => [
      { value: 'semua', label: t('Semua', 'All') },
      ...KATEGORI_MASTER.map((k) => ({ value: k.nama_kategori, label: labelKategori(k.nama_kategori) })),
    ],
    [t, labelKategori],
  );
  const opsiUkuran = useMemo(
    () => [
      { value: 'semua', label: t('Semua', 'All') },
      ...UKURAN_OPSI.map((u) => ({ value: u, label: labelUkuran(u) })),
    ],
    [t, labelUkuran],
  );

  const hasilFilter = useMemo(() => {
    const kata = filter.cari.trim().toLowerCase();
    const disaring = produk.filter((p) => {
      if (
        kata &&
        !p.nama_produk.toLowerCase().includes(kata) &&
        !kodeProduk(p).toLowerCase().includes(kata)
      ) {
        return false;
      }
      if (filter.kategori !== 'semua' && p.nama_kategori !== filter.kategori) return false;
      if (filter.ukuran !== 'semua' && p.ukuran !== filter.ukuran) return false;
      if (filter.status !== 'semua' && getStatusStok(p.stok_pcs) !== filter.status) return false;
      return true;
    });
    return urutkan(disaring, filter.urut);
  }, [produk, filter]);

  const total = hasilFilter.length;
  const totalHalaman = Math.ceil(total / JUMLAH_PER_HALAMAN);
  const halamanAktif = Math.min(halaman, Math.max(totalHalaman, 1));
  const awal = (halamanAktif - 1) * JUMLAH_PER_HALAMAN;
  const tampil = hasilFilter.slice(awal, awal + JUMLAH_PER_HALAMAN);

  const ubahFilter = (kunci, nilai) => {
    setFilter((f) => ({ ...f, [kunci]: nilai }));
    setHalaman(1);
  };

  const tutupDialog = () => {
    if (menghapus) return;
    setTarget(null);
    setGalatHapus('');
  };

  const konfirmasiHapus = async () => {
    setMenghapus(true);
    setGalatHapus('');
    try {
      await hapus(target.id);
      toast.sukses(t(`Produk "${target.nama_produk}" berhasil dihapus.`, `Product "${target.nama_produk}" deleted successfully.`));
      setTarget(null);
    } catch (err) {
      setGalatHapus(err.message);
      toast.gagal(err.message);
    } finally {
      setMenghapus(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{t('Produk', 'Products')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('Daftar semua produk beserta jumlah stok per ukuran', 'All products and their stock quantities per size')}
          </p>
        </div>
        <Link
          to="/admin/produk/tambah"
          className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <Plus size={16} strokeWidth={2.2} />
          {t('Tambah Produk', 'Add Product')}
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <ProductToolbar filter={filter} opsiKategori={opsiKategori} opsiUkuran={opsiUkuran} onUbah={ubahFilter} />

        <div className="mt-5 min-h-[200px]">
          {memuat && (
            <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status">
              <Spinner /> {t('Memuat data produk...', 'Loading products...')}
            </p>
          )}

          {!memuat && galat && (
            <div role="alert" className="py-16 text-center">
              <p className="text-sm text-red-600">{galat}</p>
              <button
                type="button"
                onClick={muat}
                className="mt-4 h-10 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('Coba lagi', 'Try again')}
              </button>
            </div>
          )}

          {!memuat && !galat && total === 0 && (
            <p className="py-16 text-center text-sm text-slate-500">
              {produk.length === 0
                ? t('Belum ada produk. Klik Tambah Produk untuk memulai.', 'No products yet. Click Add Product to get started.')
                : t('Produk tidak ditemukan.', 'No matching products found.')}
            </p>
          )}

          {!memuat && !galat && total > 0 && (
            <ProductTable
              produk={tampil}
              onUbah={(p) => navigate(`/admin/produk/${p.id}/ubah`)}
              onHapus={(p) => {
                setGalatHapus('');
                setTarget(p);
              }}
            />
          )}
        </div>

        {!memuat && !galat && total > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500" aria-live="polite">
              {t(
                `Menampilkan ${awal + 1} sampai ${awal + tampil.length} dari ${total} produk`,
                `Showing ${awal + 1} to ${awal + tampil.length} of ${total} products`,
              )}
            </p>
            <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
          </div>
        )}
      </section>

      <p className="mt-3 text-xs text-slate-400">
        {t(
          `Status stok otomatis: Habis = 0 pcs, Menipis = 1 sampai ${getBatasMenipis()} pcs, Tersedia = lebih dari ${getBatasMenipis()} pcs (ambang batas dapat diubah di Pengaturan).`,
          `Automatic stock status: Out of Stock = 0 pcs, Low Stock = 1 to ${getBatasMenipis()} pcs, In Stock = more than ${getBatasMenipis()} pcs (threshold can be changed in Settings).`,
        )}
      </p>

      <ConfirmDialog
        buka={Boolean(target)}
        ikon={Trash2}
        nadaTombol="danger"
        judul={t('Hapus Produk?', 'Delete Product?')}
        deskripsi={
          target
            ? t(
                `"${target.nama_produk}" (${target.warna}, ${target.ukuran}) akan dihapus dari daftar stok dan katalog pelanggan. Tindakan ini tidak dapat dibatalkan.`,
                `"${target.nama_produk}" (${labelWarna(target.warna)}, ${labelUkuran(target.ukuran)}) will be removed from inventory and the public catalog. This action cannot be undone.`,
              )
            : ''
        }
        labelKonfirmasi={t('Ya, Hapus', 'Yes, Delete')}
        labelMemproses={t('Menghapus...', 'Deleting...')}
        memproses={menghapus}
        galat={galatHapus}
        onKonfirmasi={konfirmasiHapus}
        onBatal={tutupDialog}
      />
    </div>
  );
}