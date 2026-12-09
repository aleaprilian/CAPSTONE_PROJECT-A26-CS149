import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Hash, Palette, Ruler, Shirt, Tag } from 'lucide-react';
import ProductCard from '../../components/public/ProductCard.jsx';
import StokPill from '../../components/public/StokPill.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { IkonInstagram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';
import { kodeProduk } from '../../utils/format.js';

function Info({ ikon: Ikon, judul, children }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
        <Ikon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{judul}</p>
        <div className="mt-0.5 text-[15px] font-semibold text-slate-900">{children}</div>
      </div>
    </div>
  );
}

export default function DetailProdukPage() {
  const { id } = useParams();
  const { produk, memuat } = useProducts();
  const item = produk.find((p) => String(p.id) === id);

  // Ukuran lain dari model yang sama (nama dan warna sama) agar pelanggan melihat semua ukuran yang masih ada.
  const ukuranTersedia = useMemo(() => {
    if (!item) return [];
    return produk
      .filter((p) => p.nama_produk === item.nama_produk && p.warna === item.warna && p.stok_pcs > 0)
      .sort((a, b) => a.ukuran.localeCompare(b.ukuran));
  }, [produk, item]);

  const serupa = useMemo(() => {
    if (!item) return [];
    return produk
      .filter((p) => p.id !== item.id && p.stok_pcs > 0)
      .sort((a, b) => Number(b.category_id === item.category_id) - Number(a.category_id === item.category_id) || b.id - a.id)
      .slice(0, 4);
  }, [produk, item]);

  if (memuat) {
    return (
      <p className="flex items-center justify-center gap-2 px-4 py-32 text-sm text-slate-500" role="status">
        <Spinner /> Memuat detail produk...
      </p>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-[480px] px-4 py-28 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Produk tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-500">Produk ini mungkin sudah terjual habis atau dihapus dari katalog.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Kembali ke Katalog Pakaian
        </Link>
      </div>
    );
  }

  const status = getStatusStok(item.stok_pcs);
  const kotakStatus = {
    [STATUS_STOK.TERSEDIA]: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    [STATUS_STOK.MENIPIS]: 'border-amber-200 bg-amber-50 text-amber-900',
    [STATUS_STOK.HABIS]: 'border-red-200 bg-red-50 text-red-900',
  }[status];
  const judulStatus = {
    [STATUS_STOK.TERSEDIA]: `Tersedia • ${item.stok_pcs} pcs`,
    [STATUS_STOK.MENIPIS]: `Stok Menipis • Tersisa ${item.stok_pcs} ${item.stok_pcs === 1 ? 'pc' : 'pcs'}`,
    [STATUS_STOK.HABIS]: 'Stok Habis',
  }[status];

  const pesanWa = encodeURIComponent(
    `Halo Royal Thrift Store, saya ingin menanyakan ${item.nama_produk} (${item.warna}, ukuran ${item.ukuran}).`,
  );

  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pt-8 md:px-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline">
          <ArrowLeft size={15} /> Kembali ke Katalog Pakaian
        </Link>
        <nav aria-label="Jejak halaman" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link to="/" className="hover:text-slate-800">
            Katalog Pakaian
          </Link>
          <span aria-hidden="true">/</span>
          <span>{item.nama_kategori}</span>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-slate-900">{item.nama_produk}</span>
        </nav>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-8 md:px-10">
        <div className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-5 md:p-8 lg:grid-cols-2">
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400 lg:aspect-auto lg:min-h-[420px]">
            {item.foto_url ? (
              <img src={item.foto_url} alt={item.nama_produk} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Shirt size={72} strokeWidth={1.3} />
                <span className="text-sm font-medium text-slate-500">{item.nama_kategori}</span>
              </div>
            )}
            <StokPill stok={item.stok_pcs} className="absolute right-4 top-4" />
          </div>

          <div>
            <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              Kategori: {item.nama_kategori}
            </span>
            <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[34px]">
              {item.nama_produk}
            </h1>

            <div className={`mt-4 rounded-xl border px-4 py-3 ${kotakStatus}`}>
              <p className="text-sm font-semibold">{judulStatus}</p>
              <p className="text-xs opacity-80">Stok diperbarui secara real-time.</p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Info ikon={Ruler} judul="Ukuran Tersedia">
                <span className="flex flex-wrap items-center gap-1.5">
                  {ukuranTersedia.length > 0 ? (
                    ukuranTersedia.map((u) => (
                      <span key={u.id} className="rounded-md bg-slate-900 px-2 py-0.5 text-xs text-white">
                        {u.ukuran === 'Semua Ukuran' ? 'Semua' : u.ukuran}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">Tidak ada</span>
                  )}
                </span>
                {ukuranTersedia.length > 0 && (
                  <p className="mt-1 text-xs font-normal text-slate-500">
                    {ukuranTersedia.map((u) => `${u.ukuran}: ${u.stok_pcs} pcs`).join(' • ')}
                  </p>
                )}
              </Info>
              <Info ikon={Palette} judul="Warna Utama">
                {item.warna}
              </Info>
              <Info ikon={Tag} judul="Kondisi Pakaian">
                Thrift Terkurasi
              </Info>
              <Info ikon={Hash} judul="Kode Produk">
                {kodeProduk(item)}
              </Info>
            </div>

            <h2 className="mt-6 text-lg font-bold text-slate-900">Deskripsi Singkat</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {item.nama_produk} berwarna {item.warna.toLowerCase()} dari kategori {item.nama_kategori.toLowerCase()},
              tersedia dalam ukuran {item.ukuran === 'Semua Ukuran' ? 'bebas (semua ukuran)' : item.ukuran}. Setiap
              pakaian thrift di Royal Thrift Store dikurasi sebelum dipajang. Konfirmasi ke admin untuk kondisi
              terbaru sebelum membeli.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`${KONTAK_TOKO.whatsappUrl}?text=${pesanWa}`}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <IkonWhatsApp className="h-4 w-4" /> Tanyakan / Pesan via WhatsApp
              </a>
              <a
                href={KONTAK_TOKO.instagramUrl}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <IkonInstagram className="h-4 w-4" /> Tanya via DM Instagram
              </a>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Sebutkan nama produk & ukuran saat menghubungi admin untuk konfirmasi ketersediaan.
            </p>
          </div>
        </div>
      </section>

      {serupa.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-28 md:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-[22px] font-bold text-slate-900 md:text-[26px]">Koleksi Serupa yang Masih Tersedia</h2>
              <p className="mt-1 text-sm text-slate-500">Pilihan lain yang cocok dipadukan dengan pakaian ini.</p>
            </div>
            <Link to="/" className="text-sm font-semibold text-[#2563EB] hover:underline">
              Lihat semua katalog
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {serupa.map((p) => (
              <ProductCard key={p.id} produk={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}