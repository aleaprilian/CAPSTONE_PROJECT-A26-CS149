import { Link } from 'react-router-dom';
import { Banknote, Landmark, MessageCircle, QrCode, Search, Store, Truck, Wallet } from 'lucide-react';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';

const langkah = [
  {
    ikon: Search,
    judul: 'Cek Ketersediaan Stok & Ukuran',
    isi: `Cari pakaian yang diinginkan melalui halaman Katalog Pakaian, widget Asisten di pojok kanan bawah, atau Bot Telegram (${KONTAK_TOKO.telegramNama}) yang aktif 24/7.`,
  },
  {
    ikon: MessageCircle,
    judul: 'Konfirmasi Melalui Admin Toko',
    isi: `Hubungi admin melalui WhatsApp (${KONTAK_TOKO.whatsappTampil}) atau Direct Message Instagram (${KONTAK_TOKO.instagramNama}) dengan menyebutkan nama pakaian dan ukuran pilihanmu.`,
  },
  {
    ikon: Wallet,
    judul: 'Pembayaran & Pengambilan / Pengiriman',
    isi: 'Lakukan pembayaran secara tunai di toko, transfer bank, atau QRIS setelah dikonfirmasi admin. Produk dapat diambil langsung di toko atau dikirim ke alamatmu.',
  },
];

const pembayaran = [
  { ikon: Banknote, judul: 'Tunai di Toko', isi: 'Bayar langsung saat mengambil pakaian.' },
  { ikon: Landmark, judul: 'Transfer Bank', isi: 'Detail rekening diberikan oleh admin setelah konfirmasi.' },
  { ikon: QrCode, judul: 'QRIS', isi: 'Kode QRIS dikirim admin saat konfirmasi pesanan.' },
];

const penerimaan = [
  { ikon: Store, judul: 'Ambil Langsung di Toko', isi: 'Datang ke toko sesuai jam operasional.' },
  { ikon: Truck, judul: 'Pengiriman Kurir ke Luar Kota', isi: 'Dikirim ke alamatmu setelah pembayaran dikonfirmasi.' },
];

const faq = [
  {
    q: 'Apakah stok di katalog selalu akurat?',
    a: 'Stok diperbarui otomatis setiap penjualan dicatat. Tetap konfirmasi ke admin sebelum membayar agar ketersediaan terbaru terjamin.',
  },
  {
    q: 'Apakah produk thrift tersedia lebih dari satu ukuran?',
    a: 'Beberapa model tersedia dalam lebih dari satu ukuran atau jumlah. Lihat keterangan ukuran dan sisa stok pada kartu katalog.',
  },
  {
    q: 'Bagaimana jika stok yang dicari sedang habis?',
    a: 'Tanyakan ke Asisten atau admin untuk koleksi serupa, dan pantau katalog karena koleksi baru ditambahkan secara berkala.',
  },
];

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
  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto max-w-[760px] text-center">
          <span className="mb-5 inline-flex rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
            Panduan Belanja
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[40px]">
            Cara Pemesanan di Royal Thrift Store
          </h1>
          <p className="mt-4 text-[15px] text-slate-500 md:text-[17px]">
            Belanja koleksi thrift pilihan secara praktis tanpa perlu membuat akun.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-8 md:px-10" aria-label="Langkah pemesanan">
        <ol className="grid gap-5 md:grid-cols-3">
          {langkah.map((l, i) => (
            <li key={l.judul} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                  <l.ikon size={22} />
                </span>
                <span className="text-sm font-semibold text-slate-500">Langkah {i + 1}</span>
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
            <h2 className="text-xl font-bold text-slate-900">Metode Pembayaran & Pengiriman</h2>
            <h3 className="mt-5 text-sm font-semibold text-slate-500">Pembayaran</h3>
            <ul className="mt-3 space-y-4">
              {pembayaran.map((p) => (
                <BarisInfo key={p.judul} {...p} />
              ))}
            </ul>
            <div className="my-6 border-t border-slate-100" />
            <h3 className="text-sm font-semibold text-slate-500">Penerimaan barang</h3>
            <ul className="mt-3 space-y-4">
              {penerimaan.map((p) => (
                <BarisInfo key={p.judul} {...p} />
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <h2 className="text-xl font-bold text-slate-900">Pertanyaan Umum (FAQ)</h2>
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
          <h2 className="text-2xl font-bold text-white md:text-[28px]">Siap menemukan pakaian favoritmu?</h2>
          <p className="mt-2 text-sm text-slate-300">Mulai dari katalog, atau langsung hubungi admin toko.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Lihat Katalog Pakaian
            </Link>
            <a
              href={KONTAK_TOKO.whatsappUrl}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-6 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              <IkonWhatsApp className="h-4 w-4" /> Hubungi WhatsApp
            </a>
            <a
              href={KONTAK_TOKO.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-500 px-6 text-sm font-semibold text-white hover:bg-white/10"
            >
              <IkonInstagram className="h-4 w-4" /> Kunjungi Instagram
            </a>
            <a
              href={KONTAK_TOKO.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-sky-500 px-6 text-sm font-semibold text-white hover:bg-sky-600"
            >
              <IkonTelegram className="h-4 w-4" /> Bot Telegram
            </a>
          </div>
        </div>
      </section>
    </>
  );
}