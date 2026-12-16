import { Link, NavLink } from 'react-router-dom';
import { LayoutGrid, LogIn } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBahasa } from '../../i18n/index.js';

const tautan = [
  { to: '/', labelId: 'Katalog Pakaian', labelEn: 'Clothing Catalog', end: true },
  { to: '/cara-pemesanan', labelId: 'Cara Pemesanan', labelEn: 'How to Order' },
  { to: '/info-lokasi', labelId: 'Info & Lokasi Toko', labelEn: 'Store Info & Location' },
];

const kelasTautan = ({ isActive }) =>
  isActive ? 'font-semibold text-[#2563EB]' : 'text-slate-600 hover:text-slate-900';

export default function PublicNavbar() {
  const { sudahMasuk } = useAuth();
  const { t, bahasaPublik, ubahBahasaPublik } = useBahasa();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-3 px-4 md:gap-6 md:px-10">
        <Logo subjudul />

        <nav className="hidden items-center gap-8 text-sm font-medium lg:flex" aria-label={t('Menu utama', 'Main navigation')}>
          {tautan.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={kelasTautan}>
              {t(item.labelId, item.labelEn)}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div
            role="group"
            aria-label={t('Pilih bahasa tampilan', 'Choose display language')}
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => ubahBahasaPublik('id')}
              aria-pressed={bahasaPublik === 'id'}
              className={`h-8 rounded-lg px-2.5 transition-colors ${
                bahasaPublik === 'id' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => ubahBahasaPublik('en')}
              aria-pressed={bahasaPublik === 'en'}
              className={`h-8 rounded-lg px-2.5 transition-colors ${
                bahasaPublik === 'en' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>

          <Link
            to={sudahMasuk ? '/admin/produk' : '/masuk'}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white hover:bg-blue-700 sm:px-5"
          >
            {sudahMasuk ? <LayoutGrid size={16} /> : <LogIn size={16} />}
            <span>{sudahMasuk ? t('Buka Dashboard', 'Open Dashboard') : t('Masuk', 'Sign In')}</span>
          </Link>
        </div>
      </div>

      {/* Menu untuk layar kecil */}
      <nav
        className="flex gap-6 overflow-x-auto border-t border-slate-100 px-4 py-2.5 text-sm font-medium lg:hidden"
        aria-label={t('Menu halaman', 'Page navigation')}
      >
        {tautan.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={`${kelasTautan} whitespace-nowrap`}>
            {t(item.labelId, item.labelEn)}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}