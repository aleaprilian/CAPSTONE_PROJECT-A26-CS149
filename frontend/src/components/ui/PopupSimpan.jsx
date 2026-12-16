import * as Dialog from '@radix-ui/react-dialog';
import { CircleCheck, LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import StatusBadge from '../admin/StatusBadge.jsx';
import { useBahasa } from '../../i18n/index.js';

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

/* Kerangka bersama berbasis Radix UI Dialog: latar gelap + kartu putih + ikon bulat + judul + tombol. */
function Kerangka({ ikon: Ikon, nada, putar = false, judul, deskripsi, bisaDitutup = true, onTutup, children, aksi }) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && bisaDitutup) onTutup?.();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/50" />
        <Dialog.Content
          {...(deskripsi ? {} : { 'aria-describedby': undefined })}
          onEscapeKeyDown={(e) => {
            if (!bisaDitutup) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (!bisaDitutup) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (!bisaDitutup) e.preventDefault();
          }}
          className="fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl focus:outline-none"
        >
          <div className="flex flex-col items-center text-center">
            <div className={`flex h-14 w-14 items-center justify-center rounded-full ${NADA[nada]}`}>
              <Ikon size={26} strokeWidth={1.8} className={putar ? 'animate-spin' : ''} />
            </div>
            <Dialog.Title className="mt-4 text-lg font-bold text-slate-900">
              {judul}
            </Dialog.Title>
            {deskripsi && (
              <Dialog.Description className="mt-2 text-sm leading-relaxed text-slate-500">
                {deskripsi}
              </Dialog.Description>
            )}
          </div>
          {children}
          <div className="mt-6 flex gap-3">{aksi}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* Satu baris ringkasan. Nilai berisi banyak baris (pakai \n) ditampilkan bertumpuk. */
function BarisRingkasan({ p, tambah }) {
  const { t } = useBahasa();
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
        {!tambah && <i className="ml-1.5 text-xs text-slate-400">{t('(tidak berubah)', '(unchanged)')}</i>}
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
  labelPeriksa,
  labelSimpan,
}) {
  const { t } = useBahasa();
  if (!buka) return null;
  const tambah = mode === 'tambah';
  return (
    <Kerangka
      ikon={Save}
      nada="biru"
      judul={judul ?? (tambah ? t('Simpan produk baru?', 'Save new product?') : t('Simpan perubahan produk?', 'Save product changes?'))}
      deskripsi={
        deskripsi ??
        (tambah
          ? t('Periksa kembali data produk berikut sebelum disimpan.', 'Please review the following product details before saving.')
          : t('Periksa kembali ringkasan perubahan berikut sebelum disimpan.', 'Please review the following changes before saving.'))
      }
      onTutup={onPeriksa}
      aksi={
        <>
          <button type="button" className={tombolLuar} onClick={onPeriksa}>
            {labelPeriksa ?? t('Periksa Lagi', 'Review Again')}
          </button>
          <button type="button" className={tombolUtama} onClick={onSimpan}>
            {labelSimpan ?? t('Ya, Simpan', 'Yes, Save')}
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
  judul,
  deskripsi,
  labelProses,
}) {
  const { t } = useBahasa();
  if (!buka) return null;
  const teksProses = labelProses ?? t('Menyimpan…', 'Saving…');
  return (
    <Kerangka
      ikon={LoaderCircle}
      putar
      nada="biru"
      judul={judul ?? t('Menyimpan perubahan…', 'Saving changes…')}
      deskripsi={deskripsi ?? t('Mohon tunggu sebentar dan jangan tutup halaman ini.', 'Please wait a moment and do not close this page.')}
      bisaDitutup={false}
      aksi={
        <>
          <button type="button" className={tombolLuar} disabled>
            {t('Batal', 'Cancel')}
          </button>
          <button type="button" className={tombolUtama} disabled>
            {teksProses}
          </button>
        </>
      }
    >
      <div
        role="progressbar"
        aria-label={teksProses}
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
  labelTetap,
  labelLihat,
  onTetap,
  onLihat,
  children,
}) {
  const { t, isEn } = useBahasa();
  if (!buka) return null;
  const tambah = mode === 'tambah';
  const satuTombol = labelTetap === null;
  const teksBawaan = tambah ? (
    isEn ? (
      <>
        Product <b className="text-slate-800">{namaProduk}</b> has been added to inventory.
      </>
    ) : (
      <>
        Produk <b className="text-slate-800">{namaProduk}</b> sudah ditambahkan ke daftar stok.
      </>
    )
  ) : isEn ? (
    <>
      Product <b className="text-slate-800">{namaProduk}</b> has been updated.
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
      judul={judul ?? (tambah ? t('Produk berhasil disimpan', 'Product saved successfully') : t('Perubahan berhasil disimpan', 'Changes saved successfully'))}
      deskripsi={deskripsi ?? teksBawaan}
      onTutup={satuTombol ? onLihat : onTetap}
      aksi={
        <>
          {!satuTombol && (
            <button type="button" className={tombolLuar} onClick={onTetap}>
              {labelTetap ?? t('Tetap di Halaman', 'Stay Here')}
            </button>
          )}
          <button type="button" className={tombolUtama} onClick={onLihat}>
            {labelLihat ?? t('Lihat Produk', 'View Products')}
          </button>
        </>
      }
    >
      {children ??
        (stok !== undefined && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-600">
            {tambah ? t('Status stok:', 'Stock status:') : t('Status stok diperbarui:', 'Updated stock status:')} <StatusBadge stok={stok} />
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
  judul,
  deskripsi,
  labelKeluar,
  labelLanjut,
}) {
  const { t } = useBahasa();
  if (!buka) return null;
  return (
    <Kerangka
      ikon={TriangleAlert}
      nada="kuning"
      judul={judul ?? t('Perubahan belum disimpan', 'Unsaved changes')}
      deskripsi={deskripsi ?? t('Jika keluar sekarang, semua perubahan akan hilang.', 'If you leave now, all unsaved changes will be lost.')}
      onTutup={onLanjut}
      aksi={
        <>
          <button type="button" className={tombolBahayaLuar} onClick={onKeluar}>
            {labelKeluar ?? t('Keluar Tanpa Simpan', 'Leave Without Saving')}
          </button>
          <button type="button" className={tombolUtama} onClick={onLanjut}>
            {labelLanjut ?? t('Lanjut Mengedit', 'Continue Editing')}
          </button>
        </>
      }
    />
  );
} 