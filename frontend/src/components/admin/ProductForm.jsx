import { useId, useRef, useState } from 'react';
import { Camera, ChevronDown, ScanLine, Trash2, TriangleAlert } from 'lucide-react';
import SizeSelector from './SizeSelector.jsx';
import StatusBadge from './StatusBadge.jsx';
import Spinner from '../ui/Spinner.jsx';
import {
  DialogBelumDisimpan,
  DialogBerhasil,
  DialogKonfirmasiSimpan,
  DialogMenyimpan,
} from '../ui/PopupSimpan.jsx';
import { BATAS_STOK_MAKS, KATEGORI_MASTER } from '../../constants/produk.js';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard.js';
import { pindaiFoto } from '../../services/scanService.js';
import { perkecilFoto, validasiFoto } from '../../utils/gambar.js';
import { adaPerubahan, hitungPerubahan } from '../../utils/perubahanProduk.js';
import { validasiProduk, validasiStok } from '../../utils/validasi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';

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
  const { t } = useBahasa();
  return (
    <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
      {t('Otomatis AI', 'AI Auto-fill')}
    </span>
  );
}

function LencanaReview() {
  const { t } = useBahasa();
  return (
    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
      {t('Perlu Review', 'Needs Review')}
    </span>
  );
}

const persen = (skor) => `${Math.round(skor * 100)}%`;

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
 * - Kedua mode menampilkan panel Foto Produk (unggah, ganti, hapus, dan Pindai Foto Produk AI).
 * Alur simpan: Simpan -> popup konfirmasi -> popup loading -> popup berhasil.
 * onSimpan(nilai) harus mengembalikan Promise; galat dari server ditampilkan di form.
 * onLihatProduk dipanggil dari tombol "Lihat Produk" di popup berhasil.
 */
