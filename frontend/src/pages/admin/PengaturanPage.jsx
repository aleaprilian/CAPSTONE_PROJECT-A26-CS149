import { useEffect, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import Spinner from '../../components/ui/Spinner.jsx';
import Toggle from '../../components/ui/Toggle.jsx';
import { BATAS_AMBANG_MAKS, HARI_PENGINGAT } from '../../constants/pengaturan.js';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { BATAS_MENIPIS_AWAL, teksRentangStatus } from '../../utils/stock.js';
import { validasiAmbang } from '../../utils/validasi.js';

const BAHASA = [
  { nilai: 'id', label: 'Bahasa Indonesia' },
  { nilai: 'en', label: 'English' },
];
const TEMA = [
  { nilai: 'terang', labelId: 'Terang', labelEn: 'Light' },
  { nilai: 'gelap', labelId: 'Gelap', labelEn: 'Dark' },
];

// Hanya nilai yang diatur di halaman ini.
const keDraft = (p) => ({
  bahasa: p.bahasa,
  tema: p.tema,
  batas: String(p.batasMenipis),
  notifikasiAplikasi: p.notifikasiAplikasi,
  pengingatRestock: p.pengingatRestock,
  hariPengingat: p.hariPengingat,
  jamPengingat: p.jamPengingat,
});

function Kartu({ judul, deskripsi, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold text-slate-900">{judul}</h2>
      <p className="mt-1 text-xs text-slate-500">{deskripsi}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function PratinjauTema({ gelap }) {
  // Warna dikunci (hex) supaya pratinjau tetap benar-benar terang/gelap walau tema aktif berbeda.
  const w = gelap
    ? { luar: 'border-[#0f172a] bg-[#0f172a]', sisi: 'border-[#1e293b] bg-[#1e293b]', garis: 'bg-[#64748b]', kotak: 'border-[#334155] bg-[#1e293b]' }
    : { luar: 'border-[#e2e8f0] bg-[#f8fafc]', sisi: 'border-[#e2e8f0] bg-[#ffffff]', garis: 'bg-[#cbd5e1]', kotak: 'border-[#e2e8f0] bg-[#ffffff]' };
  const kotak = `rounded-md border ${w.kotak}`;
  return (
    <div aria-hidden="true" className={`flex h-[120px] overflow-hidden rounded-lg border ${w.luar}`}>
      <div className={`flex w-9 shrink-0 flex-col items-center gap-1.5 border-r pt-2.5 ${w.sisi}`}>
        <span className="h-1.5 w-5 rounded-full bg-blue-600" />
        <span className={`h-1.5 w-5 rounded-full ${w.garis}`} />
        <span className={`h-1.5 w-5 rounded-full ${w.garis}`} />
      </div>
      <div className="min-w-0 flex-1 p-2">
        <span className={`block h-1.5 w-2/5 rounded-full ${w.garis}`} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <span className={`h-8 ${kotak}`} />
          <span className={`h-8 ${kotak}`} />
        </div>
        <span className={`mt-2 block h-10 ${kotak}`} />
      </div>
    </div>
  );
}

function BarisToggle({ id, judul, deskripsi, checked, onChange, disabled }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id={`${id}-judul`} className="text-sm font-semibold text-slate-900">
          {judul}
        </p>
        <p id={`${id}-deskripsi`} className="mt-1 text-xs text-slate-500">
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

const kelasTombolAngka =
  'h-12 w-12 rounded-xl border border-slate-200 bg-white text-lg text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';
const kelasKolom =
  'h-10 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

export default function PengaturanPage() {
  const { pengaturan, simpanPengaturan, setTemaPratinjau } = usePengaturan();
  const toast = useToast();
  const { t, labelHari } = useBahasa();
  const [draft, setDraft] = useState(() => keDraft(pengaturan));
  const [galatBatas, setGalatBatas] = useState('');
  const [galatSimpan, setGalatSimpan] = useState('');
  const [memproses, setMemproses] = useState(false);

  // Terapkan tema pilihan langsung sebagai live preview sebelum disimpan;
  // saat keluar halaman tanpa menyimpan, pratinjau dibersihkan dan kembali ke tema tersimpan.
  useEffect(() => {
    setTemaPratinjau(draft.tema !== pengaturan.tema ? draft.tema : null);
  }, [draft.tema, pengaturan.tema, setTemaPratinjau]);

  useEffect(() => () => setTemaPratinjau(null), [setTemaPratinjau]);

  const tersimpan = keDraft(pengaturan);
  const berubah = Object.keys(tersimpan).some((k) => draft[k] !== tersimpan[k]);

  const batasSah = !validasiAmbang(draft.batas);
  const batas = batasSah ? Number(draft.batas) : pengaturan.batasMenipis;
  const rentang = teksRentangStatus(batas);

  const ubah = (kunci, nilai) => {
    setDraft((d) => {
      const baru = { ...d, [kunci]: nilai };
      // Pengingat restock membutuhkan notifikasi aplikasi aktif.
      if (kunci === 'notifikasiAplikasi' && !nilai) baru.pengingatRestock = false;
      return baru;
    });
    if (kunci === 'batas') setGalatBatas('');
    setGalatSimpan('');
  };

  const geser = (langkah) => ubah('batas', String(Math.min(BATAS_AMBANG_MAKS, Math.max(0, batas + langkah))));

  const batalkan = () => {
    setDraft(tersimpan);
    setGalatBatas('');
    setGalatSimpan('');
    toast.info(berubah ? t('Perubahan dibatalkan.', 'Changes discarded.') : t('Belum ada perubahan.', 'No changes to discard.'));
  };

  const simpan = async (e) => {
    e.preventDefault();
    const pesan = validasiAmbang(draft.batas);
    setGalatBatas(pesan);
    if (pesan) {
      document.getElementById('batas-stok')?.focus();
      return;
    }
    if (!berubah) {
      toast.info(t('Belum ada perubahan untuk disimpan.', 'No changes to save.'));
      return;
    }
    setMemproses(true);
    setGalatSimpan('');
    const { batas: _batas, ...lain } = draft;
    // Jam yang dikosongkan tidak ikut disimpan; pakai jam sebelumnya.
    const data = { ...lain, jamPengingat: draft.jamPengingat || pengaturan.jamPengingat, batasMenipis: batas };
    try {
      await simpanPengaturan(data);
      setDraft(keDraft(data));
      toast.sukses(data.bahasa === 'en' ? 'Settings saved successfully.' : 'Pengaturan berhasil disimpan.');
    } catch (err) {
      setGalatSimpan(err.message);
      toast.gagal(err.message);
    } finally {
      setMemproses(false);
    }
  };

  const pengingatNonaktif = !draft.pengingatRestock;

  return (
    <form onSubmit={simpan} noValidate className="pb-20">
      <h1 className="text-3xl font-extrabold tracking-tight">{t('Pengaturan', 'Settings')}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {t('Atur bahasa, tema, dan notifikasi stok.', 'Configure language, theme, and stock notifications.')}
      </p>

      <div className="mt-6 space-y-5">
        <Kartu judul={t('Tampilan', 'Appearance')} deskripsi={t('Pilih bahasa dan tema aplikasi.', 'Choose the application language and theme.')}>
          <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
            <fieldset>
              <legend className="mb-3 text-xs font-semibold text-slate-700">{t('Bahasa', 'Language')}</legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
                {BAHASA.map((b) => (
                  <button
                    key={b.nilai}
                    type="button"
                    aria-pressed={draft.bahasa === b.nilai}
                    onClick={() => ubah('bahasa', b.nilai)}
                    className={`h-10 rounded-lg text-sm transition-colors ${
                      draft.bahasa === b.nilai ? 'bg-white font-semibold text-blue-600 shadow-sm' : 'text-slate-700'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                {t(
                  'Seluruh menu, tombol, dan label di dashboard admin mengikuti bahasa yang dipilih (tidak mengubah bahasa tampilan pelanggan).',
                  'All menus, buttons, and labels in the admin dashboard follow the selected language (does not affect customer storefront language).',
                )}
              </p>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-xs font-semibold text-slate-700">{t('Tema', 'Theme')}</legend>
              <div className="flex flex-col gap-4 sm:flex-row">
                {TEMA.map((item) => {
                  const dipilih = draft.tema === item.nilai;
                  return (
                    <label
                      key={item.nilai}
                      className={`block w-full cursor-pointer rounded-2xl border-2 p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500 sm:w-[270px] ${
                        dipilih ? 'border-blue-600' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="tema"
                        value={item.nilai}
                        checked={dipilih}
                        onChange={() => ubah('tema', item.nilai)}
                        className="sr-only"
                      />
                      <PratinjauTema gelap={item.nilai === 'gelap'} />
                      <span className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-semibold">{t(item.labelId, item.labelEn)}</span>
                        <span
                          aria-hidden="true"
                          className={`flex h-6 w-6 items-center justify-center rounded-full ${
                            dipilih ? 'bg-blue-600 text-white' : 'border-2 border-slate-300'
                          }`}
                        >
                          {dipilih && <Check size={14} strokeWidth={3} />}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {draft.tema !== pengaturan.tema && (
                <p className="mt-3 text-xs font-medium text-blue-600">
                  {t(
                    'Pratinjau langsung aktif. Klik Simpan Pengaturan untuk menerapkan secara permanen.',
                    'Live preview active. Click Save Settings to apply permanently.',
                  )}
                </p>
              )}
            </fieldset>
          </div>
        </Kartu>

        <Kartu
          judul={t('Notifikasi Stok', 'Stock Notifications')}
          deskripsi={t('Tentukan kapan produk dianggap menipis atau habis.', 'Set when products are considered low stock or out of stock.')}
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <label htmlFor="batas-stok" className="text-xs font-semibold text-slate-700">
                {t('Batas peringatan stok menipis', 'Low-stock warning threshold')}
              </label>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => geser(-1)}
                  disabled={batas <= 0}
                  aria-label={t('Kurangi batas', 'Decrease threshold')}
                  className={kelasTombolAngka}
                >
                  -
                </button>
                <span className="flex h-12 w-[120px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 focus-within:ring-2 focus-within:ring-blue-500/30">
                  <input
                    id="batas-stok"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={draft.batas}
                    onChange={(e) => ubah('batas', e.target.value.trim())}
                    aria-invalid={Boolean(galatBatas)}
                    className="w-10 bg-transparent text-right font-bold outline-none"
                  />
                  <span className="text-sm text-slate-500">pcs</span>
                </span>
                <button
                  type="button"
                  onClick={() => geser(1)}
                  disabled={batas >= BATAS_AMBANG_MAKS}
                  aria-label={t('Tambah batas', 'Increase threshold')}
                  className={kelasTombolAngka}
                >
                  +
                </button>
                <span className="ml-2 text-xs text-slate-500">
                  {t(`Bawaan: ${BATAS_MENIPIS_AWAL} pcs`, `Default: ${BATAS_MENIPIS_AWAL} pcs`)}
                </span>
              </div>
              {galatBatas && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                  {galatBatas}
                </p>
              )}
              <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
                {t(`Dengan batas ${batas} pcs:`, `With threshold ${batas} pcs:`)}{' '}
                <b className="text-red-700">{t('Habis', 'Out of Stock')}</b> = {rentang.habis},{' '}
                <b className="text-orange-700">{t('Menipis', 'Low Stock')}</b> = {rentang.menipis},{' '}
                <b className="text-emerald-700">{t('Tersedia', 'In Stock')}</b> = {rentang.tersedia}.
              </p>
            </div>

            <div className="border-t border-slate-100">
              <div className="py-5">
                <BarisToggle
                  id="notifikasi"
                  judul={t('Notifikasi di aplikasi', 'In-app notifications')}
                  deskripsi={t(
                    'Tampilkan peringatan di lonceng saat stok menipis atau habis.',
                    'Show bell alerts when stock is low or out of stock.',
                  )}
                  checked={draft.notifikasiAplikasi}
                  onChange={(v) => ubah('notifikasiAplikasi', v)}
                />
              </div>
              <div className="border-t border-slate-100 pt-5">
                <BarisToggle
                  id="pengingat"
                  judul={t('Pengingat restock mingguan', 'Weekly restock reminder')}
                  deskripsi={t(
                    'Atur hari dan jam pengingat untuk membuka Rekomendasi Restock.',
                    'Set the day and time to remind you to review Restock Advice.',
                  )}
                  checked={draft.pengingatRestock}
                  onChange={(v) => ubah('pengingatRestock', v)}
                  disabled={!draft.notifikasiAplikasi}
                />
                <div className="mt-3 flex flex-wrap gap-3">
                  <span className="relative">
                    <select
                      aria-label={t('Hari pengingat', 'Reminder day')}
                      value={draft.hariPengingat}
                      onChange={(e) => ubah('hariPengingat', e.target.value)}
                      disabled={pengingatNonaktif}
                      className={`${kelasKolom} w-40 appearance-none pl-4 pr-10`}
                    >
                      {HARI_PENGINGAT.map((h) => (
                        <option key={h} value={h}>
                          {labelHari(h)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  </span>
                  <input
                    type="time"
                    aria-label={t('Jam pengingat', 'Reminder time')}
                    value={draft.jamPengingat}
                    onChange={(e) => ubah('jamPengingat', e.target.value)}
                    disabled={pengingatNonaktif}
                    className={`${kelasKolom} w-36 px-4`}
                  />
                </div>
                {!draft.notifikasiAplikasi && (
                  <p className="mt-2 text-xs text-slate-500">
                    {t('Aktifkan notifikasi di aplikasi untuk memakai pengingat.', 'Enable in-app notifications to use weekly reminders.')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Kartu>
      </div>

      {galatSimpan && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {galatSimpan}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        {berubah && (
          <p className="mr-auto text-sm text-amber-700">
            {t('Ada perubahan yang belum disimpan.', 'You have unsaved changes.')}
          </p>
        )}
        <button
          type="button"
          onClick={batalkan}
          disabled={memproses}
          className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {t('Batal', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={memproses}
          className="flex h-12 min-w-[180px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {memproses && <Spinner />}
          {memproses ? t('Menyimpan...', 'Saving...') : t('Simpan Pengaturan', 'Save Settings')}
        </button>
      </div>
    </form>
  );
}