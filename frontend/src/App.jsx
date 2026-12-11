import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import KatalogPage from './pages/public/KatalogPage.jsx';
import CaraPemesananPage from './pages/public/CaraPemesananPage.jsx';
import InfoLokasiPage from './pages/public/InfoLokasiPage.jsx';
import DetailProdukPage from './pages/public/DetailProdukPage.jsx';
import MasukPage from './pages/auth/MasukPage.jsx';
import LupaKataSandiPage from './pages/auth/LupaKataSandiPage.jsx';
import VerifikasiKodePage from './pages/auth/VerifikasiKodePage.jsx';
import AturUlangKataSandiPage from './pages/auth/AturUlangKataSandiPage.jsx';
import ProdukPage from './pages/admin/ProdukPage.jsx';
import TambahProdukPage from './pages/admin/TambahProdukPage.jsx';
import UbahProdukPage from './pages/admin/UbahProdukPage.jsx';
import BerandaPage from './pages/admin/BerandaPage.jsx';
import TransaksiPage from './pages/admin/TransaksiPage.jsx';
import CatatPenjualanPage from './pages/admin/CatatPenjualanPage.jsx';
import AnalitikPenjualanPage from './pages/admin/AnalitikPenjualanPage.jsx';
import RekomendasiRestockPage from './pages/admin/RekomendasiRestockPage.jsx';
import PlaceholderPage from './pages/admin/PlaceholderPage.jsx';
import ProfilPage from './pages/admin/ProfilPage.jsx';
import PengaturanPage from './pages/admin/PengaturanPage.jsx';
import NotFoundPage from './pages/public/NotFoundPage.jsx';

// Rute publik (tanpa login): katalog pelanggan.
// Rute /masuk dan turunannya: khusus Admin / Pemilik Toko.
// Rute /admin/*: dashboard admin, hanya bisa dibuka setelah masuk.
export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<KatalogPage />} />
        <Route path="cara-pemesanan" element={<CaraPemesananPage />} />
        <Route path="info-lokasi" element={<InfoLokasiPage />} />
        <Route path="katalog/:id" element={<DetailProdukPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="masuk" element={<MasukPage />} />
        <Route path="lupa-kata-sandi" element={<LupaKataSandiPage />} />
        <Route path="verifikasi-kode" element={<VerifikasiKodePage />} />
        <Route path="atur-ulang-kata-sandi" element={<AturUlangKataSandiPage />} />
      </Route>

      <Route path="admin" element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="beranda" replace />} />
          <Route path="produk" element={<ProdukPage />} />
          <Route path="produk/tambah" element={<TambahProdukPage />} />
          <Route path="produk/:id/ubah" element={<UbahProdukPage />} />
          <Route path="beranda" element={<BerandaPage />} />
          <Route path="transaksi" element={<TransaksiPage />} />
          <Route path="transaksi/catat" element={<CatatPenjualanPage />} />
          <Route path="transaksi/:id/ubah" element={<CatatPenjualanPage />} />
          <Route path="analitik-penjualan" element={<AnalitikPenjualanPage />} />
          <Route path="rekomendasi-restock" element={<RekomendasiRestockPage />} />
          <Route path="pengaturan" element={<PengaturanPage />} />
          <Route path="profil" element={<ProfilPage />} />
          <Route path="*" element={<PlaceholderPage judul="Halaman tidak ditemukan" />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}