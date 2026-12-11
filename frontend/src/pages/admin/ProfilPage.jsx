import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, CircleAlert, Plus, SlidersHorizontal, Store, X } from 'lucide-react';
import KolomKataSandi from '../../components/ui/KolomKataSandi.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { BATAS_KANAL_MAKS } from '../../constants/pengaturan.js';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ubahKataSandi } from '../../services/authService.js';
import { perkecilFoto, validasiFoto } from '../../utils/gambar.js';
import { validasiKataSandiBaru, validasiNamaKanal, validasiProfil } from '../../utils/validasi.js';

const kelasInput = (ada) =>
  `h-12 w-full rounded-xl border bg-white px-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
    ada ? 'border-red-400' : 'border-slate-200'
  }`;

function Galat({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
      {children}
    </p>
  );
}

function Kartu({ judul, deskripsi, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold text-slate-900">{judul}</h2>
      {deskripsi && <p className="mt-1 text-sm text-slate-500">{deskripsi}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Avatar({ nama, fotoUrl }) {
  return fotoUrl ? (
    <img src={fotoUrl} alt={`Foto profil ${nama}`} className="h-20 w-20 shrink-0 rounded-full object-cover" />
  ) : (
    <div
      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-100 text-3xl font-bold text-blue-600"
      aria-hidden="true"
    >
      {nama.charAt(0).toUpperCase()}
    </div>
  );
}

/* ---------- Kolom kiri: Profil Akun ---------- */
function ProfilAkun() {
  const { profil, simpanProfil } = usePengaturan();
  const toast = useToast();
  const inputFotoRef = useRef(null);

  const [nilai, setNilai] = useState({ namaLengkap: profil.namaLengkap, namaPengguna: profil.namaPengguna });
  const [galat, setGalat] = useState({});
  const [galatForm, setGalatForm] = useState('');
  const [memproses, setMemproses] = useState(false);
  const [mengunggah, setMengunggah] = useState(false);

  const berubah = nilai.namaLengkap.trim() !== profil.namaLengkap || nilai.namaPengguna.trim() !== profil.namaPengguna;
  const namaTampilan = profil.namaLengkap.split(' ')[0];

  const ubah = (kunci, isi) => {
    setNilai((n) => ({ ...n, [kunci]: kunci === 'namaPengguna' ? isi.toLowerCase() : isi }));
    setGalat((g) => ({ ...g, [kunci]: '' }));
    setGalatForm('');
  };

  // Batal: kembalikan isian ke data profil yang tersimpan.
  const batalkan = () => {
    setNilai({ namaLengkap: profil.namaLengkap, namaPengguna: profil.namaPengguna });
    setGalat({});
    setGalatForm('');
  };

  const kirim = async (e) => {
    e.preventDefault();
    const hasil = validasiProfil(nilai);
    setGalat(hasil);
    if (Object.keys(hasil).length > 0) return;

    setMemproses(true);
    setGalatForm('');
    try {
      await simpanProfil({ namaLengkap: nilai.namaLengkap.trim(), namaPengguna: nilai.namaPengguna.trim(), fotoUrl: profil.fotoUrl });
      toast.sukses('Profil berhasil disimpan.');
    } catch (err) {
      setGalatForm(err.message);
      toast.gagal(err.message);
    } finally {
      setMemproses(false);
    }
  };

  const pilihFoto = async (file) => {
    if (!file) return;
    const pesan = validasiFoto(file);
    if (pesan) return toast.gagal(pesan);
    setMengunggah(true);
    try {
      const url = await perkecilFoto(file, 256);
      await simpanProfil({ ...profil, fotoUrl: url });
      toast.sukses('Foto profil berhasil diperbarui.');
    } catch (err) {
      toast.gagal(err.message);
    } finally {
      setMengunggah(false);
    }
  };

  return (
    <Kartu judul="Profil Akun">
      <div className="flex items-center gap-4">
        <Avatar nama={namaTampilan} fotoUrl={profil.fotoUrl} />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-slate-900">{namaTampilan}</p>
          <p className="text-sm text-slate-500">Admin / Pemilik Toko</p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Aktif
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => inputFotoRef.current?.click()}
        disabled={mengunggah}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
      >
        {mengunggah && <Spinner />} {mengunggah ? 'Mengunggah...' : 'Ubah Foto'}
      </button>
      <input
        ref={inputFotoRef}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        tabIndex={-1}
        aria-label="Pilih foto profil"
        onChange={(e) => {
          pilihFoto(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <p className="mt-2 text-xs text-slate-400">JPG atau PNG, maksimal 5 MB.</p>

      <form onSubmit={kirim} noValidate className="mt-6 space-y-5 border-t border-slate-100 pt-6">
        {galatForm && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {galatForm}
          </p>
        )}
        <div>
          <label htmlFor="nama-lengkap" className="text-sm font-semibold text-slate-800">
            Nama Lengkap
          </label>
          <input
            id="nama-lengkap"
            type="text"
            value={nilai.namaLengkap}
            onChange={(e) => ubah('namaLengkap', e.target.value)}
            maxLength={60}
            aria-invalid={Boolean(galat.namaLengkap)}
            aria-describedby={galat.namaLengkap ? 'galat-nama-lengkap' : undefined}
            className={`mt-2 ${kelasInput(galat.namaLengkap)}`}
          />
          <Galat id="galat-nama-lengkap">{galat.namaLengkap}</Galat>
        </div>
        <div>
          <label htmlFor="nama-pengguna" className="text-sm font-semibold text-slate-800">
            Nama Pengguna
          </label>
          <input
            id="nama-pengguna"
            type="text"
            autoComplete="username"
            value={nilai.namaPengguna}
            onChange={(e) => ubah('namaPengguna', e.target.value)}
            maxLength={30}
            aria-invalid={Boolean(galat.namaPengguna)}
            aria-describedby={galat.namaPengguna ? 'galat-nama-pengguna' : 'petunjuk-nama-pengguna'}
            className={`mt-2 ${kelasInput(galat.namaPengguna)}`}
          />
          <Galat id="galat-nama-pengguna">{galat.namaPengguna}</Galat>
          {!galat.namaPengguna && (
            <p id="petunjuk-nama-pengguna" className="mt-1.5 text-xs text-slate-500">
              Huruf kecil, angka, titik, dan garis bawah. Dipakai untuk masuk ke aplikasi.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={batalkan}
            disabled={memproses || !berubah}
            className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={memproses || !berubah}
            className="flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {memproses ? (
              <>
                <Spinner /> Menyimpan...
              </>
            ) : (
              'Simpan Profil'
            )}
          </button>
        </div>
      </form>
    </Kartu>
  );
}

/* ---------- Kolom kanan atas: Informasi Toko ---------- */
function InformasiToko() {
  const { toko, kanalAktif, tambahKanal, hapusKanal } = usePengaturan();
  const toast = useToast();
  const [kanalBaru, setKanalBaru] = useState('');
  const [galat, setGalat] = useState('');
  const [memproses, setMemproses] = useState(false);

  const tambah = async (e) => {
    e.preventDefault();
    const pesan = validasiNamaKanal(kanalBaru, kanalAktif, BATAS_KANAL_MAKS);
    if (pesan) return setGalat(pesan);
    setMemproses(true);
    try {
      await tambahKanal(kanalBaru);
      toast.sukses(`Kanal "${kanalBaru.trim()}" ditambahkan.`);
      setKanalBaru('');
      setGalat('');
    } catch (err) {
      setGalat(err.message);
    } finally {
      setMemproses(false);
    }
  };

  const hapus = async (nama) => {
    if (kanalAktif.length <= 1) return setGalat('Minimal harus ada satu kanal aktif.');
    setGalat('');
    try {
      await hapusKanal(nama);
      toast.sukses(`Kanal "${nama}" dihapus.`);
    } catch (err) {
      setGalat(err.message);
    }
  };

  return (
    <Kartu judul="Informasi Toko">
      <label htmlFor="nama-toko" className="text-sm font-semibold text-slate-800">
        Nama Toko
      </label>
      <div className="relative mt-2">
        <Store size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          id="nama-toko"
          type="text"
          value={toko.namaToko}
          readOnly
          className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-700"
        />
      </div>

      <div className="mt-5">
        <p id="label-kanal" className="text-sm font-semibold text-slate-800">
          Kanal Aktif
        </p>
        <ul className="mt-2 flex flex-wrap gap-2" aria-labelledby="label-kanal">
          {kanalAktif.map((k) => (
            <li
              key={k}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 py-1.5 pl-3.5 pr-2 text-sm font-medium text-blue-700"
            >
              {k}
              <button
                type="button"
                onClick={() => hapus(k)}
                aria-label={`Hapus kanal ${k}`}
                className="flex h-5 w-5 items-center justify-center rounded-full text-blue-500 hover:bg-blue-100 hover:text-blue-700"
              >
                <X size={13} strokeWidth={2.4} />
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={tambah} noValidate className="mt-3 flex gap-2">
          <input
            type="text"
            value={kanalBaru}
            onChange={(e) => {
              setKanalBaru(e.target.value);
              setGalat('');
            }}
            maxLength={30}
            placeholder="Nama kanal baru, mis. TikTok Shop"
            aria-label="Nama kanal baru"
            aria-invalid={Boolean(galat)}
            className={`min-w-0 flex-1 ${kelasInput(galat)}`}
          />
          <button
            type="submit"
            disabled={memproses}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl border border-blue-600 bg-white px-4 text-sm font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-60"
          >
            {memproses ? <Spinner /> : <Plus size={16} strokeWidth={2.4} />} Tambah
          </button>
        </form>
        <Galat>{galat}</Galat>
        <p className="mt-2 text-xs text-slate-500">
          Daftar ini dipakai sebagai pilihan Kanal Penjualan di halaman Transaksi.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-slate-200">
            <SlidersHorizontal size={18} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Pengaturan Aplikasi</p>
            <p className="text-xs text-slate-500">Batas stok menipis, notifikasi, dan pengingat restock.</p>
          </div>
        </div>
        <Link
          to="/admin/pengaturan"
          className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Buka Pengaturan
        </Link>
      </div>
    </Kartu>
  );
}

/* ---------- Kolom kanan bawah: Ubah Kata Sandi ---------- */
function UbahKataSandi() {
  const toast = useToast();
  const [nilai, setNilai] = useState({ kataSandiSaatIni: '', kataSandiBaru: '', konfirmasiKataSandi: '' });
  const [galat, setGalat] = useState({});
  const [status, setStatus] = useState(null); // { tipe: 'berhasil' | 'gagal', pesan }
  const [memproses, setMemproses] = useState(false);

  const ubah = (kunci) => (isi) => {
    setNilai((n) => ({ ...n, [kunci]: isi }));
    setGalat((g) => ({ ...g, [kunci]: '' }));
    setStatus(null);
  };

  // Batal: kosongkan isian dan pesan di formulir kata sandi.
  const batalkan = () => {
    setNilai({ kataSandiSaatIni: '', kataSandiBaru: '', konfirmasiKataSandi: '' });
    setGalat({});
    setStatus(null);
  };

  const kirim = async (e) => {
    e.preventDefault();
    const hasil = {};
    if (!nilai.kataSandiSaatIni) hasil.kataSandiSaatIni = 'Kata sandi saat ini wajib diisi.';
    const cek = validasiKataSandiBaru(nilai.kataSandiBaru, nilai.konfirmasiKataSandi);
    if (cek.kataSandiBaru) hasil.kataSandiBaru = cek.kataSandiBaru;
    if (cek.konfirmasiKataSandi) hasil.konfirmasiKataSandi = cek.konfirmasiKataSandi;
    if (!hasil.kataSandiBaru && nilai.kataSandiBaru === nilai.kataSandiSaatIni) {
      hasil.kataSandiBaru = 'Kata sandi baru harus berbeda dari kata sandi saat ini.';
    }
    setGalat(hasil);
    if (Object.keys(hasil).length > 0) {
      setStatus({ tipe: 'gagal', pesan: 'Kata sandi belum diperbarui. Periksa kolom yang ditandai merah.' });
      return;
    }

    setMemproses(true);
    setStatus(null);
    try {
      await ubahKataSandi({ kataSandiSaatIni: nilai.kataSandiSaatIni, kataSandiBaru: nilai.kataSandiBaru });
      setNilai({ kataSandiSaatIni: '', kataSandiBaru: '', konfirmasiKataSandi: '' });
      setStatus({
        tipe: 'berhasil',
        pesan: 'Kata sandi berhasil diperbarui. Gunakan kata sandi baru saat masuk berikutnya.',
      });
      toast.sukses('Kata sandi berhasil diperbarui.');
    } catch (err) {
      if (err.fieldErrors) setGalat((g) => ({ ...g, ...err.fieldErrors }));
      setStatus({ tipe: 'gagal', pesan: err.message });
    } finally {
      setMemproses(false);
    }
  };

  return (
    <Kartu judul="Ubah Kata Sandi" deskripsi="Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.">
      <form onSubmit={kirim} noValidate className="space-y-5">
        {status && (
          <div
            role={status.tipe === 'gagal' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              status.tipe === 'berhasil'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {status.tipe === 'berhasil' ? (
              <CircleCheck size={16} className="mt-0.5 shrink-0" />
            ) : (
              <CircleAlert size={16} className="mt-0.5 shrink-0" />
            )}
            {status.pesan}
          </div>
        )}
        <KolomKataSandi
          id="kata-sandi-saat-ini"
          label="Kata Sandi Saat Ini"
          nilai={nilai.kataSandiSaatIni}
          onUbah={ubah('kataSandiSaatIni')}
          placeholder="Masukkan kata sandi saat ini"
          galat={galat.kataSandiSaatIni}
          autoComplete="current-password"
        />
        <KolomKataSandi
          id="kata-sandi-baru"
          label="Kata Sandi Baru"
          nilai={nilai.kataSandiBaru}
          onUbah={ubah('kataSandiBaru')}
          placeholder="Masukkan kata sandi baru"
          galat={galat.kataSandiBaru}
        />
        <KolomKataSandi
          id="konfirmasi-kata-sandi"
          label="Konfirmasi Kata Sandi Baru"
          nilai={nilai.konfirmasiKataSandi}
          onUbah={ubah('konfirmasiKataSandi')}
          placeholder="Ulangi kata sandi baru"
          galat={galat.konfirmasiKataSandi}
        />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={batalkan}
            disabled={memproses}
            className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={memproses}
            className="flex h-12 min-w-[180px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
          >
            {memproses ? (
              <>
                <Spinner /> Memperbarui...
              </>
            ) : (
              'Perbarui Kata Sandi'
            )}
          </button>
        </div>
      </form>
    </Kartu>
  );
}

export default function ProfilPage() {
  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <h1 className="text-3xl font-extrabold tracking-tight">Profil</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Kelola informasi akun admin, data toko, dan keamanan akun.</p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <ProfilAkun />
        <div className="space-y-6">
          <InformasiToko />
          <UbahKataSandi />
        </div>
      </div>
    </div>
  );
}