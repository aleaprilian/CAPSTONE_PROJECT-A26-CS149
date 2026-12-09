import { useId, useRef, useState } from 'react';
import { Camera, ChevronDown, ScanLine, TriangleAlert } from 'lucide-react';
import SizeSelector from './SizeSelector.jsx';
import StatusBadge from './StatusBadge.jsx';
import Spinner from '../ui/Spinner.jsx';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { pindaiFoto } from '../../services/scanService.js';
import { perkecilFoto, validasiFoto } from '../../utils/gambar.js';
import { validasiProduk, validasiStok } from '../../utils/validasi.js';
import { useToast } from '../../context/ToastContext.jsx';

const NILAI_KOSONG = {
  nama_produk: '',
  category_id: '',
  warna: '',
  ukuran: '',
  stok_pcs: '',
  foto_url: null,
  ai_detected_category: null,
  ai_detected_color: null,
};

const URUTAN_FIELD = ['nama_produk', 'category_id', 'warna', 'ukuran', 'stok_pcs'];
const ID_FIELD = {
  nama_produk: 'nama_produk',
  category_id: 'category_id',
  warna: 'warna',
  ukuran: 'label-ukuran',
  stok_pcs: 'stok_pcs',
};

const kelasInput = (ada) =>
  `h-12 w-full rounded-xl border bg-white px-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
    ada ? 'border-red-400' : 'border-slate-200'
  }`;

function LencanaAI() {
  return (
    <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Otomatis AI</span>
  );
}

function Galat({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
      {children}
    </p>
  );
}

/**
 * Form produk untuk Tambah dan Ubah.
 * - mode "tambah": ada panel foto + tombol Pindai Foto Produk (auto-fill kategori & warna).
 * - mode "ubah": hanya detail produk.
 * onSimpan(nilai) harus mengembalikan Promise; galat dari server ditampilkan di form.
 */
