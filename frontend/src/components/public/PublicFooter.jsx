import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

export default function PublicFooter() {
  const { t } = useBahasa();

  return (
    <footer className="bg-[#0F172A] text-slate-300">
      <div className="mx-auto max-w-[1440px] px-4 pb-8 pt-12 md:px-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          <div>
            <Logo terang ukuran="text-[24px]" />
            <p className="mt-2 text-sm font-semibold text-white">Royal Thrift Store</p>
            <p className="mt-2 max-w-[320px] text-sm leading-relaxed text-slate-400">
              {t(
                'Thrift pakaian pilihan dengan stok yang selalu dipantau agar kamu tahu ukuran mana yang masih tersedia.',
                'Curated thrift fashion with real-time stock tracking so you always know which sizes are available.',
              )}
            </p>
          </div>
          <div>
            <p className="mb-4 text-sm font-semibold text-white">{t('Hubungi Kami', 'Contact Us')}</p>
            <ul className="space-y-3 text-sm">
              <li>
                <a href={KONTAK_TOKO.whatsappUrl} className="inline-flex items-center gap-2.5 hover:text-white">
                  <IkonWhatsApp className="h-4 w-4 text-emerald-400" />
                  WhatsApp {KONTAK_TOKO.whatsappTampil}
                </a>
              </li>
              <li>
                <a href={KONTAK_TOKO.instagramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 hover:text-white">
                  <IkonInstagram className="h-4 w-4 text-pink-400" />
                  Instagram {KONTAK_TOKO.instagramNama}
                </a>
              </li>
              <li>
                <a href={KONTAK_TOKO.telegramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 hover:text-white">
                  <IkonTelegram className="h-4 w-4 text-sky-400" />
                  {t('Bot Telegram', 'Telegram Bot')} {KONTAK_TOKO.telegramNama}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="mb-4 text-sm font-semibold text-white">{t('Lokasi Toko', 'Store Location')}</p>
            <Link to="/info-lokasi" className="inline-flex items-center gap-2.5 text-sm hover:text-white">
              <MapPin size={16} className="text-blue-400" />
              {KONTAK_TOKO.alamat}
            </Link>
            <p className="mt-3 text-sm text-slate-400">
              {t(
                'Kunjungi toko untuk mencoba langsung koleksi pilihan kami.',
                'Visit our store to try on our curated collection in person.',
              )}
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-slate-700 pt-6 text-center text-xs text-slate-400 md:text-left">
          {t('© 2026 RoyalStore • Katalog Stok Real-Time', '© 2026 RoyalStore • Real-Time Stock Catalog')}
        </div>
      </div>
    </footer>
  );
}