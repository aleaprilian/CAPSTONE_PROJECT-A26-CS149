import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search, Trash2 } from 'lucide-react';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { useBahasa } from '../../i18n/index.js';

const kelasSelect =
  'h-12 w-full appearance-none rounded-xl border bg-white pl-4 pr-10 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30';

/**
 * Satu blok "Produk N" di form Catat Penjualan.
 * grupList: [{ kunci, nama, warna, kategori, varian: [produk], sisa }]
 * tersedia(id): stok yang boleh dipakai untuk varian (stok kini + jumlah lama saat mode ubah).
 * Produk dan ukuran yang stoknya habis tidak ditampilkan sebagai pilihan.
 */
export default function ItemPenjualan({ nomor, item, grupList, tersedia, info, galat, bisaHapus, onUbah, onHapus }) {
  const { t, labelUkuran } = useBahasa();
  const grup = grupList.find((g) => g.kunci === item.grup);
  const idDasar = `item-${item.key}`;

  // Hanya produk yang masih punya stok (grup yang sedang terpilih tetap ikut agar tidak hilang dari tampilan).
  const grupTersedia = grupList.filter((g) => g.sisa > 0 || g.kunci === item.grup);
  // Hanya ukuran yang stoknya tersedia (ukuran yang sedang terpilih tetap ikut).
  const varianTersedia = grup ? grup.varian.filter((v) => tersedia(v.id) > 0 || v.id === item.produkId) : [];

  const pilihGrup = (kunci) => {
    const g = grupList.find((x) => x.kunci === kunci);
    const ada = g ? g.varian.filter((v) => tersedia(v.id) > 0) : [];
    // Bila produk hanya punya satu ukuran yang tersedia, ukurannya langsung terpilih.
    onUbah({ grup: kunci, produkId: ada.length === 1 ? ada[0].id : null });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <p className="text-sm font-bold text-slate-900">{t(`Produk ${nomor}`, `Product ${nomor}`)}</p>
        {bisaHapus && (
          <button
            type="button"
            onClick={onHapus}
            aria-label={t(`Hapus produk ${nomor}`, `Remove product ${nomor}`)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} /> {t('Hapus', 'Remove')}
          </button>
        )}
      </div>

      {item.catatan && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{item.catatan}</p>}

      <label htmlFor={`${idDasar}-produk`} className="mt-2 block text-sm font-medium text-slate-700">
        {t('Produk', 'Product')}
      </label>
      <PilihProduk
        id={`${idDasar}-produk`}
        grupList={grupTersedia}
        nilai={item.grup}
        galat={galat?.produk}
        onPilih={pilihGrup}
      />
      {galat?.produk && <p className="mt-1.5 text-xs font-medium text-red-600">{galat.produk}</p>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idDasar}-ukuran`} className="block text-sm font-medium text-slate-700">
            {t('Ukuran', 'Size')}
          </label>
          <div className="relative mt-2">
            <select
              id={`${idDasar}-ukuran`}
              value={item.produkId ?? ''}
              onChange={(e) => onUbah({ produkId: e.target.value ? Number(e.target.value) : null })}
              disabled={!grup}
              aria-invalid={Boolean(galat?.ukuran)}
              className={`${kelasSelect} disabled:cursor-not-allowed disabled:bg-white ${
                galat?.ukuran ? 'border-red-400' : 'border-slate-200'
              } ${item.produkId ? 'text-slate-900' : 'text-slate-400'}`}
            >
              <option value="">{t('Pilih ukuran', 'Select size')}</option>
              {varianTersedia.map((v) => (
                <option key={v.id} value={v.id} className="text-slate-900">
                  {labelUkuran(v.ukuran)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-500" />
          </div>
          {galat?.ukuran && <p className="mt-1.5 text-xs font-medium text-red-600">{galat.ukuran}</p>}
        </div>

        <div>
          <label htmlFor={`${idDasar}-jumlah`} className="block text-sm font-medium text-slate-700">
            {t('Jumlah Terjual', 'Quantity Sold')}
          </label>
          <div className="relative mt-2">
            <input
              id={`${idDasar}-jumlah`}
              type="number"
              inputMode="numeric"
              min="1"
              value={item.jumlah}
              onChange={(e) => onUbah({ jumlah: e.target.value })}
              aria-invalid={Boolean(galat?.jumlah)}
              className={`h-12 w-full rounded-xl border bg-white pl-4 pr-12 text-sm tabular-nums outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
                galat?.jumlah ? 'border-red-400' : 'border-slate-200'
              }`}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">pcs</span>
          </div>
          {galat?.jumlah && <p className="mt-1.5 text-xs font-medium text-red-600">{galat.jumlah}</p>}
        </div>
      </div>

      {info && !galat?.jumlah && <p className="mt-3 text-xs text-slate-600">{info}</p>}
    </div>
  );
}

/**
 * Pilihan produk dengan kolom pencarian (cari nama, warna, atau kategori).
 * Bisa dipakai dengan keyboard: panah atas/bawah untuk berpindah, Enter memilih, Esc menutup.
 */
function PilihProduk({ id, grupList, nilai, galat, onPilih }) {
  const { t, labelKategori, labelWarna } = useBahasa();
  const [buka, setBuka] = useState(false);
  const [kata, setKata] = useState('');
  const [aktif, setAktif] = useState(0);
  const wadahRef = useRef(null);
  const pemicuRef = useRef(null);
  const cariRef = useRef(null);
  const daftarRef = useRef(null);

  const terpilih = grupList.find((g) => g.kunci === nilai);

  // Hasil pencarian, diurutkan per kategori agar urutan keyboard sama dengan tampilan.
  const q = kata.trim().toLowerCase();
  const cocok = grupList.filter(
    (g) => !q || `${g.nama} ${g.warna} ${g.kategori}`.toLowerCase().includes(q),
  );
  const urut = KATEGORI_MASTER.flatMap((k) => cocok.filter((g) => g.kategori === k.nama_kategori));

  const tutup = (kembalikanFokus = false) => {
    setBuka(false);
    setKata('');
    if (kembalikanFokus) pemicuRef.current?.focus();
  };

  const bukaDaftar = () => {
    const awal = urut.findIndex((g) => g.kunci === nilai);
    setAktif(awal >= 0 ? awal : 0);
    setBuka(true);
  };

  const pilih = (g) => {
    onPilih(g.kunci);
    tutup(true);
  };

  // Fokus ke kolom cari saat daftar dibuka.
  useEffect(() => {
    if (buka) cariRef.current?.focus();
  }, [buka]);

  // Tutup bila klik di luar.
  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (e) => {
      if (!wadahRef.current?.contains(e.target)) tutup();
    };
    document.addEventListener('mousedown', klikLuar);
    return () => document.removeEventListener('mousedown', klikLuar);
  }, [buka]);

  // Pastikan opsi aktif terlihat saat berpindah dengan keyboard.
  useEffect(() => {
    if (!buka) return;
    daftarRef.current?.querySelector(`[data-indeks="${aktif}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [aktif, buka]);

  const tombolKeyboard = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAktif((i) => Math.min(i + 1, urut.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAktif((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (urut[aktif]) pilih(urut[aktif]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      tutup(true);
    } else if (e.key === 'Tab') {
      tutup();
    }
  };

  const idDaftar = `${id}-daftar`;
  let indeks = -1;

  return (
    <div ref={wadahRef} className="relative mt-2">
      <button
        ref={pemicuRef}
        id={id}
        type="button"
        onClick={() => (buka ? tutup() : bukaDaftar())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !buka) {
            e.preventDefault();
            bukaDaftar();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={buka}
        aria-controls={idDaftar}
        aria-invalid={Boolean(galat)}
        className={`flex h-12 w-full items-center rounded-xl border bg-white pl-4 pr-10 text-left text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
          galat ? 'border-red-400' : buka ? 'border-blue-400 ring-2 ring-blue-500/30' : 'border-slate-200'
        }`}
      >
        <span className={`truncate ${terpilih ? 'text-slate-900' : 'text-slate-400'}`}>
          {terpilih
            ? `${terpilih.nama} — ${labelWarna(terpilih.warna)} (${t('Sisa', 'Left')} ${terpilih.sisa} pcs)`
            : t('Pilih produk', 'Select product')}
        </span>
      </button>
      <ChevronDown
        size={16}
        className={`pointer-events-none absolute right-4 top-6 -translate-y-1/2 text-slate-500 transition-transform ${buka ? 'rotate-180' : ''}`}
      />

      {buka && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={cariRef}
                type="search"
                value={kata}
                onChange={(e) => {
                  setKata(e.target.value);
                  setAktif(0);
                }}
                onKeyDown={tombolKeyboard}
                placeholder={t('Cari nama produk, warna, atau kategori', 'Search product name, color, or category')}
                aria-label={t('Cari produk', 'Search products')}
                aria-controls={idDaftar}
                aria-activedescendant={urut[aktif] ? `${id}-opsi-${aktif}` : undefined}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <ul ref={daftarRef} id={idDaftar} role="listbox" aria-label={t('Daftar produk', 'Product list')} className="max-h-72 overflow-y-auto py-1">
            {urut.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-slate-500">
                {grupList.length === 0 ? t('Semua produk sedang habis.', 'All products are out of stock.') : t('Produk tidak ditemukan.', 'No products found.')}
              </li>
            )}
            {KATEGORI_MASTER.map((k) => {
              const isi = urut.filter((g) => g.kategori === k.nama_kategori);
              if (!isi.length) return null;
              return (
                <li key={k.id} role="presentation">
                  <p className="px-4 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {labelKategori(k.nama_kategori)}
                  </p>
                  <ul role="presentation">
                    {isi.map((g) => {
                      indeks += 1;
                      const i = indeks;
                      const dipilih = g.kunci === nilai;
                      return (
                        <li
                          key={g.kunci}
                          id={`${id}-opsi-${i}`}
                          data-indeks={i}
                          role="option"
                          aria-selected={dipilih}
                          onMouseEnter={() => setAktif(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pilih(g)}
                          className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm ${
                            i === aktif ? 'bg-blue-50' : ''
                          } ${dipilih ? 'font-semibold text-blue-700' : 'text-slate-800'}`}
                        >
                          <span className="min-w-0 truncate">
                            {g.nama} <span className="text-slate-500">— {labelWarna(g.warna)}</span>
                          </span>
                          <span className="shrink-0 text-xs text-slate-500">{t(`Sisa ${g.sisa} pcs`, `${g.sisa} pcs left`)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}