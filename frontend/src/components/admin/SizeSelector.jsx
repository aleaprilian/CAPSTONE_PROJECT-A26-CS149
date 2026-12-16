import { UKURAN_OPSI } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

// Pilihan ukuran satu-dari-banyak (S, M, L, XL, Semua Ukuran) dengan aksesibilitas radiogroup.
export default function SizeSelector({ nilai, onUbah, idLabel, galat, idGalat }) {
  const { labelUkuran } = useBahasa();

  return (
    <div role="radiogroup" aria-labelledby={idLabel} aria-invalid={Boolean(galat)} aria-describedby={galat ? idGalat : undefined} className="flex flex-wrap gap-2.5">
      {UKURAN_OPSI.map((u) => {
        const aktif = nilai === u;
        return (
          <button
            key={u}
            type="button"
            role="radio"
            aria-checked={aktif}
            onClick={() => onUbah(u)}
            className={`h-11 rounded-xl border px-5 text-sm font-semibold transition-colors ${
              aktif
                ? 'border-blue-600 bg-blue-600 text-white'
                : galat
                  ? 'border-red-300 bg-white text-slate-700 hover:bg-slate-50'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            } ${u === 'Semua Ukuran' ? 'px-6' : 'min-w-[52px]'}`}
          >
            {labelUkuran(u)}
          </button>
        );
      })}
    </div>
  );
}