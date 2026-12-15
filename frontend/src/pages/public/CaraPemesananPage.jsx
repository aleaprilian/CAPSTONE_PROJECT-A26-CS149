import { Link } from 'react-router-dom';
import { Banknote, Landmark, MessageCircle, QrCode, Search, Store, Truck, Wallet } from 'lucide-react';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

function buatKonten(t) {
  return {
    langkah: [
      {
        ikon: Search,
        judul: t('Cek Ketersediaan Stok & Ukuran', 'Check Real-Time Stock & Size'),
        isi: t(
          `Cari pakaian yang diinginkan melalui halaman Katalog Pakaian, widget Asisten di pojok kanan bawah, atau Bot Telegram (${KONTAK_TOKO.telegramNama}) yang aktif 24/7.`,
          `Browse available items on the Clothing Catalog page, via the Assistant widget at the bottom-right corner, or our 24/7 Telegram Bot (${KONTAK_TOKO.telegramNama}).`,
        ),
      },
      {
        ikon: MessageCircle,
        judul: t('Konfirmasi Melalui Admin Toko', 'Confirm With Store Admin'),
        isi: t(
          `Hubungi admin melalui WhatsApp (${KONTAK_TOKO.whatsappTampil}) atau Direct Message Instagram (${KONTAK_TOKO.instagramNama}) dengan menyebutkan nama pakaian dan ukuran pilihanmu.`,
          `Contact our admin via WhatsApp (${KONTAK_TOKO.whatsappTampil}) or Instagram Direct Message (${KONTAK_TOKO.instagramNama}) and mention the item name and preferred size.`,
        ),
      },
      {
        ikon: Wallet,
        judul: t('Pembayaran & Pengambilan / Pengiriman', 'Payment & Pickup / Delivery'),
        isi: t(
          'Lakukan pembayaran secara tunai di toko, transfer bank, atau QRIS setelah dikonfirmasi admin. Produk dapat diambil langsung di toko atau dikirim ke alamatmu.',
          'Pay in cash at the store, via bank transfer, or QRIS after admin confirmation. Items can be picked up in-store or shipped directly to your address.',
        ),
      },
    ],
    pembayaran: [
      { ikon: Banknote, judul: t('Tunai di Toko', 'Cash in Store'), isi: t('Bayar langsung saat mengambil pakaian.', 'Pay directly when picking up your items.') },
      { ikon: Landmark, judul: t('Transfer Bank', 'Bank Transfer'), isi: t('Detail rekening diberikan oleh admin setelah konfirmasi.', 'Bank account details are provided by admin upon confirmation.') },
      { ikon: QrCode, judul: 'QRIS', isi: t('Kode QRIS dikirim admin saat konfirmasi pesanan.', 'QRIS code is sent by admin when confirming your order.') },
    ],
    penerimaan: [
      { ikon: Store, judul: t('Ambil Langsung di Toko', 'In-Store Pickup'), isi: t('Datang ke toko sesuai jam operasional.', 'Visit the store during operating hours.') },
      { ikon: Truck, judul: t('Pengiriman Kurir ke Luar Kota', 'Courier Delivery'), isi: t('Dikirim ke alamatmu setelah pembayaran dikonfirmasi.', 'Shipped to your address once payment is confirmed.') },
    ],
    faq: [
      {
        q: t('Apakah stok di katalog selalu akurat?', 'Is the stock shown in the catalog always accurate?'),
        a: t(
          'Stok diperbarui otomatis setiap penjualan dicatat. Tetap konfirmasi ke admin sebelum membayar agar ketersediaan terbaru terjamin.',
          'Stock updates automatically whenever a sale is recorded. Still confirm with our admin before paying to ensure latest availability.',
        ),
      },
      {
        q: t('Apakah produk thrift tersedia lebih dari satu ukuran?', 'Are thrift items available in more than one size?'),
        a: t(
          'Beberapa model tersedia dalam lebih dari satu ukuran atau jumlah. Lihat keterangan ukuran dan sisa stok pada kartu katalog.',
          'Some styles are available in multiple sizes or quantities. Check the size badge and remaining units on each catalog card.',
        ),
      },
      {
        q: t('Bagaimana jika stok yang dicari sedang habis?', 'What if the item I want is out of stock?'),
        a: t(
          'Tanyakan ke Asisten atau admin untuk koleksi serupa, dan pantau katalog karena koleksi baru ditambahkan secara berkala.',
          'Ask our Assistant or store admin for similar items, and keep an eye on the catalog as new arrivals are added regularly.',
        ),
      },
    ],
  };
}

