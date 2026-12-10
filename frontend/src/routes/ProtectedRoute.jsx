import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Menjaga area admin: pengunjung yang belum masuk diarahkan ke /masuk,
// lalu dikembalikan ke halaman tujuan semula setelah berhasil masuk.
export default function ProtectedRoute() {
  const { sudahMasuk, sengajaKeluar } = useAuth();
  const lokasi = useLocation();

  if (!sudahMasuk && sengajaKeluar) return <Navigate to="/" replace />;

  if (!sudahMasuk) {
    return <Navigate to="/masuk" replace state={{ dari: lokasi.pathname }} />;
  }
  return <Outlet />;
}