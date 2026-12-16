import { useEffect, useState } from 'react';
import Spinner from '../ui/Spinner.jsx';
import { BATAS_STOK_MAKS } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

export default function DialogRestock({ item, onBatal, onSimpan }) {
  const { t, isEn, labelUkuran } = useBahasa();
  const [jumlah, setJumlah] = useState(String(item.saran));
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    const tekan = (e) => e.key === 'Escape' && !menyimpan && onBatal();
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [menyimpan, onBatal]);

  const angka = Number(jumlah);
  const maks = BATAS_STOK_MAKS - item.stok_pcs;
  const sah = /^\d+$/.test(jumlah.trim()) && angka >= 1 && angka <= maks;

  const kirim = async (e) => {
    e.preventDefault();
    if (!sah || menyimpan) return;
    setMenyimpan(true);
    await onSimpan(item, angka);
    setMenyimpan(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <form
        onSubmit={kirim}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-restock"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
      >
        <h3 id="judul-restock" className="text-lg font-bold">
          {t('Tambah Stok Masuk', 'Add Incoming Stock')}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {item.nama_produk} · {labelUkuran(item.ukuran)}
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          {t('Jumlah masuk (pcs)', 'Incoming quantity (pcs)')}
          <input
            autoFocus
            type="text"
            inputMode="numeric"
            value={jumlah}
            onChange={(e) => setJumlah(e.target.value)}
            aria-invalid={!sah}
            className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </label>
        {sah ? (
          <p className="mt-3 text-sm text-slate-600">
            {isEn ? (
              <>Stock will increase from {item.stok_pcs} pcs to <b>{item.stok_pcs + angka} pcs</b>.</>
            ) : (
              <>Stok {item.stok_pcs} pcs akan menjadi <b>{item.stok_pcs + angka} pcs</b>.</>
            )}
          </p>
        ) : (
          <p role="alert" className="mt-3 text-xs text-red-600">
            {t(`Isi bilangan bulat antara 1 dan ${maks}.`, `Enter a whole number between 1 and ${maks}.`)}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onBatal}
            disabled={menyimpan}
            className="h-11 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={!sah || menyimpan}
            className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {menyimpan && <Spinner />}
            {menyimpan ? t('Menyimpan...', 'Saving...') : t('Simpan', 'Save')}
          </button>
        </div>
      </form>
    </div>
  );
}