export default function ProductForm({ mode, nilaiAwal, onSimpan, onBatal }) {
  const tambah = mode === 'tambah';
  const toast = useToast();
  const idForm = useId();

  const [nilai, setNilai] = useState({ ...NILAI_KOSONG, ...nilaiAwal });
  const [galat, setGalat] = useState({});
  const [galatForm, setGalatForm] = useState('');
  const [memproses, setMemproses] = useState(false);

  // Panel foto & pemindaian (hanya mode tambah)
  const [galatFoto, setGalatFoto] = useState('');
  const [memindai, setMemindai] = useState(false);
  const [hasilPindai, setHasilPindai] = useState(null);
  const [aiField, setAiField] = useState({ kategori: false, warna: false });
  const [seret, setSeret] = useState(false);
  const fileRef = useRef(null);
  const inputFileRef = useRef(null);

  const ubah = (kunci, isi) => {
    setNilai((n) => ({ ...n, [kunci]: isi }));
    setGalat((g) => ({ ...g, [kunci]: '' }));
    setGalatForm('');
    if (kunci === 'category_id') setAiField((a) => ({ ...a, kategori: false }));
    if (kunci === 'warna') setAiField((a) => ({ ...a, warna: false }));
  };

  const cekSatuField = (kunci) => {
    const semua = validasiProduk(nilai);
    setGalat((g) => ({ ...g, [kunci]: semua[kunci] ?? '' }));
  };

  const pilihFoto = async (file) => {
    if (!file) return;
    const pesan = validasiFoto(file);
    if (pesan) {
      setGalatFoto(pesan);
      return;
    }
    setGalatFoto('');
    try {
      const url = await perkecilFoto(file);
      fileRef.current = file;
      setNilai((n) => ({ ...n, foto_url: url, ai_detected_category: null, ai_detected_color: null }));
      setHasilPindai(null);
    } catch (e) {
      setGalatFoto(e.message);
    }
  };

  const pindai = async () => {
    if (!fileRef.current) {
      setGalatFoto('Unggah foto pakaian terlebih dahulu sebelum memindai.');
      return;
    }
    setMemindai(true);
    setGalatFoto('');
    try {
      const hasil = await pindaiFoto(fileRef.current);
      setNilai((n) => ({
        ...n,
        category_id: hasil.category_id ?? n.category_id,
        warna: hasil.warna ?? n.warna,
        ai_detected_category: hasil.kategori,
        ai_detected_color: hasil.warna,
      }));
      setGalat((g) => ({ ...g, category_id: hasil.category_id ? '' : g.category_id, warna: hasil.warna ? '' : g.warna }));
      setAiField({ kategori: Boolean(hasil.category_id), warna: Boolean(hasil.warna) });
      setHasilPindai(hasil);
    } catch (e) {
      setGalatFoto(e.message);
      toast.gagal(e.message);
    } finally {
      setMemindai(false);
    }
  };

  const kirim = async (e) => {
    e.preventDefault();
    const hasil = validasiProduk(nilai);
    setGalat(hasil);
    const pertama = URUTAN_FIELD.find((k) => hasil[k]);
    if (pertama) {
      setGalatForm('Data belum lengkap. Periksa kolom yang ditandai merah lalu simpan lagi.');
      document.getElementById(`${idForm}-${ID_FIELD[pertama]}`)?.focus();
      return;
    }

    setMemproses(true);
    setGalatForm('');
    try {
      await onSimpan(nilai);
    } catch (err) {
      if (err.fieldErrors) setGalat((g) => ({ ...g, ...err.fieldErrors }));
      setGalatForm(err.message);
      toast.gagal(err.message);
      setMemproses(false);
    }
  };

  const idInput = (k) => `${idForm}-${k}`;
  const stokValid = nilai.stok_pcs !== '' && !validasiStok(nilai.stok_pcs);

  const bidangDetail = (
    <>
      <div>
        <label htmlFor={idInput('nama_produk')} className="text-sm font-semibold text-slate-800">
          Nama Produk
        </label>
        <input
          id={idInput('nama_produk')}
          type="text"
          value={nilai.nama_produk}
          maxLength={80}
          onChange={(e) => ubah('nama_produk', e.target.value)}
          onBlur={() => nilai.nama_produk && cekSatuField('nama_produk')}
          placeholder="Contoh: Blouse Putih Lengan Balon"
          aria-invalid={Boolean(galat.nama_produk)}
          aria-describedby={galat.nama_produk ? idInput('galat-nama') : undefined}
          className={`mt-2 ${kelasInput(galat.nama_produk)}`}
        />
        <Galat id={idInput('galat-nama')}>{galat.nama_produk}</Galat>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={idInput('category_id')} className="text-sm font-semibold text-slate-800">
            Kategori
            {aiField.kategori && <LencanaAI />}
          </label>
          <div className="relative mt-2">
            <select
              id={idInput('category_id')}
              value={nilai.category_id}
              onChange={(e) => ubah('category_id', e.target.value)}
              aria-invalid={Boolean(galat.category_id)}
              aria-describedby={galat.category_id ? idInput('galat-kategori') : undefined}
              className={`${kelasInput(galat.category_id)} appearance-none pr-10 ${nilai.category_id ? '' : 'text-slate-400'}`}
            >
              <option value="">Pilih kategori</option>
              {KATEGORI_MASTER.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kategori}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          <Galat id={idInput('galat-kategori')}>{galat.category_id}</Galat>
        </div>

        <div>
          <label htmlFor={idInput('warna')} className="text-sm font-semibold text-slate-800">
            Warna
            {aiField.warna && <LencanaAI />}
          </label>
          <input
            id={idInput('warna')}
            type="text"
            value={nilai.warna}
            maxLength={40}
            onChange={(e) => ubah('warna', e.target.value)}
            onBlur={() => nilai.warna && cekSatuField('warna')}
            placeholder="Contoh: Putih"
            aria-invalid={Boolean(galat.warna)}
            aria-describedby={galat.warna ? idInput('galat-warna') : undefined}
            className={`mt-2 ${kelasInput(galat.warna)}`}
          />
          <Galat id={idInput('galat-warna')}>{galat.warna}</Galat>
        </div>
      </div>

      <div className={tambah ? '' : 'grid gap-5 sm:grid-cols-2'}>
        <div>
          <span id={idInput('label-ukuran')} tabIndex={-1} className="text-sm font-semibold text-slate-800 outline-none">
            Ukuran
          </span>
          <div className="mt-2">
            <SizeSelector
              nilai={nilai.ukuran}
              onUbah={(u) => ubah('ukuran', u)}
              idLabel={idInput('label-ukuran')}
              galat={galat.ukuran}
              idGalat={idInput('galat-ukuran')}
            />
          </div>
          <Galat id={idInput('galat-ukuran')}>{galat.ukuran}</Galat>
        </div>

        <div className={tambah ? 'mt-5' : ''}>
          <label htmlFor={idInput('stok_pcs')} className="text-sm font-semibold text-slate-800">
            {tambah ? 'Jumlah Stok Awal (pcs)' : 'Jumlah Stok (pcs)'}
          </label>
          <div className={`relative mt-2 ${tambah ? 'max-w-[220px]' : ''}`}>
            <input
              id={idInput('stok_pcs')}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={nilai.stok_pcs}
              onChange={(e) => ubah('stok_pcs', e.target.value)}
              onBlur={() => nilai.stok_pcs !== '' && cekSatuField('stok_pcs')}
              placeholder="0"
              aria-invalid={Boolean(galat.stok_pcs)}
              aria-describedby={`${idInput('petunjuk-stok')}${galat.stok_pcs ? ` ${idInput('galat-stok')}` : ''}`}
              className={`${kelasInput(galat.stok_pcs)} ${tambah ? '' : 'pr-14'}`}
            />
            {!tambah && (
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-400">pcs</span>
            )}
          </div>
          <Galat id={idInput('galat-stok')}>{galat.stok_pcs}</Galat>
          <p id={idInput('petunjuk-stok')} className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {tambah ? 'Isi dengan bilangan bulat, minimal 0.' : 'Bilangan bulat, minimal 0. Status stok akan diperbarui otomatis.'}
            {stokValid && <StatusBadge stok={Number(nilai.stok_pcs)} />}
          </p>
        </div>
      </div>
    </>
  );

  const aksi = (
    <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
      <button
        type="submit"
        disabled={memproses}
        className="flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
      >
        {memproses ? (
          <>
            <Spinner /> Menyimpan...
          </>
        ) : tambah ? (
          'Simpan Produk'
        ) : (
          'Simpan Perubahan'
        )}
      </button>
      <button
        type="button"
        onClick={onBatal}
        disabled={memproses}
        className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        Batal
      </button>
    </div>
  );

  const banner = galatForm && (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      <TriangleAlert size={16} className="mt-0.5 shrink-0" />
      {galatForm}
    </div>
  );

  if (!tambah) {
    return (
      <form onSubmit={kirim} noValidate className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">Ubah Data Produk</h2>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            Mengubah: {nilaiAwal.nama_produk}
          </span>
        </div>
        {banner}
        {bidangDetail}
        {aksi}
      </form>
    );
  }

  return (
    <form onSubmit={kirim} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">Foto Produk</h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={(e) => {
            e.preventDefault();
            setSeret(false);
            pilihFoto(e.dataTransfer.files?.[0]);
          }}
          className={`relative mt-5 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed ${
            seret ? 'border-blue-500 bg-blue-50' : 'border-blue-300 bg-blue-50/40'
          }`}
        >
          {nilai.foto_url ? (
            <>
              <img src={nilai.foto_url} alt="Pratinjau foto produk" className="absolute inset-0 h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => inputFileRef.current?.click()}
                className="absolute bottom-3 right-3 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow hover:bg-white"
              >
                Ganti foto
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => inputFileRef.current?.click()}
              className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center"
            >
              <Camera size={34} strokeWidth={1.6} className="text-blue-600" />
              <span className="text-sm font-semibold text-slate-800">Unggah atau ambil foto pakaian</span>
              <span className="text-xs text-slate-500">JPG atau PNG, maksimal 5 MB</span>
            </button>
          )}
          <input
            ref={inputFileRef}
            type="file"
            accept="image/jpeg,image/png"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-label="Pilih file foto produk"
            onChange={(e) => {
              pilihFoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        {galatFoto && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600">
            {galatFoto}
          </p>
        )}

        <button
          type="button"
          onClick={pindai}
          disabled={memindai || !nilai.foto_url}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {memindai ? (
            <>
              <Spinner /> Memindai foto...
            </>
          ) : (
            <>
              <ScanLine size={16} /> Pindai Foto Produk
            </>
          )}
        </button>

        {hasilPindai && (
          <p
            role="status"
            className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
              hasilPindai.kategori
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {hasilPindai.kategori ? (
              <>
                Hasil pindai: kategori <strong>{hasilPindai.kategori}</strong>, warna <strong>{hasilPindai.warna}</strong>.
                Formulir di sebelah kanan terisi otomatis dan masih bisa diubah.
              </>
            ) : (
              <>
                Warna terdeteksi: <strong>{hasilPindai.warna}</strong>. Kategori belum dapat dikenali, pilih kategori
                secara manual.
              </>
            )}
          </p>
        )}
      </section>

      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">Detail Produk</h2>
        {banner}
        {bidangDetail}
        {aksi}
      </section>
    </form>
  );
}