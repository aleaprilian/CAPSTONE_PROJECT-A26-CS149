import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useBahasa } from '../../i18n/index.js';

// Kolom kata sandi dengan tombol tampilkan/sembunyikan.
export default function KolomKataSandi({ id, label, nilai, onUbah, placeholder, galat, autoComplete = 'new-password' }) {
  const { t } = useBahasa();
  const [lihatKataSandi, setLihatKataSandi] = useState(false);
  const idGalat = `${id}-galat`;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label}
      </label>
      <div className="relative mt-2">
        <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          type={lihatKataSandi ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(galat)}
          aria-describedby={galat ? idGalat : undefined}
          className={`h-12 w-full rounded-xl border bg-white pl-11 pr-12 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
            galat ? 'border-red-400' : 'border-slate-200'
          }`}
        />
        <button
          type="button"
          onClick={() => setLihatKataSandi((v) => !v)}
          aria-label={lihatKataSandi ? t(`Sembunyikan ${label}`, `Hide ${label}`) : t(`Tampilkan ${label}`, `Show ${label}`)}
          aria-pressed={lihatKataSandi}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
        >
          {lihatKataSandi ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {galat && (
        <p id={idGalat} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {galat}
        </p>
      )}
    </div>
  );
}