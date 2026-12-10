import { useState } from 'react';
import FormPenjualan from '../../components/admin/FormPenjualan.jsx';
import RiwayatMutasi from '../../components/admin/RiwayatMutasi.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { bacaRiwayat, tambahRiwayat } from '../../services/transaksiMock.js';

export default function TransaksiPage() {
  const { produk, memuat, galat, muat, ubah } = useProducts();
  const toast = useToast();
  const [riwayat, setRiwayat] = useState(bacaRiwayat);

  // Stok dikurangi dulu; riwayat hanya dicatat jika pengurangan stok berhasil.
  const simpanPenjualan = async ({ produk: item, jumlah, kanal }) => {
    try {
      await ubah(item.id, { ...item, stok_pcs: item.stok_pcs - jumlah });
      const entri = tambahRiwayat({
        produkId: item.id,
        nama: item.nama_produk,
        kategori: item.nama_kategori,
        warna: item.warna,
        ukuran: item.ukuran,
        jenis: 'Keluar',
        jumlah,
        kanal,
      });
      setRiwayat((daftar) => [entri, ...daftar]);
      toast.sukses(`Penjualan ${jumlah} pcs "${item.nama_produk}" berhasil disimpan.`);
      return true;
    } catch (e) {
      toast.gagal(e.message);
      return false;
    }
  };

  // Data contoh hanya menyimpan produkId, jadi nama dan kategorinya diambil dari data produk.
  const mutasi = riwayat
    .map((m) => {
      const p = produk.find((x) => x.id === m.produkId);
      return {
        ...m,
        nama: m.nama ?? p?.nama_produk,
        kategori: m.kategori ?? p?.nama_kategori,
        warna: m.warna ?? p?.warna,
        foto: p?.foto_url ?? null,
        stokKini: p ? p.stok_pcs : null,
      };
    })
    .filter((m) => m.nama);

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Transaksi</h1>
      <p className="mt-1 text-sm text-slate-500">Catat penjualan dan lihat riwayat stok masuk dan keluar.</p>

      {memuat && (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Spinner /> Memuat data transaksi...
        </p>
      )}

      {!memuat && galat && (
        <div role="alert" className="py-24 text-center">
          <p className="text-sm text-red-600">{galat}</p>
          <button
            type="button"
            onClick={muat}
            className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Coba lagi
          </button>
        </div>
      )}

      {!memuat && !galat && (
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[400px_minmax(0,1fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="mb-5 text-xl font-bold">Catat Penjualan</h2>
            <FormPenjualan produk={produk} onSimpan={simpanPenjualan} />
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <RiwayatMutasi mutasi={mutasi} />
          </section>
        </div>
      )}
    </div>
  );
}