export default function ProductForm({ mode, nilaiAwal, onSimpan, onBatal, onLihatProduk }) {
  const tambah = mode === 'tambah';
  const toast = useToast();
  const { t, isEn, labelKategori, labelWarna } = useBahasa();
  const idForm = useId();

  const [nilai, setNilai] = useState({ ...NILAI_KOSONG, ...nilaiAwal });
  const [asli, setAsli] = useState({ ...NILAI_KOSONG, ...nilaiAwal }); // acuan untuk deteksi perubahan
  const [galat, setGalat] = useState({});
  const [galatForm, setGalatForm] = useState('');
  const [memproses, setMemproses] = useState(false);

  // Alur popup
  const [tahap, setTahap] = useState('tutup'); // tutup | konfirmasi | memuat | berhasil
  const [hasilSimpan, setHasilSimpan] = useState(null);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);

  // Panel foto & pemindaian (tersedia di mode tambah & ubah)
  const [galatFoto, setGalatFoto] = useState('');
  const [memindai, setMemindai] = useState(false);
  const [hasilPindai, setHasilPindai] = useState(null);
  const [aiField, setAiField] = useState({ kategori: false, warna: false });
  const [sudahReview, setSudahReview] = useState(false); // admin sudah memastikan kategori setelah pindai ragu
  const [seret, setSeret] = useState(false);
  const [adaFileBaru, setAdaFileBaru] = useState(false);
  const fileRef = useRef(null);
  const inputFileRef = useRef(null);

  const adaPerubahanForm = adaPerubahan(asli, nilai);
  useUnsavedGuard(adaPerubahanForm && tahap !== 'berhasil');

  const ubah = (kunci, isi) => {
    setNilai((n) => ({ ...n, [kunci]: isi }));
    setGalat((g) => ({ ...g, [kunci]: '' }));
    setGalatForm('');
    if (kunci === 'category_id') {
      setAiField((a) => ({ ...a, kategori: false }));
      setSudahReview(true);
    }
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
    setGalatForm('');
    try {
      const url = await perkecilFoto(file);
      fileRef.current = file;
      setAdaFileBaru(true);
      setNilai((n) => ({ ...n, foto_url: url, ai_detected_category: null, ai_detected_color: null }));
      setHasilPindai(null);
      setAiField({ kategori: false, warna: false });
      setSudahReview(false);
    } catch (e) {
      setGalatFoto(e.message);
    }
  };

  const hapusFoto = () => {
    fileRef.current = null;
    setAdaFileBaru(false);
    setGalatFoto('');
    setGalatForm('');
    setHasilPindai(null);
    setAiField({ kategori: false, warna: false });
    setSudahReview(false);
    setNilai((n) => ({ ...n, foto_url: null, ai_detected_category: null, ai_detected_color: null }));
  };

  const pindai = async () => {
    if (!fileRef.current) {
      setGalatFoto(t('Unggah foto pakaian terlebih dahulu sebelum memindai.', 'Please upload a clothing photo before scanning.'));
      return;
    }
    setMemindai(true);
    setGalatFoto('');
    try {
      const hasil = await pindaiFoto(fileRef.current);
      // Hasil yakin: kategori terisi otomatis. Hasil ragu (Perlu Review): kategori TIDAK diisi,
      // admin harus memilih sendiri dari Top 3 atau daftar kategori.
      const isiOtomatis = !hasil.perlu_review && Boolean(hasil.category_id);
      setNilai((n) => ({
        ...n,
        category_id: isiOtomatis ? hasil.category_id : aiField.kategori ? '' : n.category_id,
        warna: hasil.warna ?? n.warna,
        ai_detected_category: hasil.kategori,
        ai_detected_color: hasil.warna,
      }));
      setGalat((g) => ({ ...g, category_id: isiOtomatis ? '' : g.category_id, warna: hasil.warna ? '' : g.warna }));
      setAiField({ kategori: isiOtomatis, warna: Boolean(hasil.warna) });
      setSudahReview(false);
      setHasilPindai(hasil);
    } catch (e) {
      setGalatFoto(e.message);
      toast.gagal(e.message);
    } finally {
      setMemindai(false);
    }
  };

  // Tombol Simpan: validasi dulu, lalu tampilkan popup konfirmasi (belum menyimpan apa pun).
  const kirim = (e) => {
    e.preventDefault();
    const hasil = validasiProduk(nilai);
    setGalat(hasil);
    const pertama = URUTAN_FIELD.find((k) => hasil[k]);
    if (pertama) {
      setGalatForm(t('Data belum lengkap. Periksa kolom yang ditandai merah lalu simpan lagi.', 'Incomplete form. Please fix the highlighted fields and try again.'));
      document.getElementById(`${idForm}-${ID_FIELD[pertama]}`)?.focus();
      return;
    }
    if (!tambah && !adaPerubahan(asli, nilai)) {
      toast.info(t('Belum ada perubahan untuk disimpan.', 'No changes to save.'));
      return;
    }
    setGalatForm('');
    setTahap('konfirmasi');
  };

  // Tombol "Ya, Simpan" di popup konfirmasi: loading -> berhasil (atau kembali ke form bila gagal).
  const simpanSekarang = async () => {
    setTahap('memuat');
    setMemproses(true);
    try {
      const tersimpan = await onSimpan(nilai);
      setHasilSimpan({
        nama: tersimpan?.nama_produk ?? nilai.nama_produk.trim(),
        stok: Number(nilai.stok_pcs),
      });
      if (!tambah) {
        const nilaiTersimpan = {
          ...nilai,
          foto_url: tersimpan?.foto_url ?? nilai.foto_url ?? null,
        };
        setNilai(nilaiTersimpan);
        setAsli(nilaiTersimpan);
        fileRef.current = null;
        setAdaFileBaru(false);
      }
      setTahap('berhasil');
    } catch (err) {
      setTahap('tutup');
      if (err.fieldErrors) setGalat((g) => ({ ...g, ...err.fieldErrors }));
      setGalatForm(err.message);
      toast.gagal(err.message);
    } finally {
      setMemproses(false);
    }
  };

  // Tombol kiri di popup berhasil: Ubah = tetap di halaman, Tambah = form dikosongkan untuk produk berikutnya.
  const tutupBerhasil = () => {
    setTahap('tutup');
    if (tambah) {
      setNilai({ ...NILAI_KOSONG });
      setGalat({});
      setGalatForm('');
      setGalatFoto('');
      setHasilPindai(null);
      setAiField({ kategori: false, warna: false });
      setSudahReview(false);
      fileRef.current = null;
      setAdaFileBaru(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Tombol Batal: kalau ada perubahan, tanya dulu lewat popup "Perubahan belum disimpan".
  const batal = () => {
    if (adaPerubahanForm) setTanyaKeluar(true);
    else onBatal();
  };

  const idInput = (k) => `${idForm}-${k}`;
  const stokValid = nilai.stok_pcs !== '' && !validasiStok(nilai.stok_pcs);

  // Top 3 dan Perlu Review muncul setelah foto baru dipindai oleh AI (mode tambah maupun ubah).
  const top3 = hasilPindai?.top_kategori?.length ? hasilPindai.top_kategori : [];
  const perluReview = Boolean(hasilPindai?.perlu_review) && !sudahReview;

  const popup = (
    <>
      <DialogKonfirmasiSimpan
        buka={tahap === 'konfirmasi'}
        mode={mode}
        ringkasan={hitungPerubahan(tambah ? NILAI_KOSONG : asli, nilai)}
        onPeriksa={() => setTahap('tutup')}
        onSimpan={simpanSekarang}
      />
      <DialogMenyimpan buka={tahap === 'memuat'} />
      <DialogBerhasil
        buka={tahap === 'berhasil'}
        mode={mode}
        namaProduk={hasilSimpan?.nama ?? ''}
        stok={hasilSimpan?.stok ?? 0}
        labelTetap={tambah ? t('Tambah Produk Lagi', 'Add Another Product') : t('Tetap di Halaman', 'Stay Here')}
        onTetap={tutupBerhasil}
        onLihat={onLihatProduk ?? onBatal}
      />
      <DialogBelumDisimpan
        buka={tanyaKeluar}
        onKeluar={() => {
          setTanyaKeluar(false);
          onBatal();
        }}
        onLanjut={() => setTanyaKeluar(false)}
      />
    </>
  );

  const bidangDetail = (
    <>
      <div>
        <label htmlFor={idInput('nama_produk')} className="text-sm font-semibold text-slate-800">
          {t('Nama Produk', 'Product Name')}
        </label>
        <input
          id={idInput('nama_produk')}
          type="text"
          value={nilai.nama_produk}
          maxLength={80}
          onChange={(e) => ubah('nama_produk', e.target.value)}
          onBlur={() => nilai.nama_produk && cekSatuField('nama_produk')}
          placeholder={t('Contoh: Blouse Putih Lengan Balon', 'Example: White Puff Sleeve Blouse')}
          aria-invalid={Boolean(galat.nama_produk)}
          aria-describedby={galat.nama_produk ? idInput('galat-nama') : undefined}
          className={`mt-2 ${kelasInput(galat.nama_produk)}`}
        />
        <Galat id={idInput('galat-nama')}>{galat.nama_produk}</Galat>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className={top3.length > 0 ? 'sm:col-span-2' : ''}>
          <label htmlFor={idInput('category_id')} className="text-sm font-semibold text-slate-800">
            {t('Kategori', 'Category')}
            {aiField.kategori && <LencanaAI />}
            {perluReview && <LencanaReview />}
          </label>

          {top3.length > 0 && (
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p id={idInput('judul-top3')} className="text-xs font-semibold text-slate-600">
                {t('Rekomendasi AI: Top 3 kategori. Klik untuk memilih.', 'AI Suggestion: Top 3 categories. Click to select.')}
              </p>
              <div role="group" aria-labelledby={idInput('judul-top3')} className="mt-2 grid grid-cols-3 gap-2">
                {top3.map((item, i) => {
                  const aktif = String(nilai.category_id) === String(item.category_id);
                  return (
                    <button
                      key={item.category_id}
                      type="button"
                      aria-pressed={aktif}
                      onClick={() => ubah('category_id', String(item.category_id))}
                      className={`rounded-xl border px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                        aktif
                          ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/40'
                      }`}
                    >
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {t(`Peringkat ${i + 1}`, `Rank ${i + 1}`)}
                      </span>
                      <span className="mt-0.5 block text-sm font-bold text-slate-900">{labelKategori(item.kategori)}</span>
                      {item.skor !== null && (
                        <>
                          <span className="mt-0.5 block text-xs font-semibold text-slate-600">
                            {persen(item.skor)} {t('cocok', 'match')}
                          </span>
                          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                            <span
                              className={`block h-full rounded-full ${aktif ? 'bg-blue-600' : 'bg-slate-400'}`}
                              style={{ width: persen(item.skor) }}
                            />
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                {t('Tidak ada yang sesuai? Pilih kategori lain dari daftar di bawah.', 'None of these match? Pick another category from the dropdown below.')}
              </p>
            </div>
          )}

          <div className="relative mt-2">
            <select
              id={idInput('category_id')}
              value={nilai.category_id}
              onChange={(e) => ubah('category_id', e.target.value)}
              aria-invalid={Boolean(galat.category_id)}
              aria-describedby={galat.category_id ? idInput('galat-kategori') : undefined}
              className={`${kelasInput(galat.category_id)} appearance-none pr-10 ${nilai.category_id ? '' : 'text-slate-400'}`}
            >
              <option value="">{t('Pilih kategori', 'Select category')}</option>
              {KATEGORI_MASTER.map((k) => (
                <option key={k.id} value={k.id}>
                  {labelKategori(k.nama_kategori)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          <Galat id={idInput('galat-kategori')}>{galat.category_id}</Galat>
        </div>

        <div>
          <label htmlFor={idInput('warna')} className="text-sm font-semibold text-slate-800">
            {t('Warna', 'Color')}
            {aiField.warna && <LencanaAI />}
          </label>
          <input
            id={idInput('warna')}
            type="text"
            value={nilai.warna}
            maxLength={40}
            onChange={(e) => ubah('warna', e.target.value)}
            onBlur={() => nilai.warna && cekSatuField('warna')}
            placeholder={t('Contoh: Putih', 'Example: White')}
            aria-invalid={Boolean(galat.warna)}
            aria-describedby={galat.warna ? idInput('galat-warna') : undefined}
            className={`mt-2 ${kelasInput(galat.warna)}`}
          />
          <Galat id={idInput('galat-warna')}>{galat.warna}</Galat>
        </div>
      </div>

      <div>
        <div>
          <span id={idInput('label-ukuran')} tabIndex={-1} className="text-sm font-semibold text-slate-800 outline-none">
            {t('Ukuran', 'Size')}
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

        <div className="mt-5">
          <label htmlFor={idInput('stok_pcs')} className="text-sm font-semibold text-slate-800">
            {tambah ? t('Jumlah Stok Awal (pcs)', 'Initial Stock Quantity (pcs)') : t('Jumlah Stok (pcs)', 'Stock Quantity (pcs)')}
          </label>
          <div className="relative mt-2 max-w-[220px]">
            <input
              id={idInput('stok_pcs')}
              type="number"
              inputMode="numeric"
              min="0"
              max={BATAS_STOK_MAKS}
              step="1"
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
            {tambah
              ? t('Isi dengan bilangan bulat, minimal 0.', 'Enter a whole number, minimum 0.')
              : t('Bilangan bulat, minimal 0. Status stok akan diperbarui otomatis.', 'Whole number, minimum 0. Stock status updates automatically.')}
            {stokValid && <StatusBadge stok={Number(nilai.stok_pcs)} />}
          </p>
        </div>
      </div>
    </>
  );

  const aksi = (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-6">
      <button
        type="button"
        onClick={batal}
        disabled={memproses}
        className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {t('Batal', 'Cancel')}
      </button>
      <button
        type="submit"
        disabled={memproses}
        className="flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
      >
        {memproses ? (
          <>
            <Spinner /> {t('Menyimpan...', 'Saving...')}
          </>
        ) : tambah ? (
          t('Simpan Produk', 'Save Product')
        ) : (
          t('Simpan Perubahan', 'Save Changes')
        )}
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

  const bannerReview = perluReview && (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
      <div>
        <p className="font-bold">{t('Perlu Review', 'Needs Review')}</p>
        <p className="mt-0.5">
          {t(
            'AI kurang yakin dengan kategori pakaian ini, misalnya dress tanpa lengan yang bisa mirip blouse atau kemeja. Pastikan kategori sudah benar: pilih salah satu dari Top 3 di bawah atau pilih kategori lain dari daftar.',
            'AI has low confidence for this item category (e.g. a sleeveless dress resembling a blouse or shirt). Please verify by picking one of the Top 3 suggestions or choosing from the dropdown.',
          )}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <form onSubmit={kirim} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">{t('Foto Produk', 'Product Photo')}</h2>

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
                <img src={nilai.foto_url} alt={t('Pratinjau foto produk', 'Product photo preview')} className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={hapusFoto}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-red-600 shadow hover:bg-red-50"
                  >
                    <Trash2 size={13} /> {t('Hapus foto', 'Remove photo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => inputFileRef.current?.click()}
                    className="rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow hover:bg-white"
                  >
                    {t('Ganti foto', 'Change photo')}
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => inputFileRef.current?.click()}
                className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center"
              >
                <Camera size={34} strokeWidth={1.6} className="text-blue-600" />
                <span className="text-sm font-semibold text-slate-800">
                  {t('Unggah atau ambil foto pakaian', 'Upload or capture clothing photo')}
                </span>
                <span className="text-xs text-slate-500">{t('JPG atau PNG, maksimal 5 MB', 'JPG or PNG, max 5 MB')}</span>
              </button>
            )}
            <input
              ref={inputFileRef}
              type="file"
              accept="image/jpeg,image/png"
              capture="environment"
              className="sr-only"
              tabIndex={-1}
              aria-label={t('Pilih file foto produk', 'Choose product photo file')}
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
            disabled={memindai || !adaFileBaru}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {memindai ? (
              <>
                <Spinner /> {t('Memindai foto...', 'Scanning photo...')}
              </>
            ) : (
              <>
                <ScanLine size={16} /> {t('Pindai Foto Produk', 'Scan Product Photo')}
              </>
            )}
          </button>

          {!tambah && nilai.foto_url && !adaFileBaru && (
            <p className="mt-2.5 text-xs text-slate-500">
              {t(
                'Klik "Ganti foto" untuk mengganti gambar produk atau memindai ulang kategori & warna dengan AI.',
                'Click "Change photo" to replace the product image or re-scan category & color with AI.',
              )}
            </p>
          )}

          {hasilPindai && (
            <p
              role="status"
              className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                hasilPindai.perlu_review
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {hasilPindai.perlu_review ? (
                isEn ? (
                  <>
                    {hasilPindai.warna && (
                      <>
                        Detected color: <strong>{labelWarna(hasilPindai.warna)}</strong>.{' '}
                      </>
                    )}
                    Category has low confidence and <strong>needs review</strong>. Check the Top 3 suggestions on the right.
                  </>
                ) : (
                  <>
                    {hasilPindai.warna && (
                      <>
                        Warna terdeteksi: <strong>{hasilPindai.warna}</strong>.{' '}
                      </>
                    )}
                    Kategori masih ragu dan <strong>perlu direview</strong>. Lihat rekomendasi Top 3 pada kolom Kategori di sebelah
                    kanan.
                  </>
                )
              ) : isEn ? (
                <>
                  Scan result: category <strong>{labelKategori(hasilPindai.kategori)}</strong>, color{' '}
                  <strong>{labelWarna(hasilPindai.warna)}</strong>. The form on the right has been auto-filled and can still be edited.
                </>
              ) : (
                <>
                  Hasil pindai: kategori <strong>{hasilPindai.kategori}</strong>, warna <strong>{hasilPindai.warna}</strong>.
                  Formulir di sebelah kanan terisi otomatis dan masih bisa diubah.
                </>
              )}
            </p>
          )}
        </section>

        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              {tambah ? t('Detail Produk', 'Product Details') : t('Ubah Data Produk', 'Edit Product Details')}
            </h2>
            {!tambah && asli.nama_produk && (
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {t('Mengubah:', 'Editing:')} {asli.nama_produk}
              </span>
            )}
          </div>
          {banner}
          {bannerReview}
          {bidangDetail}
          {aksi}
        </section>
      </form>
      {popup}
    </>
  );
}