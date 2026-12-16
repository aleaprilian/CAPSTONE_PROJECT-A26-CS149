import { Outlet } from 'react-router-dom';
import Logo from '../components/ui/Logo.jsx';
import { useBahasa } from '../i18n/index.js';

// Kerangka halaman Masuk, Lupa Kata Sandi, dan Verifikasi Kode.
// Judul dan subjudul tiap halaman diatur oleh halaman itu sendiri lewat <KepalaAuth />.
export default function AuthLayout() {
  const { t, bahasaPublik, ubahBahasaPublik } = useBahasa();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-10 pt-6 sm:px-8 sm:pt-10">
        <div className="mb-4 flex justify-end">
          <div
            role="group"
            aria-label={t('Pilih bahasa tampilan', 'Choose display language')}
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm"
          >
            <button
              type="button"
              onClick={() => ubahBahasaPublik('id')}
              aria-pressed={bahasaPublik === 'id'}
              className={`h-7 rounded-lg px-2.5 transition-colors ${
                bahasaPublik === 'id' ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => ubahBahasaPublik('en')}
              aria-pressed={bahasaPublik === 'en'}
              className={`h-7 rounded-lg px-2.5 transition-colors ${
                bahasaPublik === 'en' ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>
        </div>
        <div className="flex justify-center">
          <Logo ukuran="text-[36px] sm:text-[40px]" />
        </div>
        <Outlet />
      </main>
      <footer className="px-4 pb-8 text-center text-xs text-slate-400">
        © 2026 RoyalStore • Royal Thrift Store • Tim roadtogoto
      </footer>
    </div>
  );
}