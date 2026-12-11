import { useEffect, useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Spinner from '../ui/Spinner.jsx';
import { formatWaktu } from '../../services/transaksiMock.js';
import { UKURAN_OPSI } from '../../constants/produk.js';

const KANAL = [
  { nilai: 'Offline', label: 'Toko Offline' },
  { nilai: 'WhatsApp', label: 'WhatsApp' },
  { nilai: 'Instagram', label: 'Instagram' },
];

const kelasInput =
  'h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';

// Satu "produk" di dropdown = gabungan nama + warna; ukurannya dipilih terpisah.
const kunciGrup = (p) => `${p.nama_produk}|${p.warna}`;

export default function FormPenjualan({ produk, onSimpan }) {
  const [grup, setGrup] = useState('');
  const [idVarian, setIdVarian] = useState(null);
  const [jumlah, setJumlah] = useState('1');
  const [kanal, setKanal] = useState('Offline');
  const [sekarang, setSekarang] = useState(Date.now());
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    const jam = setInterval(() => setSekarang(Date.now()), 15000);
    return () => clearInterval(jam);
  }, []);

  const daftarGrup = useMemo(() => {
    const peta = new Map();
    produk.forEach((p) => {
      const k = kunciGrup(p);
      if (!peta.has(k)) peta.set(k, []);
      peta.get(k).push(p);
    });
    return [...peta.entries()]
      .map(([kunci, varian]) => ({ kunci, nama: varian[0].nama_produk, warna: varian[0].warna, varian }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [produk]);

  const grupAktif =
    daftarGrup.find((g) => g.kunci === grup) ??
    daftarGrup.find((g) => g.varian.some((v) => v.stok_pcs > 0)) ??
    daftarGrup[0];
  const varian = grupAktif
    ? [...grupAktif.varian].sort((a, b) => UKURAN_OPSI.indexOf(a.ukuran) - UKURAN_OPSI.indexOf(b.ukuran))
    : [];
  const terpilih = varian.find((v) => v.id === idVarian) ?? varian.find((v) => v.stok_pcs > 0) ?? varian[0];

  if (!terpilih) {
    return <p className="text-sm text-slate-500">Belum ada produk. Tambahkan produk terlebih dahulu.</p>;
  }

  const stok = terpilih.stok_pcs;
  const angka = Number(jumlah);
  const bulat = /^\d+$/.test(jumlah.trim()) && angka >= 1;
  const galat =
    stok === 0 ? '' : !bulat ? 'Jumlah harus bilangan bulat minimal 1.' : angka > stok ? `Jumlah melebihi stok (${stok} pcs).` : '';
  const bisaSimpan = stok > 0 && !galat && !menyimpan;

  const kirim = async (e) => {
    e.preventDefault();
    if (!bisaSimpan) return;
    setMenyimpan(true);
    const berhasil = await onSimpan({ produk: terpilih, jumlah: angka, kanal });
    // Kunci pilihan agar tidak berpindah sendiri setelah stoknya habis.
    setGrup(grupAktif.kunci);
    setIdVarian(terpilih.id);
    if (berhasil) setJumlah('1');
    setMenyimpan(false);
  };

  return (
    <form onSubmit={kirim} noValidate className="space-y-5">
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Produk</span>
        <select
          className={kelasInput}
          value={grupAktif.kunci}
          onChange={(e) => {
            setGrup(e.target.value);
            setIdVarian(null);
          }}
        >
          {daftarGrup.map((g) => (
            <option key={g.kunci} value={g.kunci}>
              {g.nama} ({g.warna})
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Ukuran</span>
          <select className={kelasInput} value={terpilih.id} onChange={(e) => setIdVarian(Number(e.target.value))}>
            {varian.map((v) => (
              <option key={v.id} value={v.id}>
                {v.ukuran}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Jumlah Terjual</span>
          <span className="relative block">
            <input
              type="text"
              inputMode="numeric"
              className={`${kelasInput} pr-12`}
              value={jumlah}
              onChange={(e) => setJumlah(e.target.value)}
              aria-invalid={Boolean(galat)}
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">pcs</span>
          </span>
        </label>
      </div>
      {galat && (
        <p role="alert" className="-mt-3 text-xs text-red-600">
          {galat}
        </p>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Kanal Penjualan</legend>
        <div className="flex flex-wrap gap-2">
          {KANAL.map((k) => (
            <button
              key={k.nilai}
              type="button"
              aria-pressed={kanal === k.nilai}
              onClick={() => setKanal(k.nilai)}
              className={`h-11 flex-1 whitespace-nowrap rounded-xl border px-3 text-sm font-medium transition-colors ${
                kanal === k.nilai
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Tanggal dan Waktu</span>
        <input type="text" readOnly value={formatWaktu(sekarang)} className={`${kelasInput} !bg-slate-100 text-slate-600`} />
      </label>

      {stok > 0 ? (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
          Stok {terpilih.nama_produk} ukuran {terpilih.ukuran} sekarang <b className="text-blue-800">{stok} pcs</b>.
          {!galat && (
            <>
              {' '}
              Setelah disimpan jadi <b className="text-blue-800">{stok - angka} pcs</b>.
            </>
          )}
        </p>
      ) : (
        <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <TriangleAlert size={18} className="shrink-0" />
          <p>
            <b>Stok habis.</b> Penjualan tidak dapat disimpan karena stok produk ini 0 pcs.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={!bisaSimpan}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {menyimpan && <Spinner />}
        {menyimpan ? 'Menyimpan...' : 'Simpan Penjualan'}
      </button>
    </form>
  );
}