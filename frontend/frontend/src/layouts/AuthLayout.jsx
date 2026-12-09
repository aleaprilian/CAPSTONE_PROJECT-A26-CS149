import { Outlet } from 'react-router-dom';
import Logo from '../components/ui/Logo.jsx';

// Kerangka halaman Masuk, Lupa Kata Sandi, dan Verifikasi Kode.
// Judul dan subjudul tiap halaman diatur oleh halaman itu sendiri lewat <KepalaAuth />.
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-10 pt-10 sm:px-8 sm:pt-14">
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