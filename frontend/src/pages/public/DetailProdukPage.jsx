import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Hash, Palette, Ruler, Shirt, Tag } from 'lucide-react';
import ProductCard from '../../components/public/ProductCard.jsx';
import StokPill from '../../components/public/StokPill.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { IkonInstagram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';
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
  const { t, isEn, labelKategori, labelUkuran, labelWarna } = useBahasa();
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
        <Spinner /> {t('Memuat detail produk...', 'Loading product details...')}
      </p>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-[480px] px-4 py-28 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('Produk tidak ditemukan', 'Product not found')}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {t(
            'Produk ini mungkin sudah terjual habis atau dihapus dari katalog.',
            'This product may have sold out or been removed from the catalog.',
          )}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {t('Kembali ke Katalog Pakaian', 'Back to Clothing Catalog')}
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
    [STATUS_STOK.TERSEDIA]: t(`Tersedia • ${item.stok_pcs} pcs`, `In Stock • ${item.stok_pcs} pcs`),
    [STATUS_STOK.MENIPIS]: t(
      `Stok Menipis • Tersisa ${item.stok_pcs} ${item.stok_pcs === 1 ? 'pc' : 'pcs'}`,
      `Low Stock • ${item.stok_pcs} ${item.stok_pcs === 1 ? 'pc' : 'pcs'} left`,
    ),
    [STATUS_STOK.HABIS]: t('Stok Habis', 'Out of Stock'),
  }[status];

  const namaKat = labelKategori(item.nama_kategori);
  const namaWarna = labelWarna(item.warna);
  const kode = kodeProduk(item);
  const pesanWa = encodeURIComponent(
    t(
      `Halo Royal Thrift Store, saya ingin menanyakan ${item.nama_produk} (${kode}, ${item.warna}, ukuran ${item.ukuran}).`,
      `Hello Royal Thrift Store, I would like to ask about ${item.nama_produk} (${kode}, ${namaWarna}, size ${labelUkuran(item.ukuran)}).`,
    ),
  );

  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pt-8 md:px-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline">
          <ArrowLeft size={15} /> {t('Kembali ke Katalog Pakaian', 'Back to Clothing Catalog')}
        </Link>
        <nav aria-label={t('Jejak halaman', 'Breadcrumb')} className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link to="/" className="hover:text-slate-800">
            {t('Katalog Pakaian', 'Clothing Catalog')}
          </Link>
          <span aria-hidden="true">/</span>
          <span>{namaKat}</span>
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
                <span className="text-sm font-medium text-slate-500">{namaKat}</span>
              </div>
            )}
            <StokPill stok={item.stok_pcs} className="absolute right-4 top-4" />
          </div>

          <div>
            <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              {t('Kategori:', 'Category:')} {namaKat}
            </span>
            <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[34px]">
              {item.nama_produk}
            </h1>

            <div className={`mt-4 rounded-xl border px-4 py-3 ${kotakStatus}`}>
              <p className="text-sm font-semibold">{judulStatus}</p>
              <p className="text-xs opacity-80">{t('Stok diperbarui secara real-time.', 'Stock is updated in real time.')}</p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Info ikon={Ruler} judul={t('Ukuran Tersedia', 'Available Sizes')}>
                <span className="flex flex-wrap items-center gap-1.5">
                  {ukuranTersedia.length > 0 ? (
                    ukuranTersedia.map((u) => (
                      <span key={u.id} className="rounded-md bg-slate-900 px-2 py-0.5 text-xs text-white">
                        {u.ukuran === 'Semua Ukuran' ? t('Semua', 'All') : u.ukuran}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">{t('Tidak ada', 'None')}</span>
                  )}
                </span>
                {ukuranTersedia.length > 0 && (
                  <p className="mt-1 text-xs font-normal text-slate-500">
                    {ukuranTersedia.map((u) => `${labelUkuran(u.ukuran)}: ${u.stok_pcs} pcs`).join(' • ')}
                  </p>
                )}
              </Info>
              <Info ikon={Palette} judul={t('Warna Utama', 'Primary Color')}>
                {namaWarna}
              </Info>
              <Info ikon={Tag} judul={t('Kondisi Pakaian', 'Condition')}>
                {t('Thrift Terkurasi', 'Curated Thrift')}
              </Info>
              <Info ikon={Hash} judul={t('Kode Produk', 'Product Code')}>
                {kodeProduk(item)}
              </Info>
            </div>

            <h2 className="mt-6 text-lg font-bold text-slate-900">{t('Deskripsi Singkat', 'Short Description')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {isEn
                ? `${item.nama_produk} in ${namaWarna.toLowerCase()} from our ${namaKat.toLowerCase()} collection, available in ${
                    item.ukuran === 'Semua Ukuran' ? 'free size (all sizes)' : `size ${item.ukuran}`
                  }. Every thrift item at Royal Thrift Store is curated before display. Please confirm the latest condition with our admin before purchasing.`
                : `${item.nama_produk} berwarna ${item.warna.toLowerCase()} dari kategori ${item.nama_kategori.toLowerCase()}, tersedia dalam ukuran ${
                    item.ukuran === 'Semua Ukuran' ? 'bebas (semua ukuran)' : item.ukuran
                  }. Setiap pakaian thrift di Royal Thrift Store dikurasi sebelum dipajang. Konfirmasi ke admin untuk kondisi terbaru sebelum membeli.`}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`${KONTAK_TOKO.whatsappUrl}?text=${pesanWa}`}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <IkonWhatsApp className="h-4 w-4" /> {t('Tanyakan / Pesan via WhatsApp', 'Inquire / Order via WhatsApp')}
              </a>
              <a
                href={KONTAK_TOKO.instagramUrl}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <IkonInstagram className="h-4 w-4" /> {t('Tanya via DM Instagram', 'Ask via Instagram DM')}
              </a>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              {t(
                'Sebutkan kode/nama produk & ukuran saat menghubungi admin untuk konfirmasi ketersediaan.',
                'Mention the product code/name & size when contacting our admin to confirm availability.',
              )}
            </p>
          </div>
        </div>
      </section>

      {serupa.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-28 md:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-[22px] font-bold text-slate-900 md:text-[26px]">
                {t('Koleksi Serupa yang Masih Tersedia', 'Similar Available Items')}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t('Pilihan lain yang cocok dipadukan dengan pakaian ini.', 'Other picks that pair well with this item.')}
              </p>
            </div>
            <Link to="/" className="text-sm font-semibold text-[#2563EB] hover:underline">
              {t('Lihat semua katalog', 'View full catalog')}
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