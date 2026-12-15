import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, KeyRound, LogIn, TriangleAlert } from 'lucide-react';
import { KartuForm, KartuInfo, KepalaAuth } from '../../components/ui/AuthParts.jsx';
import KolomKataSandi from '../../components/ui/KolomKataSandi.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { aturUlangKataSandi } from '../../services/authService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { KRITERIA_KATA_SANDI, validasiKataSandiBaru } from '../../utils/validasi.js';

export default function AturUlangKataSandiPage() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { t, isEn } = useBahasa();
  const { email, kode } = lokasi.state ?? {};

  const [kataSandiBaru, setKataSandiBaru] = useState('');
  const [konfirmasiKataSandi, setKonfirmasiKataSandi] = useState('');
  const [galat, setGalat] = useState({ kataSandiBaru: '', konfirmasiKataSandi: '' });
  const [galatServer, setGalatServer] = useState('');
  const [memproses, setMemproses] = useState(false);

  // Halaman ini hanya boleh dibuka setelah kode verifikasi berhasil.
  if (!email || !kode) return <Navigate to="/lupa-kata-sandi" replace />;

  const bersihkanGalat = () => {
    setGalat({ kataSandiBaru: '', konfirmasiKataSandi: '' });
    setGalatServer('');
  };

  const kirim = async (e) => {
    e.preventDefault();
    const hasil = validasiKataSandiBaru(kataSandiBaru, konfirmasiKataSandi);
    setGalat(hasil);
    if (hasil.kataSandiBaru || hasil.konfirmasiKataSandi) {
      document.getElementById(hasil.kataSandiBaru ? 'kata-sandi-baru' : 'konfirmasi-kata-sandi')?.focus();
      return;
    }

    setMemproses(true);
    setGalatServer('');
    try {
      await aturUlangKataSandi({ email, kode, kataSandiBaru });
      toast.sukses(t('Kata sandi baru berhasil disimpan. Silakan masuk dengan kata sandi baru.', 'New password saved. Please sign in with your new password.'));
      navigate('/masuk', { replace: true });
    } catch (err) {
      if (err.fieldErrors) setGalat((g) => ({ ...g, ...err.fieldErrors }));
      setGalatServer(err.message);
      setMemproses(false);
    }
  };

  return (
    <>
      <KepalaAuth
        judul={t('Buat Kata Sandi Baru', 'Create a New Password')}
        subjudul={t('Silakan atur kata sandi baru untuk mengamankan kembali akses akun admin Royal Thrift Store.', 'Set a new password to secure your Royal Thrift Store admin account.')}
      />

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <KartuForm className="w-full max-w-[500px] justify-self-center lg:justify-self-start">
          <Link to="/masuk" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline">
            <ArrowLeft size={15} /> {t('Kembali ke Halaman Masuk', 'Back to Sign In')}
          </Link>
          <h2 className="mt-6 text-[28px] font-bold tracking-tight text-slate-900">{t('Atur Ulang Kata Sandi', 'Reset Password')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {t('Pastikan kata sandi baru mudah diingat dan berbeda dari kata sandi sebelumnya.', 'Make sure your new password is memorable and different from your previous password.')}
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

            <KolomKataSandi
              id="kata-sandi-baru"
              label={t('Kata Sandi Baru', 'New Password')}
              nilai={kataSandiBaru}
              onUbah={(isi) => {
                setKataSandiBaru(isi);
                bersihkanGalat();
              }}
              placeholder={t('Masukkan kata sandi baru', 'Enter new password')}
              galat={galat.kataSandiBaru}
            />

            <KolomKataSandi
              id="konfirmasi-kata-sandi"
              label={t('Konfirmasi Kata Sandi Baru', 'Confirm New Password')}
              nilai={konfirmasiKataSandi}
              onUbah={(isi) => {
                setKonfirmasiKataSandi(isi);
                bersihkanGalat();
              }}
              placeholder={t('Ulangi kata sandi baru', 'Re-enter new password')}
              galat={galat.konfirmasiKataSandi}
            />

            <ul className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5" aria-label={t('Kriteria kata sandi', 'Password requirements')}>
              {KRITERIA_KATA_SANDI.map((k) => {
                const lolos = k.cek(kataSandiBaru, konfirmasiKataSandi);
                return (
                  <li
                    key={k.id}
                    className={`flex items-center gap-2.5 text-[13px] ${lolos ? 'text-emerald-800' : 'text-slate-500'}`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        lolos ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <Check size={12} strokeWidth={3.2} />
                    </span>
                    {isEn ? k.labelEn : k.label}
                    <span className="sr-only">{lolos ? t(' (terpenuhi)', ' (met)') : t(' (belum terpenuhi)', ' (not met)')}</span>
                  </li>
                );
              })}
            </ul>

            <button
              type="submit"
              disabled={memproses}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
            >
              {memproses ? (
                <>
                  <Spinner /> {t('Menyimpan...', 'Saving...')}
                </>
              ) : (
                t('Simpan Kata Sandi Baru', 'Save New Password')
              )}
            </button>
          </form>
        </KartuForm>

        <ul className="space-y-4">
          <KartuInfo ikon={KeyRound} judul={t('Gunakan Kombinasi Unik', 'Use a Unique Combination')}>
            {t('Gabungkan huruf besar, huruf kecil, dan angka agar akun lebih terlindungi.', 'Combine uppercase, lowercase letters, and numbers for stronger protection.')}
          </KartuInfo>
          <KartuInfo ikon={TriangleAlert} warna="kuning" judul={t('Hindari Kata Sandi Umum', 'Avoid Common Passwords')}>
            {t('Jangan menggunakan tanggal lahir, nama toko, atau urutan angka sederhana.', 'Avoid using birthdays, store names, or simple number sequences.')}
          </KartuInfo>
          <KartuInfo ikon={LogIn} warna="hijau" judul={t('Masuk Kembali Setelah Disimpan', 'Sign In Again After Saving')}>
            {t('Setelah kata sandi diperbarui, gunakan kata sandi baru tersebut pada halaman Masuk.', 'Once updated, use your new password on the Sign In page.')}
          </KartuInfo>
        </ul>
      </div>
    </>
  );
}