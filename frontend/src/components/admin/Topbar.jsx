import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import NotifikasiPopover from './NotifikasiPopover.jsx';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useBahasa } from '../../i18n/index.js';

export default function Topbar({ onBukaMenu }) {
  const { profil } = usePengaturan();
  const { t } = useBahasa();
  const nama = profil.namaLengkap.split(' ')[0] || 'Admin';

  return (
    <header className="relative z-30 flex h-[68px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
      <button
        type="button"
        onClick={onBukaMenu}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label={t('Buka menu', 'Open menu')}
      >
        <Menu size={20} />
      </button>

      <div className="ml-auto flex items-center gap-4">
        <NotifikasiPopover />

        <Link to="/admin/profil" className="flex items-center gap-3" aria-label={t(`Profil ${nama}`, `${nama}'s profile`)}>
          {profil.fotoUrl ? (
            <img src={profil.fotoUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-600">
              {nama.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-bold text-slate-900">{nama}</p>
            <p className="text-xs text-slate-500">Admin</p>
          </div>
        </Link>
      </div>
    </header>
  );
}