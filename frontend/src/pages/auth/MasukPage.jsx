import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Eye, EyeOff, Lock, Search, Sparkles, TriangleAlert, User } from 'lucide-react';
import { KartuForm, KartuInfo, KepalaAuth, PesanGalat, kelasInput } from '../../components/ui/AuthParts.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { AKUN_SIMULASI } from '../../services/authService.js';

export default function MasukPage() {
  const { masuk, sudahMasuk } = useAuth();
  const toast = useToast();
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
    if (!nilai.identitas.trim()) baru.identitas = 'Nama pengguna atau email wajib diisi.';
    if (!nilai.kataSandi) baru.kataSandi = 'Kata sandi wajib diisi.';
    setGalat(baru);
    if (Object.keys(baru).length > 0) return;

    setMemproses(true);
    setGalatServer('');
    try {
      const sesi = await masuk({ identitas: nilai.identitas, kataSandi: nilai.kataSandi });
      toast.sukses(`Berhasil masuk. Selamat datang kembali, ${sesi.pengguna.nama}.`);
      navigate(tujuan, { replace: true });
    } catch (err) {
      setGalatServer(err.message);
      setMemproses(false);
    }
  };

  return (
    <>
      <KepalaAuth
        judul="Kelola Stok Lebih Cepat, Akurat & Mudah"
        subjudul="Sistem manajemen stok pakaian untuk Royal Thrift Store"
      />

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <KartuForm className="w-full max-w-[500px] justify-self-center lg:justify-self-start">
          <h2 className="text-[28px] font-bold tracking-tight text-slate-900">Masuk</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Silakan masuk menggunakan akun admin untuk mengelola stok dan melihat rekomendasi restock.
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
                Nama Pengguna
              </label>
              <div className="relative mt-2">
                <User size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="identitas"
                  type="text"
                  autoComplete="username"
                  value={nilai.identitas}
                  onChange={ubah('identitas')}
                  placeholder="Masukkan nama pengguna atau email"
                  aria-invalid={Boolean(galat.identitas)}
                  aria-describedby={galat.identitas ? 'galat-identitas' : undefined}
                  className={`${kelasInput} pl-11 ${galat.identitas ? 'border-red-400' : 'border-slate-200'}`}
                />
              </div>
              <PesanGalat id="galat-identitas">{galat.identitas}</PesanGalat>
            </div>

            <div>
              <label htmlFor="kata-sandi" className="text-sm font-semibold text-slate-800">
                Kata Sandi
              </label>
              <div className="relative mt-2">
                <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="kata-sandi"
                  type={lihatKataSandi ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={nilai.kataSandi}
                  onChange={ubah('kataSandi')}
                  placeholder="Masukkan kata sandi"
                  aria-invalid={Boolean(galat.kataSandi)}
                  aria-describedby={galat.kataSandi ? 'galat-sandi' : undefined}
                  className={`${kelasInput} pl-11 pr-12 ${galat.kataSandi ? 'border-red-400' : 'border-slate-200'}`}
                />
                <button
                  type="button"
                  onClick={() => setLihatKataSandi((t) => !t)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
                  aria-label={lihatKataSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={lihatKataSandi}
                >
                  {lihatKataSandi ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <PesanGalat id="galat-sandi">{galat.kataSandi}</PesanGalat>
              <div className="mt-2 text-right">
                <Link to="/lupa-kata-sandi" className="text-xs font-medium text-blue-600 hover:underline">
                  Lupa Kata Sandi?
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
                  <Spinner /> Memproses...
                </>
              ) : (
                'Masuk'
              )}
            </button>

            {import.meta.env.DEV && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Mode pengembangan: gunakan <strong>{AKUN_SIMULASI.identitas[0]}</strong> dan kata sandi{' '}
                <strong>{AKUN_SIMULASI.kataSandi}</strong>.
              </p>
            )}
          </form>

          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={14} /> Kembali ke katalog
          </Link>
        </KartuForm>

        <ul className="space-y-4">
          <KartuInfo ikon={Search} judul="Cek Ketersediaan Ukuran (< 3 Detik)">
            Cari stok berdasarkan nama baju, kategori, dan ukuran (S, M, L, XL, Semua Ukuran) secara instan saat
            melayani pelanggan.
          </KartuInfo>
          <KartuInfo ikon={Camera} warna="kuning" judul="Pembaruan Stok Otomatis & Pindai Foto AI">
            Stok berkurang otomatis saat penjualan dicatat, dan kategori serta warna pakaian terisi otomatis dari
            foto produk.
          </KartuInfo>
          <KartuInfo ikon={Sparkles} warna="hijau" judul="Prediksi Permintaan & Rekomendasi Restock AI">
            Pantau produk terlaris, peringatan stok menipis, serta saran pengisian ulang bal pakaian mingguan
            berbasis AI.
          </KartuInfo>
        </ul>
      </div>
    </>
  );
}