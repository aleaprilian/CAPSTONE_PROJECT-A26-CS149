import { useEffect, useId, useRef } from 'react';
import Spinner from './Spinner.jsx';

const nada = {
  primary: { ikon: 'bg-blue-100 text-blue-600', tombol: 'bg-blue-600 hover:bg-blue-700' },
  danger: { ikon: 'bg-red-100 text-red-600', tombol: 'bg-red-600 hover:bg-red-700' },
};

/**
 * Dialog konfirmasi (hapus produk, keluar dari akun).
 * Fokus awal pada tombol Batal, Tab terkunci di dalam dialog, Esc membatalkan,
 * dan fokus dikembalikan ke elemen pemicu saat ditutup.
 */
export default function ConfirmDialog({
  buka,
  ikon: Ikon,
  judul,
  deskripsi,
  labelBatal = 'Batal',
  labelKonfirmasi,
  labelMemproses = 'Memproses...',
  nadaTombol = 'primary',
  memproses = false,
  galat = '',
  onKonfirmasi,
  onBatal,
}) {
  const idJudul = useId();
  const idDeskripsi = useId();
  const kotakRef = useRef(null);
  const batalRef = useRef(null);
  const pemicuRef = useRef(null);

  useEffect(() => {
    if (!buka) return undefined;
    pemicuRef.current = document.activeElement;
    batalRef.current?.focus();
    const overflowLama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const tanganiTombol = (e) => {
      if (e.key === 'Escape' && !memproses) {
        e.stopPropagation();
        onBatal();
      }
      if (e.key === 'Tab' && kotakRef.current) {
        const fokusable = [...kotakRef.current.querySelectorAll('button:not([disabled])')];
        if (fokusable.length === 0) return;
        const pertama = fokusable[0];
        const terakhir = fokusable[fokusable.length - 1];
        if (e.shiftKey && document.activeElement === pertama) {
          e.preventDefault();
          terakhir.focus();
        } else if (!e.shiftKey && document.activeElement === terakhir) {
          e.preventDefault();
          pertama.focus();
        }
      }
    };
    document.addEventListener('keydown', tanganiTombol);
    return () => {
      document.removeEventListener('keydown', tanganiTombol);
      document.body.style.overflow = overflowLama;
      pemicuRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka, memproses]);

  if (!buka) return null;
  const warna = nada[nadaTombol];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50"
        onClick={() => !memproses && onBatal()}
        aria-hidden="true"
      />
      <div
        ref={kotakRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        aria-describedby={idDeskripsi}
        className="relative w-full max-w-[400px] rounded-3xl bg-white p-7 text-center shadow-2xl"
      >
        <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${warna.ikon}`}>
          <Ikon size={22} strokeWidth={1.8} />
        </div>
        <h2 id={idJudul} className="mt-4 text-lg font-bold text-slate-900">
          {judul}
        </h2>
        <p id={idDeskripsi} className="mt-2 text-sm leading-relaxed text-slate-500">
          {deskripsi}
        </p>

        {galat && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-sm text-red-700">
            {galat}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            ref={batalRef}
            type="button"
            onClick={onBatal}
            disabled={memproses}
            className="h-11 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {labelBatal}
          </button>
          <button
            type="button"
            onClick={onKonfirmasi}
            disabled={memproses}
            className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-70 ${warna.tombol}`}
          >
            {memproses ? (
              <>
                <Spinner /> {labelMemproses}
              </>
            ) : (
              labelKonfirmasi
            )}
          </button>
        </div>
      </div>
    </div>
  );
}