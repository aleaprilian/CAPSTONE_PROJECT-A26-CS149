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

/* 1. Simpan: ringkasan perubahan (nilai lama dicoret) */
export function DialogKonfirmasiSimpan({ buka, mode, ringkasan, onPeriksa, onSimpan }) {
  if (!buka) return null;
  const tambah = mode === 'tambah';
  return (
    <Kerangka
      ikon={Save}
      nada="biru"
      judul={tambah ? 'Simpan produk baru?' : 'Simpan perubahan produk?'}
      deskripsi={
        tambah
          ? 'Periksa kembali data produk berikut sebelum disimpan.'
          : 'Periksa kembali ringkasan perubahan berikut sebelum disimpan.'
      }
      onTutup={onPeriksa}
      aksi={
        <>
          <button type="button" className={tombolLuar} onClick={onPeriksa}>
            Periksa Lagi
          </button>
          <button type="button" className={tombolUtama} onClick={onSimpan}>
            Ya, Simpan
          </button>
        </>
      }
    >
      <ul className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
        {ringkasan.map((p) => (
          <li key={p.label} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
            <span className="shrink-0 text-slate-500">{p.label}</span>
            {!tambah && p.berubah ? (
              <span className="break-words text-right">
                <s className="text-slate-400">{p.lama}</s>
                {' → '}
                <b className="text-slate-900">{p.baru}</b>
              </span>
            ) : (
              <span className="break-words text-right text-slate-800">
                {p.baru}
                {!tambah && <i className="ml-1.5 text-xs text-slate-400">(tidak berubah)</i>}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Kerangka>
  );
}

/* 2. Loading: tidak bisa ditutup */
export function DialogMenyimpan({ buka }) {
  if (!buka) return null;
  return (
    <Kerangka
      ikon={LoaderCircle}
      putar
      nada="biru"
      judul="Menyimpan perubahan…"
      deskripsi="Mohon tunggu sebentar dan jangan tutup halaman ini."
      bisaDitutup={false}
      aksi={
        <>
          <button type="button" className={tombolLuar} disabled>
            Batal
          </button>
          <button type="button" className={tombolUtama} disabled>
            Menyimpan…
          </button>
        </>
      }
    >
      <div
        role="progressbar"
        aria-label="Menyimpan"
        className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600" />
      </div>
    </Kerangka>
  );
}

/* 3. Berhasil disimpan */
export function DialogBerhasil({ buka, mode, namaProduk, stok, labelTetap, onTetap, onLihat }) {
  if (!buka) return null;
  const tambah = mode === 'tambah';
  return (
    <Kerangka
      ikon={CircleCheck}
      nada="hijau"
      judul={tambah ? 'Produk berhasil disimpan' : 'Perubahan berhasil disimpan'}
      deskripsi={
        tambah ? (
          <>
            Produk <b className="text-slate-800">{namaProduk}</b> sudah ditambahkan ke daftar stok.
          </>
        ) : (
          <>
            Data <b className="text-slate-800">{namaProduk}</b> sudah diperbarui.
          </>
        )
      }
      onTutup={onTetap}
      aksi={
        <>
          <button type="button" className={tombolLuar} onClick={onTetap}>
            {labelTetap}
          </button>
          <button type="button" className={tombolUtama} onClick={onLihat}>
            Lihat Produk
          </button>
        </>
      }
    >
      <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-600">
        {tambah ? 'Status stok:' : 'Status stok diperbarui:'} <StatusBadge stok={stok} />
      </p>
    </Kerangka>
  );
}

/* 4. Perubahan belum disimpan */
export function DialogBelumDisimpan({ buka, onKeluar, onLanjut }) {
  if (!buka) return null;
  return (
    <Kerangka
      ikon={TriangleAlert}
      nada="kuning"
      judul="Perubahan belum disimpan"
      deskripsi="Jika keluar sekarang, semua perubahan akan hilang."
      onTutup={onLanjut}
      aksi={
        <>
          <button type="button" className={tombolBahayaLuar} onClick={onKeluar}>
            Keluar Tanpa Simpan
          </button>
          <button type="button" className={tombolUtama} onClick={onLanjut}>
            Lanjut Mengedit
          </button>
        </>
      }
    />
  );
}