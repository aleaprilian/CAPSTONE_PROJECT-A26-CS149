import { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import Spinner from './Spinner.jsx';
import { useBahasa } from '../../i18n/index.js';

const nada = {
  primary: { ikon: 'bg-blue-100 text-blue-600', tombol: 'bg-blue-600 hover:bg-blue-700' },
  danger: { ikon: 'bg-red-100 text-red-600', tombol: 'bg-red-600 hover:bg-red-700' },
};

/**
 * Dialog konfirmasi berbasis Radix UI Dialog (hapus produk, keluar dari akun).
 * Focus trap, kunci scroll, penutupan via Esc, dan pemulihan fokus ditangani otomatis oleh Radix UI.
 */
export default function ConfirmDialog({
  buka,
  ikon: Ikon,
  judul,
  deskripsi,
  labelBatal,
  labelKonfirmasi,
  labelMemproses,
  nadaTombol = 'primary',
  memproses = false,
  galat = '',
  onKonfirmasi,
  onBatal,
}) {
  const { t } = useBahasa();
  const batalRef = useRef(null);
  const warna = nada[nadaTombol];
  const teksBatal = labelBatal ?? t('Batal', 'Cancel');
  const teksMemproses = labelMemproses ?? t('Memproses...', 'Processing...');

  return (
    <Dialog.Root
      open={Boolean(buka)}
      onOpenChange={(open) => {
        if (!open && !memproses) onBatal?.();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/50" />
        <Dialog.Content
          role="alertdialog"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            batalRef.current?.focus();
          }}
          onEscapeKeyDown={(e) => {
            if (memproses) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (memproses) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (memproses) e.preventDefault();
          }}
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-white p-7 text-center shadow-2xl focus:outline-none"
        >
          <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${warna.ikon}`}>
            {Ikon && <Ikon size={22} strokeWidth={1.8} />}
          </div>
          <Dialog.Title className="mt-4 text-lg font-bold text-slate-900">
            {judul}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-slate-500">
            {deskripsi}
          </Dialog.Description>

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
              {teksBatal}
            </button>
            <button
              type="button"
              onClick={onKonfirmasi}
              disabled={memproses}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-70 ${warna.tombol}`}
            >
              {memproses ? (
                <>
                  <Spinner /> {teksMemproses}
                </>
              ) : (
                labelKonfirmasi
              )}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
