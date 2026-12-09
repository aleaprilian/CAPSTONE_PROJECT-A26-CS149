import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleHelp, Clock, Lock, TriangleAlert } from 'lucide-react';
import { KartuForm, KartuInfo, KepalaAuth } from '../../components/ui/AuthParts.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { AKUN_SIMULASI, kirimKodeVerifikasi, samarkanEmail, verifikasiKode } from '../../services/authService.js';
import { useToast } from '../../context/ToastContext.jsx';

const PANJANG_KODE = 6;
const MASA_BERLAKU_DETIK = 5 * 60;
const JEDA_KIRIM_ULANG_DETIK = 45;

const format = (detik) => `${String(Math.floor(detik / 60)).padStart(2, '0')}:${String(detik % 60).padStart(2, '0')}`;

export default function VerifikasiKodePage() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const email = lokasi.state?.email;

  const [digit, setDigit] = useState(Array(PANJANG_KODE).fill(''));
  const [sisaBerlaku, setSisaBerlaku] = useState(MASA_BERLAKU_DETIK);
  const [sisaJeda, setSisaJeda] = useState(JEDA_KIRIM_ULANG_DETIK);
  const [galat, setGalat] = useState('');
  const [memproses, setMemproses] = useState(false);
  const [mengirimUlang, setMengirimUlang] = useState(false);
  const kotakRef = useRef([]);

  useEffect(() => {
    const t = setInterval(() => {
      setSisaBerlaku((s) => Math.max(0, s - 1));
      setSisaJeda((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    kotakRef.current[0]?.focus();
  }, []);

  if (!email) return <Navigate to="/lupa-kata-sandi" replace />;

  const kode = digit.join('');
  const kedaluwarsa = sisaBerlaku === 0;

  const isi = (indeks, nilai) => {
    const angka = nilai.replace(/\D/g, '');
    if (!angka) return;
    setGalat('');
    setDigit((d) => {
      const baru = [...d];
      // Tempel beberapa digit sekaligus (mis. dari email) mengisi kotak berurutan.
      angka.slice(0, PANJANG_KODE - indeks).split('').forEach((a, i) => {
        baru[indeks + i] = a;
      });
      return baru;
    });
    const berikutnya = Math.min(indeks + angka.length, PANJANG_KODE - 1);
    kotakRef.current[berikutnya]?.focus();
  };

  const tombol = (indeks, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      setGalat('');
      if (digit[indeks]) {
        setDigit((d) => d.map((v, i) => (i === indeks ? '' : v)));
      } else if (indeks > 0) {
        setDigit((d) => d.map((v, i) => (i === indeks - 1 ? '' : v)));
        kotakRef.current[indeks - 1]?.focus();
      }
    }
    if (e.key === 'ArrowLeft' && indeks > 0) kotakRef.current[indeks - 1]?.focus();
    if (e.key === 'ArrowRight' && indeks < PANJANG_KODE - 1) kotakRef.current[indeks + 1]?.focus();
  };

  const tempel = (e) => {
    const teks = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!teks) return;
    e.preventDefault();
    setDigit(Array.from({ length: PANJANG_KODE }, (_, i) => teks[i] ?? ''));
    kotakRef.current[Math.min(teks.length, PANJANG_KODE - 1)]?.focus();
    setGalat('');
  };

  const kirim = async (e) => {
    e.preventDefault();
    if (kedaluwarsa) return setGalat('Kode sudah kedaluwarsa. Klik Kirim Ulang Kode untuk meminta kode baru.');
    if (kode.length < PANJANG_KODE) return setGalat('Lengkapi 6 digit kode verifikasi.');

    setMemproses(true);
    setGalat('');
    try {
      await verifikasiKode({ email, kode });
      toast.sukses('Kode terverifikasi. Silakan buat kata sandi baru.');
      navigate('/atur-ulang-kata-sandi', { replace: true, state: { email, kode } });
    } catch (err) {
      setGalat(err.message);
      setMemproses(false);
    }
  };

  const kirimUlang = async () => {
    setMengirimUlang(true);
    setGalat('');
    try {
      await kirimKodeVerifikasi(email);
      setDigit(Array(PANJANG_KODE).fill(''));
      setSisaBerlaku(MASA_BERLAKU_DETIK);
      setSisaJeda(JEDA_KIRIM_ULANG_DETIK);
      kotakRef.current[0]?.focus();
      toast.sukses('Kode verifikasi baru sudah dikirim.');
    } catch (err) {
      setGalat(err.message);
    } finally {
      setMengirimUlang(false);
    }
  };

  return (
    <>
      <KepalaAuth
        judul="Verifikasi Kode Keamanan"
        subjudul="Masukkan kode 6 digit yang telah dikirimkan ke email Anda."
      />

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <KartuForm className="w-full max-w-[500px] justify-self-center lg:justify-self-start">
          <Link to="/lupa-kata-sandi" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline">
            <ArrowLeft size={15} /> Ganti Alamat Email
          </Link>
          <h2 className="mt-6 text-[26px] font-bold tracking-tight text-slate-900">Masukkan Kode Verifikasi</h2>
          <p className="mt-2 text-sm text-slate-500">
            Kami telah mengirim kode 6 digit ke <strong className="text-slate-900">{samarkanEmail(email)}</strong>
          </p>

          <form onSubmit={kirim} noValidate className="mt-7">
            <div className="flex items-center justify-between gap-3">
              <span id="label-kode" className="text-sm font-semibold text-slate-800">
                Kode Verifikasi
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  kedaluwarsa
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                <Clock size={13} />
                {kedaluwarsa ? 'Kode kedaluwarsa' : `Berlaku ${format(sisaBerlaku)}`}
              </span>
            </div>

            <div className="mt-3 flex justify-between gap-2" role="group" aria-labelledby="label-kode">
              {digit.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    kotakRef.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={PANJANG_KODE}
                  value={d}
                  onChange={(e) => isi(i, e.target.value)}
                  onKeyDown={(e) => tombol(i, e)}
                  onPaste={tempel}
                  onFocus={(e) => e.target.select()}
                  aria-label={`Digit ke-${i + 1}`}
                  aria-invalid={Boolean(galat)}
                  className={`h-14 w-full min-w-0 max-w-[54px] rounded-xl border bg-white text-center text-lg font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 ${
                    galat ? 'border-red-400' : 'border-slate-200'
                  }`}
                />
              ))}
            </div>

            {galat && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                {galat}
              </div>
            )}

            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                {sisaJeda > 0 ? (
                  <>
                    Kirim ulang kode dalam <strong className="text-slate-900">{format(sisaJeda)}</strong>
                  </>
                ) : (
                  'Belum menerima kode?'
                )}
              </span>
              <button
                type="button"
                onClick={kirimUlang}
                disabled={sisaJeda > 0 || mengirimUlang}
                className="font-medium text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
              >
                {mengirimUlang ? 'Mengirim...' : 'Kirim Ulang Kode'}
              </button>
            </div>

            <button
              type="submit"
              disabled={memproses}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
            >
              {memproses ? (
                <>
                  <Spinner /> Memverifikasi...
                </>
              ) : (
                'Verifikasi Kode'
              )}
            </button>

            {import.meta.env.DEV && (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Mode pengembangan: kode yang diterima adalah <strong>{AKUN_SIMULASI.kodeVerifikasi}</strong>.
              </p>
            )}
          </form>
        </KartuForm>

        <div>
          <p className="mb-3 text-xs font-medium tracking-wide text-slate-400">Panduan keamanan akun</p>
          <ul className="space-y-4">
            <KartuInfo ikon={Clock} warna="kuning" judul="1. Batas Waktu Kode">
              Kode hanya berlaku selama 5 menit. Jika waktu habis, minta kode baru melalui tombol Kirim Ulang Kode.
            </KartuInfo>
            <KartuInfo ikon={Lock} judul="2. Jangan Bagikan Kode">
              Jangan berikan kode kepada siapa pun. Tim RoyalStore tidak pernah meminta kode verifikasi Anda.
            </KartuInfo>
            <KartuInfo ikon={CircleHelp} warna="hijau" judul="3. Kendala Tidak Menerima Kode">
              Periksa folder <em>Spam</em>, pastikan email benar, lalu tunggu hitung mundur selesai untuk mengirim
              ulang kode.
            </KartuInfo>
          </ul>
        </div>
      </div>
    </>
  );
}