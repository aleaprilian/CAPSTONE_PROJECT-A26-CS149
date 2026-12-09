import { Link, NavLink } from 'react-router-dom';
import { LayoutGrid, LogIn } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const tautan = [
  { to: '/', label: 'Katalog Pakaian', end: true },
  { to: '/cara-pemesanan', label: 'Cara Pemesanan' },
  { to: '/info-lokasi', label: 'Info & Lokasi Toko' },
];

const kelasTautan = ({ isActive }) =>
  isActive ? 'font-semibold text-[#2563EB]' : 'text-slate-600 hover:text-slate-900';

export default function PublicNavbar() {
  const { sudahMasuk } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-6 px-4 md:px-10">
        <Logo subjudul />

        <nav className="hidden items-center gap-8 text-sm font-medium lg:flex" aria-label="Menu utama">
          {tautan.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={kelasTautan}>
              {t.label}
            </NavLink>
          ))}
        </nav>

        <Link
          to={sudahMasuk ? '/admin/produk' : '/masuk'}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {sudahMasuk ? <LayoutGrid size={16} /> : <LogIn size={16} />}
          {sudahMasuk ? 'Buka Dashboard' : 'Masuk'}
        </Link>
      </div>

      {/* Menu untuk layar kecil */}
      <nav
        className="flex gap-6 overflow-x-auto border-t border-slate-100 px-4 py-2.5 text-sm font-medium lg:hidden"
        aria-label="Menu halaman"
      >
        {tautan.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={`${kelasTautan} whitespace-nowrap`}>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}