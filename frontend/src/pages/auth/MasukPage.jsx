import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Eye, EyeOff, Lock, Search, Sparkles, TriangleAlert, User } from 'lucide-react';
import { KartuForm, KartuInfo, KepalaAuth, PesanGalat, kelasInput } from '../../components/ui/AuthParts.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { AKUN_SIMULASI } from '../../services/authService.js';

export default function MasukPage() {
  const { masuk, sudahMasuk } = useAuth();
  const toast = useToast();
  const { t } = useBahasa();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const tujuan = lokasi.state?.dari?.startsWith('/admin') ? lokasi.state.dari : '/admin/beranda';

  const [nilai, setNilai] = useState({ identitas: '', kataSandi: '' });
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const [lihatKataSandi, setLihatKataSandi] = useState(false);
  const [memproses, setMemproses] = useState(false);

  if (sudahMasuk && !memproses) return <Navigate to="/admin/beranda" replace />;

  const ubah = (kunci) => (e) => {
    setNilai((n) => ({ ...n, [kunci]: e.target.value }));
    setGalat((g) => ({ ...g, [kunci]: '' }));
    setGalatServer('');
  };

  const kirim = async (e) => {
    e.preventDefault();
    const baru = {};
    if (!nilai.identitas.trim()) baru.identitas = t('Nama pengguna atau email wajib diisi.', 'Username or email is required.');
    if (!nilai.kataSandi) baru.kataSandi = t('Kata sandi wajib diisi.', 'Password is required.');
    setGalat(baru);
    if (Object.keys(baru).length > 0) return;

    setMemproses(true);
    setGalatServer('');
    try {
      const sesi = await masuk({ identitas: nilai.identitas, kataSandi: nilai.kataSandi });
      toast.sukses(t(`Berhasil masuk. Selamat datang kembali, ${sesi.pengguna.nama}.`, `Signed in. Welcome back, ${sesi.pengguna.nama}.`));
      navigate(tujuan, { replace: true });
    } catch (err) {
      setGalatServer(err.message);
      setMemproses(false);
    }
  };

  return (
    <>
      <KepalaAuth
        judul={t('Kelola Stok Lebih Cepat, Akurat & Mudah', 'Manage Inventory Faster, Accurately & Effortlessly')}
        subjudul={t('Sistem manajemen stok pakaian untuk Royal Thrift Store', 'Clothing inventory management system for Royal Thrift Store')}
      />

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <KartuForm className="w-full max-w-[500px] justify-self-center lg:justify-self-start">
          <h2 className="text-[28px] font-bold tracking-tight text-slate-900">{t('Masuk', 'Sign In')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {t(
              'Silakan masuk menggunakan akun admin untuk mengelola stok dan melihat rekomendasi restock.',
              'Sign in with your admin account to manage inventory and view restock recommendations.',
            )}
          </p>

          <form onSubmit={kirim} noValidate className="mt-7 space-y-5">
            {galatServer && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                {galatServer}
              </div>
            )}

            <div>
              <label htmlFor="identitas" className="text-sm font-semibold text-slate-800">
                {t('Nama Pengguna', 'Username')}
              </label>
              <div className="relative mt-2">
                <User size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="identitas"
                  type="text"
                  autoComplete="username"
                  value={nilai.identitas}
                  onChange={ubah('identitas')}
                  placeholder={t('Masukkan nama pengguna atau email', 'Enter username or email')}
                  aria-invalid={Boolean(galat.identitas)}
                  aria-describedby={galat.identitas ? 'galat-identitas' : undefined}
                  className={`${kelasInput} pl-11 ${galat.identitas ? 'border-red-400' : 'border-slate-200'}`}
                />
              </div>
              <PesanGalat id="galat-identitas">{galat.identitas}</PesanGalat>
            </div>

            <div>
              <label htmlFor="kata-sandi" className="text-sm font-semibold text-slate-800">
                {t('Kata Sandi', 'Password')}
              </label>
              <div className="relative mt-2">
                <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="kata-sandi"
                  type={lihatKataSandi ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={nilai.kataSandi}
                  onChange={ubah('kataSandi')}
                  placeholder={t('Masukkan kata sandi', 'Enter password')}
                  aria-invalid={Boolean(galat.kataSandi)}
                  aria-describedby={galat.kataSandi ? 'galat-sandi' : undefined}
                  className={`${kelasInput} pl-11 pr-12 ${galat.kataSandi ? 'border-red-400' : 'border-slate-200'}`}
                />
                <button
                  type="button"
                  onClick={() => setLihatKataSandi((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
                  aria-label={lihatKataSandi ? t('Sembunyikan kata sandi', 'Hide password') : t('Tampilkan kata sandi', 'Show password')}
                  aria-pressed={lihatKataSandi}
                >
                  {lihatKataSandi ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <PesanGalat id="galat-sandi">{galat.kataSandi}</PesanGalat>
              <div className="mt-2 text-right">
                <Link to="/lupa-kata-sandi" className="text-xs font-medium text-blue-600 hover:underline">
                  {t('Lupa Kata Sandi?', 'Forgot Password?')}
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={memproses}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
            >
              {memproses ? (
                <>
                  <Spinner /> {t('Memproses...', 'Signing in...')}
                </>
              ) : (
                t('Masuk', 'Sign In')
              )}
            </button>

            {import.meta.env.DEV && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                {t('Mode pengembangan: gunakan', 'Dev mode: use')} <strong>{AKUN_SIMULASI.identitas[0]}</strong>{' '}
                {t('dan kata sandi', 'and password')} <strong>{AKUN_SIMULASI.kataSandi}</strong>.
              </p>
            )}
          </form>

          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={14} /> {t('Kembali ke katalog', 'Back to catalog')}
          </Link>
        </KartuForm>

        <ul className="space-y-4">
          <KartuInfo ikon={Search} judul={t('Cek Ketersediaan Ukuran (< 3 Detik)', 'Check Size Availability (< 3 Seconds)')}>
            {t(
              'Cari stok berdasarkan nama baju, kategori, dan ukuran (S, M, L, XL, Semua Ukuran) secara instan saat melayani pelanggan.',
              'Search stock instantly by product name, category, and size (S, M, L, XL, All Sizes) while assisting customers.',
            )}
          </KartuInfo>
          <KartuInfo ikon={Camera} warna="kuning" judul={t('Pembaruan Stok Otomatis & Pindai Foto AI', 'Automatic Stock Updates & AI Photo Scan')}>
            {t(
              'Stok berkurang otomatis saat penjualan dicatat, dan kategori serta warna pakaian terisi otomatis dari foto produk.',
              'Stock deducts automatically when sales are recorded, while category and color autofill from product photos.',
            )}
          </KartuInfo>
          <KartuInfo ikon={Sparkles} warna="hijau" judul={t('Prediksi Permintaan & Rekomendasi Restock AI', 'Demand Forecasting & AI Restock Advice')}>
            {t(
              'Pantau produk terlaris, peringatan stok menipis, serta saran pengisian ulang bal pakaian mingguan berbasis AI.',
              'Track best sellers, low-stock alerts, and AI-powered weekly restock recommendations.',
            )}
          </KartuInfo>
        </ul>
      </div>
    </>
  );
}