function BarisInfo({ ikon: Ikon, judul, isi }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
        <Ikon size={18} />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-900">{judul}</p>
        <p className="text-sm text-slate-500">{isi}</p>
      </div>
    </li>
  );
}

export default function CaraPemesananPage() {
  const { t } = useBahasa();
  const { langkah, pembayaran, penerimaan, faq } = buatKonten(t);

  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto max-w-[760px] text-center">
          <span className="mb-5 inline-flex rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
            {t('Panduan Belanja', 'Shopping Guide')}
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[40px]">
            {t('Cara Pemesanan di Royal Thrift Store', 'How to Order at Royal Thrift Store')}
          </h1>
          <p className="mt-4 text-[15px] text-slate-500 md:text-[17px]">
            {t(
              'Belanja koleksi thrift pilihan secara praktis tanpa perlu membuat akun.',
              'Shop curated thrift fashion effortlessly without needing to create an account.',
            )}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-8 md:px-10" aria-label={t('Langkah pemesanan', 'Ordering steps')}>
        <ol className="grid gap-5 md:grid-cols-3">
          {langkah.map((l, i) => (
            <li key={l.judul} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                  <l.ikon size={22} />
                </span>
                <span className="text-sm font-semibold text-slate-500">{t(`Langkah ${i + 1}`, `Step ${i + 1}`)}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">{l.judul}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{l.isi}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-8 md:px-10">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <h2 className="text-xl font-bold text-slate-900">{t('Metode Pembayaran & Pengiriman', 'Payment & Delivery Methods')}</h2>
            <h3 className="mt-5 text-sm font-semibold text-slate-500">{t('Pembayaran', 'Payment')}</h3>
            <ul className="mt-3 space-y-4">
              {pembayaran.map((p) => (
                <BarisInfo key={p.judul} {...p} />
              ))}
            </ul>
            <div className="my-6 border-t border-slate-100" />
            <h3 className="text-sm font-semibold text-slate-500">{t('Penerimaan barang', 'Order Fulfillment')}</h3>
            <ul className="mt-3 space-y-4">
              {penerimaan.map((p) => (
                <BarisInfo key={p.judul} {...p} />
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <h2 className="text-xl font-bold text-slate-900">{t('Pertanyaan Umum (FAQ)', 'Frequently Asked Questions (FAQ)')}</h2>
            <dl className="mt-5 space-y-4">
              {faq.map((f) => (
                <div key={f.q} className="rounded-xl bg-slate-50 p-4">
                  <dt className="text-sm font-semibold text-slate-900">{f.q}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pb-24 pt-8 md:px-10">
        <div className="rounded-3xl bg-[#0F172A] px-6 py-12 text-center">
          <h2 className="text-2xl font-bold text-white md:text-[28px]">{t('Siap menemukan pakaian favoritmu?', 'Ready to find your next favorite outfit?')}</h2>
          <p className="mt-2 text-sm text-slate-300">{t('Mulai dari katalog, atau langsung hubungi admin toko.', 'Start browsing the catalog, or reach out to our store admin directly.')}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('Lihat Katalog Pakaian', 'Browse Clothing Catalog')}
            </Link>
            <a
              href={KONTAK_TOKO.whatsappUrl}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-6 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              <IkonWhatsApp className="h-4 w-4" /> {t('Hubungi WhatsApp', 'Contact WhatsApp')}
            </a>
            <a
              href={KONTAK_TOKO.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-500 px-6 text-sm font-semibold text-white hover:bg-white/10"
            >
              <IkonInstagram className="h-4 w-4" /> {t('Kunjungi Instagram', 'Visit Instagram')}
            </a>
            <a
              href={KONTAK_TOKO.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-sky-500 px-6 text-sm font-semibold text-white hover:bg-sky-600"
            >
              <IkonTelegram className="h-4 w-4" /> {t('Bot Telegram', 'Telegram Bot')}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}