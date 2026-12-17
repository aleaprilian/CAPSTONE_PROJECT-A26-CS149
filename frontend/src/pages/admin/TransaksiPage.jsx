import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, Calendar, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import FilterSelect from '../../components/admin/FilterSelect.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import TabelTransaksi from '../../components/admin/TabelTransaksi.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { DialogBerhasil, DialogMenyimpan } from '../../components/ui/PopupSimpan.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import { normalisasiKanal } from '../../constants/transaksi.js';
import { useKanalAktif } from '../../context/PengaturanContext.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import * as mutationService from '../../services/mutationService.js';
import { bacaPenjualan, cariPenjualan, hapusPenjualan } from '../../services/transaksiMock.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const PER_HALAMAN = 8;
const SEMUA = 'Semua';

const DAFTAR_BULAN = [
  { value: '1', id: 'Januari', en: 'January' },
  { value: '2', id: 'Februari', en: 'February' },
  { value: '3', id: 'Maret', en: 'March' },
  { value: '4', id: 'April', en: 'April' },
  { value: '5', id: 'Mei', en: 'May' },
  { value: '6', id: 'Juni', en: 'June' },
  { value: '7', id: 'Juli', en: 'July' },
  { value: '8', id: 'Agustus', en: 'August' },
  { value: '9', id: 'September', en: 'September' },
  { value: '10', id: 'Oktober', en: 'October' },
  { value: '11', id: 'November', en: 'November' },
  { value: '12', id: 'Desember', en: 'December' },
];

const totalPcs = (t) => t.items.reduce((n, i) => n + i.jumlah, 0);

function normalisasiRiwayat(raw) {
  if (!Array.isArray(raw)) return PAKAI_MOCK ? bacaPenjualan() : [];
  return raw
    .filter((item) => !item.jenis || String(item.jenis).toUpperCase() === 'KELUAR')
    .map((item, idx) => {
      const waktuRaw = item.waktu ?? item.waktu_transaksi ?? item.created_at ?? '';
      const waktuParsed = typeof waktuRaw === 'number' ? waktuRaw : Date.parse(waktuRaw) || Date.now() - idx * 3600000;
      if (Array.isArray(item.items)) {
        return {
          ...item,
          id: item.id ?? `trx-${idx}`,
          waktu: waktuParsed,
          kanal: item.kanal ?? item.channel ?? 'Toko Offline',
        };
      }
      const jumlah = Math.abs(Number(item.jumlah ?? item.qty ?? item.perubahan_stok ?? 1)) || 1;
      return {
        id: item.id ?? `trx-${idx}`,
        waktu: waktuParsed,
        kanal: item.kanal ?? item.channel ?? 'Toko Offline',
        items: [
          {
            produkId: item.produkId ?? item.product_id ?? item.produk_id,
            nama: item.nama ?? item.nama_produk ?? 'Produk',
            kategori: item.kategori ?? item.nama_kategori ?? '-',
            warna: item.warna ?? '-',
            ukuran: item.ukuran ?? 'M',
            jumlah,
          },
        ],
      };
    });
}

