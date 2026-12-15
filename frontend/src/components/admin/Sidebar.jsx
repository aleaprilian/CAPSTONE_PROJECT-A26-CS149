import { NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  ChartColumn,
  LayoutGrid,
  LogOut,
  Package,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { useBahasa } from '../../i18n/index.js';

const menuUtama = [
  { to: '/admin/beranda', labelId: 'Beranda', labelEn: 'Dashboard', icon: LayoutGrid },
  { to: '/admin/produk', labelId: 'Produk', labelEn: 'Products', icon: Package },
  { to: '/admin/transaksi', labelId: 'Transaksi', labelEn: 'Transactions', icon: ArrowLeftRight },
  { to: '/admin/analitik-penjualan', labelId: 'Analitik Penjualan', labelEn: 'Sales Analytics', icon: ChartColumn },
  { to: '/admin/rekomendasi-restock', labelId: 'Rekomendasi Restock', labelEn: 'Restock Advice', icon: RefreshCw },
];

const linkClass = ({ isActive }) =>
  [
    'flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
    isActive ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  ].join(' ');

export default function Sidebar({ terbuka, onTutup, onKeluar }) {
  const { t } = useBahasa();

  return (
    <>
      {/* Latar gelap untuk drawer di ponsel */}
      <div
        className={`fixed inset-0 z-30 bg-slate-900/40 transition-opacity lg:hidden ${
          terbuka ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onTutup}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[216px] flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          terbuka ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[68px] items-center justify-between px-6">
          <Logo ukuran="text-xl" to="/admin/beranda" />
          <button
            type="button"
            onClick={onTutup}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label={t('Tutup menu', 'Close menu')}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col px-3 pt-3" aria-label={t('Menu utama', 'Main navigation')}>
          <ul className="space-y-1">
            {menuUtama.map(({ to, labelId, labelEn, icon: Icon }) => (
              <li key={to}>
                <NavLink to={to} className={linkClass} onClick={onTutup}>
                  <Icon size={18} strokeWidth={1.8} className="shrink-0" />
                  {t(labelId, labelEn)}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="my-5 border-t border-slate-200" />

          <ul className="space-y-1">
            <li>
              <NavLink to="/admin/pengaturan" className={linkClass} onClick={onTutup}>
                <SlidersHorizontal size={18} strokeWidth={1.8} />
                {t('Pengaturan', 'Settings')}
              </NavLink>
            </li>
            <li>
              <button
                type="button"
                onClick={onKeluar}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut size={18} strokeWidth={1.8} />
                {t('Keluar', 'Sign Out')}
              </button>
            </li>
          </ul>
        </nav>
      </aside>
    </>
  );
}