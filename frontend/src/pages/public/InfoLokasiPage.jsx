import { Clock, ExternalLink, MapPin, Navigation, Store } from 'lucide-react';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../../components/ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';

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
  return (
    <>
      <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto max-w-[760px] text-center">
          <span className="mb-5 inline-flex rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
            Tentang Kami
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[40px]">
            Informasi & Lokasi Royal Thrift Store
          </h1>
          <p className="mt-4 text-[15px] text-slate-500 md:text-[17px]">
            Kenali lebih dekat toko fisik dan kanal resmi layanan pelanggan kami.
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
              Royal Thrift Store menghadirkan koleksi pakaian impor bekas (thrift) pilihan yang terkurasi untuk gaya
              kasual maupun harian, melayani pembelian langsung di toko maupun pemesanan online.
            </p>

            <div className="mt-6 space-y-3">
              <Baris
                ikon={MapPin}
                judul="Alamat Toko Fisik"
                isi={KONTAK_TOKO.alamat}
                aksi={
                  <a href={KONTAK_TOKO.mapsUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    Buka di Google Maps <ExternalLink size={12} />
                  </a>
                }
              />
              <Baris ikon={Clock} judul="Jam Operasional" isi={KONTAK_TOKO.jamOperasional} />
              <Baris
                ikon={IkonWhatsApp}
                judul="WhatsApp Resmi"
                isi={KONTAK_TOKO.whatsappTampil}
                aksi={
                  <a href={KONTAK_TOKO.whatsappUrl} className={kelasAksi}>
                    Chat Sekarang
                  </a>
                }
              />
              <Baris
                ikon={IkonInstagram}
                judul="Instagram Resmi"
                isi={KONTAK_TOKO.instagramNama}
                aksi={
                  <a href={KONTAK_TOKO.instagramUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    Lihat Profil
                  </a>
                }
              />
              <Baris
                ikon={IkonTelegram}
                judul="Asisten Bot Telegram (24/7)"
                isi={KONTAK_TOKO.telegramNama}
                aksi={
                  <a href={KONTAK_TOKO.telegramUrl} target="_blank" rel="noreferrer" className={kelasAksi}>
                    Buka Bot Telegram <ExternalLink size={12} />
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
              aria-label={`Ilustrasi area toko di ${KONTAK_TOKO.alamat}`}
            >
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg">
                  <MapPin size={24} />
                </span>
                <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow">
                  Royal Thrift Store
                </span>
                <span className="text-xs text-slate-500">Area {KONTAK_TOKO.alamat}</span>
              </div>
            </div>
            <a
              href={KONTAK_TOKO.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Navigation size={16} /> Petunjuk Arah Google Maps
            </a>
            <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-600">
              <strong className="text-slate-900">Tip:</strong> Cek ketersediaan ukuran terlebih dahulu di Katalog
              Pakaian sebelum berkunjung ke toko agar lebih hemat waktu.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}