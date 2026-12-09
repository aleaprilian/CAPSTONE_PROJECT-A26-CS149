import { useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { useKanalAktif } from '../../context/PengaturanContext.jsx';

/**
 * Pilihan Kanal Penjualan untuk halaman Transaksi.
 * Opsinya otomatis mengikuti daftar Kanal Aktif di halaman Profil.
 *
 * Contoh pemakaian:
 *   const [kanal, setKanal] = useState('');
 *   <KanalPenjualanSelect id="kanal" nilai={kanal} onUbah={setKanal} />
 */
export default function KanalPenjualanSelect({ id = 'kanal-penjualan', nilai, onUbah, galat }) {
  const kanalAktif = useKanalAktif();

  // Jika kanal yang sedang dipilih dihapus dari Profil, pilihan dikosongkan agar tidak salah catat.
  useEffect(() => {
    if (nilai && !kanalAktif.includes(nilai)) onUbah('');
  }, [kanalAktif, nilai, onUbah]);

  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        Kanal Penjualan
      </label>
      <div className="relative mt-2">
        <select
          id={id}
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          aria-invalid={Boolean(galat)}
          className={`h-12 w-full appearance-none rounded-xl border bg-white pl-4 pr-10 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
            galat ? 'border-red-400' : 'border-slate-200'
          } ${nilai ? 'text-slate-900' : 'text-slate-400'}`}
        >
          <option value="">Pilih kanal penjualan</option>
          {kanalAktif.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
      {galat && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {galat}
        </p>
      )}
    </div>
  );
}