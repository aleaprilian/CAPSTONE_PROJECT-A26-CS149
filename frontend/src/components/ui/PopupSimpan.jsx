import { useEffect, useId, useRef } from 'react';
import { CircleCheck, LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import StatusBadge from '../admin/StatusBadge.jsx';

const NADA = {
  biru: 'bg-blue-100 text-blue-600',
  hijau: 'bg-emerald-100 text-emerald-600',
  kuning: 'bg-amber-100 text-amber-700',
};

const tombol =
  'h-11 flex-1 rounded-xl px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const tombolLuar = `${tombol} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const tombolUtama = `${tombol} bg-blue-600 text-white hover:bg-blue-700`;
const tombolBahayaLuar = `${tombol} border border-red-200 bg-white text-red-600 hover:bg-red-50`;

/* Kerangka bersama: latar gelap + kartu putih + ikon bulat + judul + tombol. */
function Kerangka({ ikon: Ikon, nada, putar = false, judul, deskripsi, bisaDitutup = true, onTutup, children, aksi }) {
  const idJudul = useId();
  const kotakRef = useRef(null);

  useEffect(() => {
    const lama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    kotakRef.current?.querySelector('button:not([disabled])')?.focus();
    return () => {
      document.body.style.overflow = lama;
    };
  }, []);

  useEffect(() => {
    const tekan = (e) => {
      if (e.key === 'Escape' && bisaDitutup) {
        e.stopPropagation();
        onTutup?.();
      }
      if (e.key === 'Tab' && kotakRef.current) {
        const daftar = [...kotakRef.current.querySelectorAll('button:not([disabled])')];
        if (daftar.length === 0) {
          e.preventDefault();
          return;
        }
        const pertama = daftar[0];
        const terakhir = daftar[daftar.length - 1];
        if (e.shiftKey && document.activeElement === pertama) {
          e.preventDefault();
          terakhir.focus();
        } else if (!e.shiftKey && document.activeElement === terakhir) {
          e.preventDefault();
          pertama.focus();
        }
      }
    };
    document.addEventListener('keydown', tekan);
    return () => document.removeEventListener('keydown', tekan);
  }, [bisaDitutup, onTutup]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50"
        onClick={() => bisaDitutup && onTutup?.()}
        aria-hidden="true"
      />
      <div
        ref={kotakRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        className="relative max-h-[92vh] w-full max-w-[440px] overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl"
      >
        <div className="flex flex-col items-center text-center">
          <div className={`flex h-14 w-14 items-center justify-center rounded-full ${NADA[nada]}`}>
            <Ikon size={26} strokeWidth={1.8} className={putar ? 'animate-spin' : ''} />
          </div>
          <h2 id={idJudul} className="mt-4 text-lg font-bold text-slate-900">
            {judul}
          </h2>
          {deskripsi && <p className="mt-2 text-sm leading-relaxed text-slate-500">{deskripsi}</p>}
        </div>
        {children}
        <div className="mt-6 flex gap-3">{aksi}</div>
      </div>
    </div>
  );
}

/* Satu baris ringkasan. Nilai berisi banyak baris (pakai \n) ditampilkan bertumpuk. */
function BarisRingkasan({ p, tambah }) {
  const gabungan = `${p.lama ?? ''}${p.baru ?? ''}`;
  const banyak = gabungan.includes('\n') || gabungan.length > 34;
  let isi;
  if (p.info) {
    // Baris keterangan (mis. dampak stok): tampil apa adanya, tanpa coretan.
    isi = <span className="whitespace-pre-line break-words text-right text-slate-800">{p.baru}</span>;
  } else if (!tambah && p.berubah && banyak) {
    isi = (
      <span className="break-words text-right leading-snug">
        <s className="block whitespace-pre-line text-xs text-slate-400">{p.lama}</s>
        <b className="block whitespace-pre-line text-slate-900">{p.baru}</b>
      </span>
    );
  } else if (!tambah && p.berubah) {
    isi = (
      <span className="break-words text-right">
        <s className="text-slate-400">{p.lama}</s>
        {' → '}
        <b className="text-slate-900">{p.baru}</b>
      </span>
    );
  } else {
    isi = (
      <span className="whitespace-pre-line break-words text-right text-slate-800">
        {p.baru}
        {!tambah && <i className="ml-1.5 text-xs text-slate-400">(tidak berubah)</i>}
      </span>
    );
  }
  return (
    <li className="flex items-start justify-between gap-4 px-3.5 py-2.5">
      <span className="shrink-0 text-slate-500">{p.label}</span>
      {isi}
    </li>
  );
}

/* 1. Simpan: ringkasan perubahan (nilai lama dicoret).
   Tanpa props judul/deskripsi, teksnya untuk produk. Halaman lain mengisi sendiri. */
export function DialogKonfirmasiSimpan({
  buka,
  mode,
  ringkasan,
  onPeriksa,
  onSimpan,
  judul,
  deskripsi,
  labelPeriksa = 'Periksa Lagi',
  labelSimpan = 'Ya, Simpan',
}) {
  if (!buka) return null;
  const tambah = mode === 'tambah';
  return (
    <Kerangka
      ikon={Save}
      nada="biru"
      judul={judul ?? (tambah ? 'Simpan produk baru?' : 'Simpan perubahan produk?')}
      deskripsi={
        deskripsi ??
        (tambah
          ? 'Periksa kembali data produk berikut sebelum disimpan.'
          : 'Periksa kembali ringkasan perubahan berikut sebelum disimpan.')
      }
      onTutup={onPeriksa}
      aksi={
        <>
          <button type="button" className={tombolLuar} onClick={onPeriksa}>
            {labelPeriksa}
          </button>
          <button type="button" className={tombolUtama} onClick={onSimpan}>
            {labelSimpan}
          </button>
        </>
      }
    >
      <ul className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
        {ringkasan.map((p) => (
          <BarisRingkasan key={p.label} p={p} tambah={tambah} />
        ))}
      </ul>
    </Kerangka>
  );
}

/* 2. Loading: tidak bisa ditutup */
export function DialogMenyimpan({
  buka,
  judul = 'Menyimpan perubahan…',
  deskripsi = 'Mohon tunggu sebentar dan jangan tutup halaman ini.',
  labelProses = 'Menyimpan…',
}) {
  if (!buka) return null;
  return (
    <Kerangka
      ikon={LoaderCircle}
      putar
      nada="biru"
      judul={judul}
      deskripsi={deskripsi}
      bisaDitutup={false}
      aksi={
        <>
          <button type="button" className={tombolLuar} disabled>
            Batal
          </button>
          <button type="button" className={tombolUtama} disabled>
            {labelProses}
          </button>
        </>
      }
    >
      <div
        role="progressbar"
        aria-label={labelProses}
        className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600" />
      </div>
    </Kerangka>
  );
}

/* 3. Berhasil disimpan.
   - Produk: kirim mode, namaProduk, stok (teks dan lencana status stok otomatis).
   - Halaman lain: kirim judul, deskripsi, dan children (isi tambahan).
   - labelTetap={null} menampilkan satu tombol saja (mis. setelah menghapus). */
export function DialogBerhasil({
  buka,
  mode,
  namaProduk,
  stok,
  judul,
  deskripsi,
  labelTetap = 'Tetap di Halaman',
  labelLihat = 'Lihat Produk',
  onTetap,
  onLihat,
  children,
}) {
  if (!buka) return null;
  const tambah = mode === 'tambah';
  const satuTombol = labelTetap === null;
  const teksBawaan = tambah ? (
    <>
      Produk <b className="text-slate-800">{namaProduk}</b> sudah ditambahkan ke daftar stok.
    </>
  ) : (
    <>
      Data <b className="text-slate-800">{namaProduk}</b> sudah diperbarui.
    </>
  );
  return (
    <Kerangka
      ikon={CircleCheck}
      nada="hijau"
      judul={judul ?? (tambah ? 'Produk berhasil disimpan' : 'Perubahan berhasil disimpan')}
      deskripsi={deskripsi ?? teksBawaan}
      onTutup={satuTombol ? onLihat : onTetap}
      aksi={
        <>
          {!satuTombol && (
            <button type="button" className={tombolLuar} onClick={onTetap}>
              {labelTetap}
            </button>
          )}
          <button type="button" className={tombolUtama} onClick={onLihat}>
            {labelLihat}
          </button>
        </>
      }
    >
      {children ??
        (stok !== undefined && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-600">
            {tambah ? 'Status stok:' : 'Status stok diperbarui:'} <StatusBadge stok={stok} />
          </p>
        ))}
    </Kerangka>
  );
}

/* 4. Perubahan belum disimpan */
export function DialogBelumDisimpan({
  buka,
  onKeluar,
  onLanjut,
  judul = 'Perubahan belum disimpan',
  deskripsi = 'Jika keluar sekarang, semua perubahan akan hilang.',
  labelKeluar = 'Keluar Tanpa Simpan',
  labelLanjut = 'Lanjut Mengedit',
}) {
  if (!buka) return null;
  return (
    <Kerangka
      ikon={TriangleAlert}
      nada="kuning"
      judul={judul}
      deskripsi={deskripsi}
      onTutup={onLanjut}
      aksi={
        <>
          <button type="button" className={tombolBahayaLuar} onClick={onKeluar}>
            {labelKeluar}
          </button>
          <button type="button" className={tombolUtama} onClick={onLanjut}>
            {labelLanjut}
          </button>
        </>
      }
    />
  );
} 