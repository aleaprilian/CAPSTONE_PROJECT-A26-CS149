import { Clock, ExternalLink, MapPin, Navigation, Store } from 'lucide-react';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

function Baris({ ikon: Ikon, judul, isi, aksi }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
        <Ikon className="h-5 w-5" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-slate-500">{judul}</p>
        <p className="text-[15px] font-semibold text-slate-900">{isi}</p>
      </div>
      {aksi}
    </div>
  );
}

const kelasAksi =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#2563EB] hover:bg-blue-50';

export default function InfoLokasiPage() {
  const { t } = useBahasa();

  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto max-w-[760px] text-center">
          <span className="mb-5 inline-flex rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
            {t('Tentang Kami', 'About Us')}
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[40px]">
            {t('Informasi & Lokasi Royal Thrift Store', 'Royal Thrift Store Info & Location')}
          </h1>
          <p className="mt-4 text-[15px] text-slate-500 md:text-[17px]">
            {t(
              'Kenali lebih dekat toko fisik dan kanal resmi layanan pelanggan kami.',
              'Learn more about our physical store and official customer service channels.',
            )}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 md:px-10">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <Store size={22} />
              </span>
              <h2 className="text-2xl font-bold text-slate-900">Royal Thrift Store</h2>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-500">
              {t(
                'Royal Thrift Store menghadirkan koleksi pakaian impor bekas (thrift) pilihan yang terkurasi untuk gaya kasual maupun harian, melayani pembelian langsung di toko maupun pemesanan online.',
                'Royal Thrift Store brings you curated imported thrift fashion for casual and everyday styles, serving both in-store visits and online orders.',
              )}
            </p>

            <div className="mt-6 space-y-3">
              <Baris
                ikon={MapPin}
                judul={t('Alamat Toko Fisik', 'Physical Store Address')}
                isi={KONTAK_TOKO.alamat}
                aksi={
                  <a href={KONTAK_TOKO.mapsUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    {t('Buka di Google Maps', 'Open in Google Maps')} <ExternalLink size={12} />
                  </a>
                }
              />
              <Baris
                ikon={Clock}
                judul={t('Jam Operasional', 'Operating Hours')}
                isi={t(KONTAK_TOKO.jamOperasional, 'Daily, 10:00 – 21:00 WIB')}
              />
              <Baris
                ikon={IkonWhatsApp}
                judul={t('WhatsApp Resmi', 'Official WhatsApp')}
                isi={KONTAK_TOKO.whatsappTampil}
                aksi={
                  <a href={KONTAK_TOKO.whatsappUrl} className={kelasAksi}>
                    {t('Chat Sekarang', 'Chat Now')}
                  </a>
                }
              />
              <Baris
                ikon={IkonInstagram}
                judul={t('Instagram Resmi', 'Official Instagram')}
                isi={KONTAK_TOKO.instagramNama}
                aksi={
                  <a href={KONTAK_TOKO.instagramUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    {t('Lihat Profil', 'View Profile')}
                  </a>
                }
              />
              <Baris
                ikon={IkonTelegram}
                judul={t('Asisten Bot Telegram (24/7)', '24/7 Telegram Assistant Bot')}
                isi={KONTAK_TOKO.telegramNama}
                aksi={
                  <a href={KONTAK_TOKO.telegramUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    {t('Buka Bot Telegram', 'Open Telegram Bot')} <ExternalLink size={12} />
                  </a>
                }
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
            <div
              className="relative flex min-h-[280px] flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-100"
              style={{
                backgroundImage:
                  'linear-gradient(#e2e8f0 1px, transparent 1px), linear-gradient(90deg, #e2e8f0 1px, transparent 1px)',
                backgroundSize: '44px 44px',
              }}
              role="img"
              aria-label={t(`Ilustrasi area toko di ${KONTAK_TOKO.alamat}`, `Store area illustration in ${KONTAK_TOKO.alamat}`)}
            >
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg">
                  <MapPin size={24} />
                </span>
                <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow">
                  Royal Thrift Store
                </span>
                <span className="text-xs text-slate-500">{t(`Area ${KONTAK_TOKO.alamat}`, `${KONTAK_TOKO.alamat} Area`)}</span>
              </div>
            </div>
            <a
              href={KONTAK_TOKO.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Navigation size={16} /> {t('Petunjuk Arah Google Maps', 'Google Maps Directions')}
            </a>
            <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-600">
              <strong className="text-slate-900">{t('Tip:', 'Tip:')}</strong>{' '}
              {t(
                'Cek ketersediaan ukuran terlebih dahulu di Katalog Pakaian sebelum berkunjung ke toko agar lebih hemat waktu.',
                'Check size availability in the Clothing Catalog before visiting the store to save time.',
              )}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}