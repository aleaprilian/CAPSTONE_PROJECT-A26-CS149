import { useEffect, useState } from 'react';
import { Clock, PencilLine, RotateCcw } from 'lucide-react';
import { formatWaktu } from '../../services/transaksiMock.js';

/**
 * Tanggal dan Waktu transaksi.
 * - Mode "otomatis": menampilkan waktu sekarang dan terus diperbarui; waktu diambil saat disimpan.
 * - Mode "manual": input datetime-local yang bisa diubah; tombol "Gunakan Waktu Sekarang" kembali ke otomatis.
 */
export default function InputWaktuTransaksi({ id = 'waktu-transaksi', mode, nilaiManual, onUbahMode, onUbahNilai, galat, petunjukManual }) {
  const [sekarang, setSekarang] = useState(Date.now());
  const manual = mode === 'manual';

  useEffect(() => {
    if (manual) return undefined;
    const jam = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(jam);
  }, [manual]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          Tanggal dan Waktu
        </label>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
            manual ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full bg-current ${manual ? '' : 'motion-safe:animate-pulse'}`} />
          {manual ? 'Manual' : 'Otomatis'}
        </span>
      </div>

      <div
        className={`mt-2 flex h-12 items-center gap-2.5 rounded-xl border pl-4 pr-1.5 ${
          galat
            ? 'border-red-400 bg-white'
            : manual
              ? 'border-amber-400 bg-white ring-3 ring-amber-100'
              : 'border-slate-200 bg-slate-100'
        }`}
      >
        <Clock size={17} className="shrink-0 text-slate-500" strokeWidth={1.8} />
        {manual ? (
          <input
            id={id}
            type="datetime-local"
            value={nilaiManual}
            onChange={(e) => onUbahNilai(e.target.value)}
            aria-invalid={Boolean(galat)}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm tabular-nums text-slate-900 outline-none"
          />
        ) : (
          <>
            <output id={id} className="min-w-0 flex-1 text-sm tabular-nums text-slate-700">
              {formatWaktu(sekarang)}
            </output>
            <button
              type="button"
              onClick={() => onUbahMode('manual')}
              title="Ubah tanggal dan waktu secara manual"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-600"
            >
              <PencilLine size={14} /> Ubah
            </button>
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {manual
            ? petunjukManual ?? 'Mode manual aktif. Isi tanggal dan waktu transaksi.'
            : 'Terisi otomatis sesuai waktu sekarang. Klik Ubah untuk mengisi manual.'}
        </span>
        {manual && (
          <button
            type="button"
            onClick={() => onUbahMode('otomatis')}
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-blue-600 hover:text-blue-700"
          >
            <RotateCcw size={13} strokeWidth={2.2} /> Gunakan Waktu Sekarang
          </button>
        )}
      </div>

      {galat && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {galat}
        </p>
      )}
    </div>
  );
}