export default function TransaksiPage() {
  const { produk, memuat, galat, muat, ubah, sinkronProduk } = useProducts();
  const kanalAktif = useKanalAktif();
  const { t, isEn, labelKategori, labelUkuran, labelKanal } = useBahasa();
  const [riwayat, setRiwayat] = useState(() => (PAKAI_MOCK ? bacaPenjualan() : []));

  const opsiKategori = useMemo(
    () => [
      { value: SEMUA, label: t('Semua', 'All') },
      ...KATEGORI_MASTER.map((k) => ({ value: k.nama_kategori, label: labelKategori(k.nama_kategori) })),
    ],
    [t, labelKategori],
  );
  const opsiUkuran = useMemo(
    () => [
      { value: SEMUA, label: t('Semua', 'All') },
      ...UKURAN_OPSI.map((u) => ({ value: u, label: labelUkuran(u) })),
    ],
    [t, labelUkuran],
  );
  const opsiKanal = useMemo(() => {
    const gabungan = [
      ...new Set([
        ...(Array.isArray(kanalAktif) ? kanalAktif : []).map((k) => normalisasiKanal(k)),
        ...riwayat.map((r) => (r?.kanal ? normalisasiKanal(r.kanal) : null)).filter(Boolean),
      ]),
    ];
    return [
      { value: SEMUA, label: t('Semua', 'All') },
      ...gabungan.map((k) => ({ value: k, label: labelKanal(k) })),
    ];
  }, [kanalAktif, riwayat, t, labelKanal]);
  const opsiUrut = useMemo(
    () => [
      { value: 'terbaru', label: t('Terbaru', 'Newest') },
      { value: 'terlama', label: t('Terlama', 'Oldest') },
      { value: 'terbanyak', label: t('Jumlah Terbanyak', 'Highest Qty') },
      { value: 'tersedikit', label: t('Jumlah Tersedikit', 'Lowest Qty') },
    ],
    [t],
  );
  const opsiTahun = useMemo(() => {
    const tahunSet = new Set([new Date().getFullYear()]);
    riwayat.forEach((r) => {
      const d = new Date(r.waktu);
      if (!Number.isNaN(d.getTime())) tahunSet.add(d.getFullYear());
    });
    const daftarTahun = [...tahunSet].sort((a, b) => b - a);
    return [
      { value: SEMUA, label: t('Semua', 'All') },
      ...daftarTahun.map((th) => ({ value: String(th), label: String(th) })),
    ];
  }, [riwayat, t]);
  const opsiBulan = useMemo(
    () => [
      { value: SEMUA, label: t('Semua', 'All') },
      ...DAFTAR_BULAN.map((b) => ({ value: b.value, label: t(b.id, b.en) })),
    ],
    [t],
  );

  const [cari, setCari] = useState('');
  const [kategori, setKategori] = useState(SEMUA);
  const [ukuran, setUkuran] = useState(SEMUA);
  const [kanal, setKanal] = useState(SEMUA);
  const [tahun, setTahun] = useState(SEMUA);
  const [bulan, setBulan] = useState(SEMUA);
  const [urut, setUrut] = useState('terbaru');
  const [halaman, setHalaman] = useState(1);

  const adaFilterAktif =
    cari.trim() !== '' ||
    kategori !== SEMUA ||
    ukuran !== SEMUA ||
    kanal !== SEMUA ||
    tahun !== SEMUA ||
    bulan !== SEMUA;

  const resetFilter = () => {
    setCari('');
    setKategori(SEMUA);
    setUkuran(SEMUA);
    setKanal(SEMUA);
    setTahun(SEMUA);
    setBulan(SEMUA);
    setHalaman(1);
  };

  useEffect(() => {
    if (kanal !== SEMUA && !opsiKanal.some((o) => o.value === kanal)) {
      setKanal(SEMUA);
    }
  }, [kanal, opsiKanal]);

  useEffect(() => {
    if (tahun !== SEMUA && !opsiTahun.some((o) => o.value === tahun)) {
      setTahun(SEMUA);
    }
  }, [tahun, opsiTahun]);

  const [akanDihapus, setAkanDihapus] = useState(null);
  const [tahapHapus, setTahapHapus] = useState('tutup'); 
  const [galatHapus, setGalatHapus] = useState('');

  const muatRiwayat = useCallback(async () => {
    if (PAKAI_MOCK) {
      setRiwayat(bacaPenjualan());
      return;
    }
    try {
      const hasil = await mutationService.getMutations({ jenis: 'KELUAR', limit: 500 });
      const daftar = Array.isArray(hasil) ? hasil : hasil?.data ?? hasil?.mutations ?? hasil?.items;
      if (Array.isArray(daftar)) {
        if (daftar.length > 0 || !PAKAI_MOCK) {
          setRiwayat(normalisasiRiwayat(daftar));
        } else {
          setRiwayat(bacaPenjualan());
        }
      } else if (PAKAI_MOCK) {
        setRiwayat(bacaPenjualan());
      }
    } catch {
      if (PAKAI_MOCK) setRiwayat(bacaPenjualan());
    }
  }, []);

  useEffect(() => {
    muatRiwayat();
  }, [muatRiwayat]);

  const muatUlangSemua = useCallback(async () => {
    await Promise.all([muat?.(), muatRiwayat()]);
  }, [muat, muatRiwayat]);

  // Lengkapi setiap item dengan data produk terkini (nama, kategori, warna, foto).
  const transaksi = useMemo(
    () =>
      riwayat.map((t) => ({
        ...t,
        items: t.items.map((it) => {
          const p = produk.find((x) => x.id === it.produkId);
          return {
            ...it,
            nama: p?.nama_produk ?? it.nama ?? 'Produk sudah dihapus',
            kategori: p?.nama_kategori ?? it.kategori ?? '-',
            warna: p?.warna ?? it.warna ?? '-',
            foto: p?.foto_url ?? null,
            ada: Boolean(p),
          };
        }),
      })),
    [riwayat, produk],
  );

  const tersaring = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    const hasil = transaksi.filter((t) => {
      if (kata && !t.items.some((i) => i.nama.toLowerCase().includes(kata))) return false;
      if (kategori !== SEMUA && !t.items.some((i) => i.kategori === kategori)) return false;
      if (ukuran !== SEMUA && !t.items.some((i) => i.ukuran === ukuran)) return false;
      if (kanal !== SEMUA && t.kanal !== kanal) return false;
      if (tahun !== SEMUA || bulan !== SEMUA) {
        const d = new Date(t.waktu);
        if (Number.isNaN(d.getTime())) return false;
        if (tahun !== SEMUA && String(d.getFullYear()) !== tahun) return false;
        if (bulan !== SEMUA && String(d.getMonth() + 1) !== bulan) return false;
      }
      return true;
    });
    const pembanding = {
      terbaru: (a, b) => b.waktu - a.waktu,
      terlama: (a, b) => a.waktu - b.waktu,
      terbanyak: (a, b) => totalPcs(b) - totalPcs(a) || b.waktu - a.waktu,
      tersedikit: (a, b) => totalPcs(a) - totalPcs(b) || b.waktu - a.waktu,
    }[urut];
    return [...hasil].sort(pembanding);
  }, [transaksi, cari, kategori, ukuran, kanal, tahun, bulan, urut]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const awal = (halamanAktif - 1) * PER_HALAMAN;
  const tampil = tersaring.slice(awal, awal + PER_HALAMAN);

  // Setiap perubahan filter kembali ke halaman 1.
  const saring = (setter) => (nilai) => {
    setter(nilai);
    setHalaman(1);
  };

  const bukaHapus = (t) => {
    setGalatHapus('');
    setAkanDihapus(t);
    setTahapHapus('konfirmasi');
  };

  // Tombol kanan di popup berhasil (dan Esc): tutup semua popup hapus.
  const selesaiHapus = () => {
    setTahapHapus('tutup');
    setAkanDihapus(null);
  };

  // Stok dikembalikan dulu; transaksi baru dihapus bila pengembalian stok berhasil.
  const konfirmasiHapus = async () => {
    const trx = akanDihapus;
    setTahapHapus('memuat');
    setGalatHapus('');
    try {
      if (!PAKAI_MOCK) {
        const res = await mutationService.deleteMutation(trx.id);
        if (res?.product) sinkronProduk(res.product);
        else await muat?.();
        await muatRiwayat();
        setTahapHapus('berhasil');
        return;
      }

      if (!cariPenjualan(trx.id)) throw new Error(t('Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'Transaction not found. It may have already been deleted.'));
      const kembali = new Map();
      trx.items.forEach((i) => kembali.set(i.produkId, (kembali.get(i.produkId) ?? 0) + i.jumlah));
      for (const [id, jumlah] of kembali) {
        const p = produk.find((x) => x.id === id);
        if (p) await ubah(id, { ...p, stok_pcs: p.stok_pcs + jumlah });
      }

      hapusPenjualan(trx.id);

      await muatRiwayat();
      setTahapHapus('berhasil');
    } catch (e) {
      // Gagal: kembali ke popup konfirmasi dengan pesan galat.
      setGalatHapus(e.message);
      setTahapHapus('konfirmasi');
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{t('Transaksi', 'Transactions')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t(
              'Riwayat penjualan pakaian berdasarkan produk, ukuran, kanal, dan waktu',
              'Clothing sales history by product, size, channel, and timestamp',
            )}
          </p>
        </div>
        <Link
          to="/admin/transaksi/catat"
          className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={18} strokeWidth={2.2} /> {t('Catat Penjualan', 'Record Sale')}
        </Link>
      </div>

      {memuat && (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Spinner /> {t('Memuat data transaksi...', 'Loading transactions...')}
        </p>
      )}

      {!memuat && galat && (
        <div role="alert" className="py-24 text-center">
          <p className="text-sm text-red-600">{galat}</p>
          <button
            type="button"
            onClick={muatUlangSemua}
            className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('Coba lagi', 'Try again')}
          </button>
        </div>
      )}

      {!memuat && !galat && (
        <>
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap gap-3">
              <label className="relative flex h-11 min-w-[220px] flex-[2] items-center">
                <Search size={17} className="pointer-events-none absolute left-3.5 text-slate-400" />
                <input
                  type="search"
                  value={cari}
                  onChange={(e) => saring(setCari)(e.target.value)}
                  placeholder={t('Cari nama produk', 'Search product name')}
                  aria-label={t('Cari nama produk', 'Search product name')}
                  className="h-full w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-500/30"
                />
              </label>
              <FilterSelect label={t('Kategori', 'Category')} value={kategori} options={opsiKategori} onChange={saring(setKategori)} />
              <FilterSelect label={t('Ukuran', 'Size')} value={ukuran} options={opsiUkuran} onChange={saring(setUkuran)} />
              <FilterSelect label={t('Kanal', 'Channel')} value={kanal} options={opsiKanal} onChange={saring(setKanal)} />
              <FilterSelect label={t('Tahun', 'Year')} value={tahun} options={opsiTahun} onChange={saring(setTahun)} icon={Calendar} />
              <FilterSelect label={t('Bulan', 'Month')} value={bulan} options={opsiBulan} onChange={saring(setBulan)} icon={Calendar} />
              <FilterSelect label={t('Urutkan', 'Sort by')} value={urut} options={opsiUrut} onChange={saring(setUrut)} icon={ArrowDownUp} />
              {adaFilterAktif && (
                <button
                  type="button"
                  onClick={resetFilter}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <RotateCcw size={14} />
                  {t('Reset', 'Reset')}
                </button>
              )}
            </div>

            <div className="mt-5">
              {tampil.length > 0 ? (
                <TabelTransaksi transaksi={tampil} onHapus={bukaHapus} />
              ) : (
                <div className="rounded-xl bg-slate-50 px-4 py-16 text-center">
                  {riwayat.length === 0 ? (
                    <>
                      <p className="text-sm font-semibold text-slate-700">
                        {t('Belum ada transaksi penjualan.', 'No sales transactions yet.')}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {t('Klik Catat Penjualan untuk mencatat penjualan pertama.', 'Click Record Sale to log your first sale.')}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">
                      {t('Tidak ada transaksi yang cocok dengan pencarian atau filter.', 'No transactions match your search or filters.')}
                    </p>
                  )}
                </div>
              )}
            </div>

            {tersaring.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <p className="text-sm text-slate-500">
                  {t(
                    `Menampilkan ${awal + 1} sampai ${awal + tampil.length} dari ${tersaring.length} transaksi`,
                    `Showing ${awal + 1} to ${awal + tampil.length} of ${tersaring.length} transactions`,
                  )}
                </p>
                <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
              </div>
            )}
          </section>

          <p className="mt-5 text-xs text-slate-500">
            {t(
              'Setiap penjualan yang dicatat otomatis mengurangi jumlah stok produk terkait secara real-time tanpa memuat data harga maupun keuntungan.',
              'Every recorded sale automatically deducts product stock in real time without storing price or profit data.',
            )}
          </p>
        </>
      )}

      <ConfirmDialog
        buka={tahapHapus === 'konfirmasi'}
        ikon={Trash2}
        judul={t('Hapus Transaksi?', 'Delete Transaction?')}
        deskripsi={akanDihapus ? deskripsiHapus(akanDihapus, isEn, labelUkuran) : ''}
        labelKonfirmasi={t('Ya, Hapus', 'Yes, Delete')}
        labelMemproses={t('Menghapus...', 'Deleting...')}
        nadaTombol="danger"
        galat={galatHapus}
        onKonfirmasi={konfirmasiHapus}
        onBatal={selesaiHapus}
      />
      <DialogMenyimpan
        buka={tahapHapus === 'memuat'}
        judul={t('Menghapus transaksi…', 'Deleting transaction…')}
        labelProses={t('Menghapus…', 'Deleting…')}
      />
      <DialogBerhasil
        buka={tahapHapus === 'berhasil'}
        judul={t('Transaksi berhasil dihapus', 'Transaction deleted')}
        deskripsi={
          akanDihapus ? (
            isEn ? (
              <>
                Transaction <b className="text-slate-800">{formatRingkas(akanDihapus, isEn)}</b> has been deleted and stock has been restored.
              </>
            ) : (
              <>
                Transaksi <b className="text-slate-800">{formatRingkas(akanDihapus, isEn)}</b> sudah dihapus dan stok produk sudah
                dikembalikan.
              </>
            )
          ) : (
            ''
          )
        }
        labelTetap={null}
        labelLihat={t('Selesai', 'Done')}
        onLihat={selesaiHapus}
      />
    </div>
  );
}

function formatRingkas(trx, isEn = false) {
  return trx.items.length === 1
    ? `"${trx.items[0].nama}"`
    : isEn
      ? `${trx.items.length} items`
      : `${trx.items.length} produk`;
}

function deskripsiHapus(trx, isEn = false, fmtUkuran = (u) => u) {
  const daftar = trx.items.map((i) => `${i.nama} (${fmtUkuran(i.ukuran)}) ${i.jumlah} pcs`).join(', ');
  const adaYangHilang = trx.items.some((i) => !i.ada);
  if (isEn) {
    return `Transaction containing ${daftar} will be deleted and product stock will be restored.${
      adaYangHilang ? ' Products already removed from inventory will not be restored.' : ''
    } This action cannot be undone.`;
  }
  return `Transaksi berisi ${daftar} akan dihapus dan stok produk tersebut dikembalikan.${
    adaYangHilang ? ' Produk yang sudah dihapus dari daftar produk tidak ikut dikembalikan stoknya.' : ''
  } Tindakan ini tidak bisa dibatalkan.`;
}
