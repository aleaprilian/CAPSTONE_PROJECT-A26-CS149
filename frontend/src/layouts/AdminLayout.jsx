import { useLayoutEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import Sidebar from '../components/admin/Sidebar.jsx';
import Topbar from '../components/admin/Topbar.jsx';
import ChatbotAsisten from '../components/admin/ChatbotAsisten.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { usePengaturan } from '../context/PengaturanContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useBahasa } from '../i18n/index.js';

export default function AdminLayout() {
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const [dialogKeluar, setDialogKeluar] = useState(false);
  const { keluar, pengguna } = useAuth();
  const toast = useToast(); 
  const { pengaturan } = usePengaturan();
  const { t } = useBahasa();

// Tema gelap hanya berlaku di area admin; kelasnya dilepas lagi saat keluar dari admin.
useLayoutEffect(() => {
  const root = document.documentElement;
  root.classList.toggle('dark', pengaturan.tema === 'gelap');
  return () => root.classList.remove('dark');
}, [pengaturan.tema]);

  const konfirmasiKeluar = () => {
    // ProtectedRoute otomatis mengarahkan ke katalog publik setelah sesi dihapus.
    setDialogKeluar(false);
    keluar();
    toast.info(t('Anda sudah keluar dari akun admin.', 'You have signed out of your admin account.'));
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar
        terbuka={menuTerbuka}
        onTutup={() => setMenuTerbuka(false)}
        onKeluar={() => {
          setMenuTerbuka(false);
          setDialogKeluar(true);
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onBukaMenu={() => setMenuTerbuka(true)} pengguna={pengguna} />
        <main className="flex-1 px-4 py-6 sm:px-8">
          <Outlet />
        </main>
      </div>

      <ChatbotAsisten />

      <ConfirmDialog
        buka={dialogKeluar}
        ikon={LogOut}
        judul={t('Keluar dari Akun?', 'Sign Out of Account?')}
        deskripsi={t(
          'Sesi Anda akan diakhiri dan Anda perlu masuk kembali untuk mengelola stok Royal Thrift Store.',
          'Your session will end and you will need to sign in again to manage Royal Thrift Store inventory.',
        )}
        labelKonfirmasi={t('Ya, Keluar', 'Yes, Sign Out')}
        onKonfirmasi={konfirmasiKeluar}
        onBatal={() => setDialogKeluar(false)}
      />
    </div>
  );
}