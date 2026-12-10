import { useState } from 'react';
import { Bell, CircleAlert, CircleCheck, ChevronDown, Info } from 'lucide-react';
import Spinner from '../../components/ui/Spinner.jsx';
import Toggle from '../../components/ui/Toggle.jsx';
import { BATAS_AMBANG_MAKS, HARI_PENGINGAT, JAM_PENGINGAT } from '../../constants/pengaturan.js';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { teksRentangStatus } from '../../utils/stock.js';
import { validasiAmbang } from '../../utils/validasi.js';

function Kartu({ judul, deskripsi, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold text-slate-900">{judul}</h2>
      {deskripsi && <p className="mt-1 text-sm text-slate-500">{deskripsi}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Pilihan({ id, label, nilai, onUbah, children, disabled = false }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label}
      </label>
      <div className="relative mt-2">
        <select
          id={id}
          value={nilai}
          disabled={disabled}
          onChange={(e) => onUbah(e.target.value)}
          className="h-12 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-50"
        >
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
    </div>
  );
}

function BarisToggle({ id, judul, deskripsi, checked, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p id={`${id}-judul`} className="text-sm font-semibold text-slate-900">
          {judul}
        </p>
        <p id={`${id}-deskripsi`} className="mt-0.5 text-sm text-slate-500">
          {deskripsi}
        </p>
      </div>
      <Toggle
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        idLabel={`${id}-judul`}
        idDeskripsi={`${id}-deskripsi`}
      />
    </div>
  );
}

export default function PengaturanPage() {
  const { pengaturan, simpanPengaturan } = usePengaturan();
  const toast = useToast();

  const [draft, setDraft] = useState({
    notifikasiAplikasi: pengaturan.notifikasiAplikasi,
    pengingatRestock: pengaturan.pengingatRestock,
    hariPengingat: pengaturan.hariPengingat,
    jamPengingat: pengaturan.jamPengingat,
  });
  const [ambang, setAmbang] = useState(String(pengaturan.batasMenipis));
  const [galatAmbang, setGalatAmbang] = useState('');
  const [galatServer, setGalatServer] = useState('');
  const [memproses, setMemproses] = useState(false);
  const [tersimpanPada, setTersimpanPada] = useState(null);

  const ambangAngka = /^\d+$/.test(ambang.trim()) ? Number(ambang.trim()) : pengaturan.batasMenipis;
  const rentang = teksRentangStatus(validasiAmbang(ambang) ? pengaturan.batasMenipis : ambangAngka);

  const berubah =
    ambang.trim() !== String(pengaturan.batasMenipis) ||
    draft.notifikasiAplikasi !== pengaturan.notifikasiAplikasi ||
    draft.pengingatRestock !== pengaturan.pengingatRestock ||
    draft.hariPengingat !== pengaturan.hariPengingat ||
    draft.jamPengingat !== pengaturan.jamPengingat;

  const ubah = (kunci) => (nilai) => {
    setDraft((d) => {
      const baru = { ...d, [kunci]: nilai };
      // Pengingat restock membutuhkan notifikasi aplikasi aktif.
      if (kunci === 'notifikasiAplikasi' && !nilai) baru.pengingatRestock = false;
      return baru;
    });
    setTersimpanPada(null);
    setGalatServer('');
  };

  const simpan = async () => {
    const pesan = validasiAmbang(ambang);
    setGalatAmbang(pesan);
    if (pesan) {
      document.getElementById('ambang-stok')?.focus();
      return;
    }
    setMemproses(true);
    setGalatServer('');
    try {
      await simpanPengaturan({ ...draft, batasMenipis: Number(ambang.trim()) });
      setTersimpanPada(new Date());
      toast.sukses('Pengaturan berhasil disimpan.');
    } catch (err) {
      setGalatServer(err.message);
      toast.gagal(err.message);
    } finally {
      setMemproses(false);
    }
  };

  const jamTersimpan = tersimpanPada?.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="mx-auto max-w-[860px] lg:mx-0">
      <h1 className="text-3xl font-extrabold tracking-tight">Pengaturan</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Atur tampilan, batas stok, notifikasi, dan pengingat restock.</p>

      <div className="space-y-6">
        <Kartu judul="Preferensi Tampilan & Bahasa">
          <div className="grid gap-5 sm:grid-cols-2">
            <Pilihan id="bahasa" label="Bahasa" nilai="id" onUbah={() => {}}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en" disabled>
                English (segera hadir)
              </option>
            </Pilihan>
            <Pilihan id="tema" label="Tema" nilai="terang" onUbah={() => {}}>
              <option value="terang">Terang</option>
              <option value="gelap" disabled>
                Gelap (segera hadir)
              </option>
            </Pilihan>
          </div>
        </Kartu>

        <Kartu judul="Ambang Batas Stok Menipis" deskripsi="Tentukan sampai berapa pcs sebuah produk dianggap menipis.">
          <label htmlFor="ambang-stok" className="text-sm font-semibold text-slate-800">
            Batas stok menipis (pcs)
          </label>
          <div className="relative mt-2 max-w-[220px]">
            <input
              id="ambang-stok"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={ambang}
              onChange={(e) => {
                setAmbang(e.target.value);
                setGalatAmbang('');
                setTersimpanPada(null);
              }}
              aria-invalid={Boolean(galatAmbang)}
              aria-describedby={galatAmbang ? 'galat-ambang' : 'petunjuk-ambang'}
              className={`h-12 w-full rounded-xl border bg-white pl-4 pr-14 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
                galatAmbang ? 'border-red-400' : 'border-slate-200'
              }`}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-400">pcs</span>
          </div>
          {galatAmbang ? (
            <p id="galat-ambang" role="alert" className="mt-1.5 text-xs font-medium text-red-600">
              {galatAmbang}
            </p>
          ) : (
            <p id="petunjuk-ambang" className="mt-1.5 text-xs text-slate-500">
              Bilangan bulat 0 sampai {BATAS_AMBANG_MAKS}. Nilai awal 3 pcs.
            </p>
          )}

          <dl className="mt-5 grid gap-3 sm:grid-cols-3" aria-label="Aturan status stok">
            <div className="rounded-xl border border-red-100 bg-red-50 p-3.5">
              <dt className="text-xs font-semibold text-red-700">Habis</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">{rentang.habis}</dd>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3.5">
              <dt className="text-xs font-semibold text-amber-700">Menipis</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">{rentang.menipis}</dd>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3.5">
              <dt className="text-xs font-semibold text-emerald-700">Tersedia</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900">{rentang.tersedia}</dd>
            </div>
          </dl>

          <p className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <Info size={16} className="mt-0.5 shrink-0" />
            Mengubah batas ini akan memengaruhi status stok di daftar produk dan katalog pelanggan, serta notifikasi
            stok menipis.
          </p>
        </Kartu>

        <Kartu judul="Notifikasi & Pengingat Restock Mingguan">
          <div className="space-y-5">
            <BarisToggle
              id="notifikasi"
              judul="Notifikasi aplikasi"
              deskripsi="Terima pemberitahuan saat stok menipis atau habis."
              checked={draft.notifikasiAplikasi}
              onChange={ubah('notifikasiAplikasi')}
            />
            <div className="border-t border-slate-100 pt-5">
              <BarisToggle
                id="pengingat"
                judul="Pengingat restock mingguan"
                deskripsi={
                  draft.notifikasiAplikasi
                    ? 'Dapatkan pengingat rutin untuk memeriksa dan mengisi ulang stok.'
                    : 'Aktifkan notifikasi aplikasi terlebih dahulu untuk memakai pengingat.'
                }
                checked={draft.pengingatRestock}
                onChange={ubah('pengingatRestock')}
                disabled={!draft.notifikasiAplikasi}
              />
              {draft.pengingatRestock && (
                <div className="mt-4 grid gap-5 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                  <Pilihan id="hari-pengingat" label="Hari Pengingat" nilai={draft.hariPengingat} onUbah={ubah('hariPengingat')}>
                    {HARI_PENGINGAT.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </Pilihan>
                  <Pilihan id="jam-pengingat" label="Jam Pengingat" nilai={draft.jamPengingat} onUbah={ubah('jamPengingat')}>
                    {JAM_PENGINGAT.map((j) => (
                      <option key={j} value={j}>
                        {j} WIB
                      </option>
                    ))}
                  </Pilihan>
                  <p className="flex items-center gap-2 text-xs text-slate-500 sm:col-span-2">
                    <Bell size={14} /> Pengingat dikirim setiap {draft.hariPengingat} pukul {draft.jamPengingat} WIB.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Kartu>

        {galatServer && (
          <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <CircleAlert size={16} className="mt-0.5 shrink-0" />
            {galatServer}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={simpan}
            disabled={memproses || !berubah}
            className="flex h-12 min-w-[190px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {memproses ? (
              <>
                <Spinner /> Menyimpan...
              </>
            ) : (
              'Simpan Pengaturan'
            )}
          </button>
          <p className="text-sm" aria-live="polite">
            {tersimpanPada && !berubah ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <CircleCheck size={16} /> Tersimpan pukul {jamTersimpan}
              </span>
            ) : berubah ? (
              <span className="text-amber-700">Ada perubahan yang belum disimpan.</span>
            ) : (
              <span className="text-slate-400">Belum ada perubahan.</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}