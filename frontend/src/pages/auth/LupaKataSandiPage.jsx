import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, ShieldCheck, TriangleAlert, UserCheck } from 'lucide-react';
import { KartuForm, KartuInfo, KepalaAuth, PesanGalat, kelasInput } from '../../components/ui/AuthParts.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { kirimKodeVerifikasi } from '../../services/authService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LupaKataSandiPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { t, isEn } = useBahasa();
  const [email, setEmail] = useState('');
  const [galat, setGalat] = useState('');
  const [galatServer, setGalatServer] = useState('');
  const [memproses, setMemproses] = useState(false);

  const kirim = async (e) => {
    e.preventDefault();
    const bersih = email.trim();
    if (!bersih) return setGalat(t('Alamat email wajib diisi.', 'Email address is required.'));
    if (!POLA_EMAIL.test(bersih)) return setGalat(t('Format email belum benar, mis. egi@royalstore.id.', 'Invalid email format, e.g. egi@royalstore.id.'));

    setGalat('');
    setGalatServer('');
    setMemproses(true);
    try {
      const hasil = await kirimKodeVerifikasi(bersih);
      toast.sukses(t('Kode verifikasi sudah dikirim. Periksa email Anda.', 'Verification code sent. Please check your email.'));
      navigate('/verifikasi-kode', { state: { email: hasil.email, deliveryMode: hasil.deliveryMode } });
    } catch (err) {
      setGalatServer(err.message);
      setMemproses(false);
    }
  };

  return (
    <>
      <KepalaAuth
        judul={t('Pemulihan Akses Akun Admin', 'Admin Account Recovery')}
        subjudul={t('Atur ulang kata sandi akun Royal Thrift Store melalui verifikasi email.', 'Reset your Royal Thrift Store admin password via email verification.')}
      />

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <KartuForm className="w-full max-w-[500px] justify-self-center lg:justify-self-start">
          <Link to="/masuk" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline">
            <ArrowLeft size={15} /> {t('Kembali ke Halaman Masuk', 'Back to Sign In')}
          </Link>
          <h2 className="mt-6 text-[28px] font-bold tracking-tight text-slate-900">{t('Lupa Kata Sandi', 'Forgot Password')}</h2>
          <p className="mt-2 text-sm text-slate-500">
            {t('Masukkan alamat email terdaftar untuk menerima kode verifikasi.', 'Enter your registered email address to receive a verification code.')}
          </p>

          <form onSubmit={kirim} noValidate className="mt-7">
            {galatServer && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                {galatServer}
              </div>
            )}
            <label htmlFor="email" className="text-sm font-semibold text-slate-800">
              {t('Alamat Email', 'Email Address')}
            </label>
            <div className="relative mt-2">
              <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setGalat('');
                  setGalatServer('');
                }}
                placeholder={t('Masukkan email akun admin, mis. egi@royalstore.id', 'Enter admin email, e.g. egi@royalstore.id')}
                aria-invalid={Boolean(galat)}
                aria-describedby={galat ? 'galat-email' : undefined}
                className={`${kelasInput} pl-11 ${galat ? 'border-red-400' : 'border-slate-200'}`}
              />
            </div>
            <PesanGalat id="galat-email">{galat}</PesanGalat>

            <button
              type="submit"
              disabled={memproses}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
            >
              {memproses ? (
                <>
                  <Spinner /> {t('Mengirim kode...', 'Sending code...')}
                </>
              ) : (
                t('Kirim Kode Verifikasi', 'Send Verification Code')
              )}
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              {t('Kode verifikasi 6 digit akan dikirim ke email yang terdaftar.', 'A 6-digit verification code will be sent to your registered email.')}
            </p>
          </form>
        </KartuForm>

        <div>
          <p className="mb-3 text-xs font-medium tracking-wide text-slate-400">{t('Panduan keamanan akun', 'Account security guide')}</p>
          <ul className="space-y-4">
            <KartuInfo ikon={Mail} judul={t('1. Cek Kotak Masuk & Spam', '1. Check Inbox & Spam')}>
              {isEn ? (
                <>After the code is sent, check your inbox as well as <em>Spam</em> or <em>Promotions</em> if you don&apos;t see it.</>
              ) : (
                <>Setelah kode dikirim, periksa kotak masuk dan folder <em>Spam</em> atau <em>Promosi</em> jika email belum terlihat.</>
              )}
            </KartuInfo>
            <KartuInfo ikon={UserCheck} warna="kuning" judul={t('2. Gunakan Email Terdaftar', '2. Use Registered Email')}>
              {t('Masukkan email yang sama dengan yang digunakan untuk akun admin Royal Thrift Store.', 'Enter the same email associated with your Royal Thrift Store admin account.')}
            </KartuInfo>
            <KartuInfo ikon={ShieldCheck} warna="hijau" judul={t('3. Keamanan Kode Verifikasi', '3. Keep Your Code Safe')}>
              {t('Kode hanya untuk Anda. Jangan bagikan kepada siapa pun, termasuk yang mengaku sebagai tim RoyalStore.', 'This code is for you only. Never share it with anyone, even someone claiming to be from RoyalStore.')}
            </KartuInfo>
          </ul>
        </div>
      </div>
    </>
  );
}