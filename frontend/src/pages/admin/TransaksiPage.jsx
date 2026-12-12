import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, Plus, Search, Trash2 } from 'lucide-react';
import FilterSelect from '../../components/admin/FilterSelect.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import TabelTransaksi from '../../components/admin/TabelTransaksi.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { DialogBerhasil, DialogMenyimpan } from '../../components/ui/PopupSimpan.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import { KANAL_PENJUALAN } from '../../constants/transaksi.js';
import { useProducts } from '../../context/ProductContext.jsx';
import * as mutationService from '../../services/mutationService.js';
import { bacaPenjualan, cariPenjualan, hapusPenjualan } from '../../services/transaksiMock.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const PER_HALAMAN = 8;
const SEMUA = 'Semua';

const OPSI_KATEGORI = [{ value: SEMUA, label: SEMUA }, ...KATEGORI_MASTER.map((k) => ({ value: k.nama_kategori, label: k.nama_kategori }))];
const OPSI_UKURAN = [{ value: SEMUA, label: SEMUA }, ...UKURAN_OPSI.map((u) => ({ value: u, label: u }))];
const OPSI_KANAL = [{ value: SEMUA, label: SEMUA }, ...KANAL_PENJUALAN.map((k) => ({ value: k.nilai, label: k.label }))];
const OPSI_URUT = [
  { value: 'terbaru', label: 'Terbaru' },
  { value: 'terlama', label: 'Terlama' },
  { value: 'terbanyak', label: 'Jumlah Terbanyak' },
  { value: 'tersedikit', label: 'Jumlah Tersedikit' },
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
  const { produk, memuat, galat, muat, ubah } = useProducts();
  const [riwayat, setRiwayat] = useState(() => (PAKAI_MOCK ? bacaPenjualan() : []));

  const [cari, setCari] = useState('');
  const [kategori, setKategori] = useState(SEMUA);
  const [ukuran, setUkuran] = useState(SEMUA);
  const [kanal, setKanal] = useState(SEMUA);
  const [urut, setUrut] = useState('terbaru');
  const [halaman, setHalaman] = useState(1);

  const [akanDihapus, setAkanDihapus] = useState(null);
  const [tahapHapus, setTahapHapus] = useState('tutup'); 
  const [galatHapus, setGalatHapus] = useState('');

  const muatRiwayat = useCallback(async () => {
    if (PAKAI_MOCK) {
      setRiwayat(bacaPenjualan());
      return;
    }
    try {
      const hasil = await mutationService.getMutations({ jenis: 'KELUAR' });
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
    const hasil = transaksi.filter(
      (t) =>
        (!kata || t.items.some((i) => i.nama.toLowerCase().includes(kata))) &&
        (kategori === SEMUA || t.items.some((i) => i.kategori === kategori)) &&
        (ukuran === SEMUA || t.items.some((i) => i.ukuran === ukuran)) &&
        (kanal === SEMUA || t.kanal === kanal),
    );
    const pembanding = {
      terbaru: (a, b) => b.waktu - a.waktu,
      terlama: (a, b) => a.waktu - b.waktu,
      terbanyak: (a, b) => totalPcs(b) - totalPcs(a) || b.waktu - a.waktu,
      tersedikit: (a, b) => totalPcs(a) - totalPcs(b) || b.waktu - a.waktu,
    }[urut];
    return [...hasil].sort(pembanding);
  }, [transaksi, cari, kategori, ukuran, kanal, urut]);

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
    const t = akanDihapus;
    setTahapHapus('memuat');
    setGalatHapus('');
    try {
      if (!cariPenjualan(t.id)) throw new Error('Transaksi tidak ditemukan. Mungkin sudah dihapus.');
      const kembali = new Map();
      t.items.forEach((i) => kembali.set(i.produkId, (kembali.get(i.produkId) ?? 0) + i.jumlah));
      for (const [id, jumlah] of kembali) {
        const p = produk.find((x) => x.id === id);
        if (p) await ubah(id, { ...p, stok_pcs: p.stok_pcs + jumlah });
      }

      hapusPenjualan(t.id);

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
          <h1 className="text-3xl font-extrabold tracking-tight">Transaksi</h1>
          <p className="mt-1 text-sm text-slate-500">Riwayat penjualan pakaian berdasarkan produk, ukuran, kanal, dan waktu</p>
        </div>
        <Link
          to="/admin/transaksi/catat"
          className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={18} strokeWidth={2.2} /> Catat Penjualan
        </Link>
      </div>

      {memuat && (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Spinner /> Memuat data transaksi...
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
            Coba lagi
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
                  placeholder="Cari nama produk"
                  aria-label="Cari nama produk"
                  className="h-full w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-500/30"
                />
              </label>
              <FilterSelect label="Kategori" value={kategori} options={OPSI_KATEGORI} onChange={saring(setKategori)} />
              <FilterSelect label="Ukuran" value={ukuran} options={OPSI_UKURAN} onChange={saring(setUkuran)} />
              <FilterSelect label="Kanal" value={kanal} options={OPSI_KANAL} onChange={saring(setKanal)} />
              <FilterSelect label="Urutkan" value={urut} options={OPSI_URUT} onChange={saring(setUrut)} icon={ArrowDownUp} />
            </div>

            <div className="mt-5">
              {tampil.length > 0 ? (
                <TabelTransaksi transaksi={tampil} onHapus={bukaHapus} />
              ) : (
                <div className="rounded-xl bg-slate-50 px-4 py-16 text-center">
                  {riwayat.length === 0 ? (
                    <>
                      <p className="text-sm font-semibold text-slate-700">Belum ada transaksi penjualan.</p>
                      <p className="mt-1 text-sm text-slate-500">Klik Catat Penjualan untuk mencatat penjualan pertama.</p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">Tidak ada transaksi yang cocok dengan pencarian atau filter.</p>
                  )}
                </div>
              )}
            </div>

            {tersaring.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <p className="text-sm text-slate-500">
                  Menampilkan {awal + 1} sampai {awal + tampil.length} dari {tersaring.length} transaksi
                </p>
                <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
              </div>
            )}
          </section>

          <p className="mt-5 text-xs text-slate-500">
            Setiap penjualan yang dicatat otomatis mengurangi jumlah stok produk terkait secara real-time tanpa memuat data harga
            maupun keuntungan.
          </p>
        </>
      )}

      <ConfirmDialog
        buka={tahapHapus === 'konfirmasi'}
        ikon={Trash2}
        judul="Hapus Transaksi?"
        deskripsi={akanDihapus ? deskripsiHapus(akanDihapus) : ''}
        labelKonfirmasi="Ya, Hapus"
        labelMemproses="Menghapus..."
        nadaTombol="danger"
        galat={galatHapus}
        onKonfirmasi={konfirmasiHapus}
        onBatal={selesaiHapus}
      />
      <DialogMenyimpan
        buka={tahapHapus === 'memuat'}
        judul="Menghapus transaksi…"
        labelProses="Menghapus…"
      />
      <DialogBerhasil
        buka={tahapHapus === 'berhasil'}
        judul="Transaksi berhasil dihapus"
        deskripsi={
          akanDihapus ? (
            <>
              Transaksi <b className="text-slate-800">{formatRingkas(akanDihapus)}</b> sudah dihapus dan stok produk sudah
              dikembalikan.
            </>
          ) : (
            ''
          )
        }
        labelTetap={null}
        labelLihat="Selesai"
        onLihat={selesaiHapus}
      />
    </div>
  );
}

function formatRingkas(t) {
  return t.items.length === 1 ? `"${t.items[0].nama}"` : `${t.items.length} produk`;
}

function deskripsiHapus(t) {
  const daftar = t.items.map((i) => `${i.nama} (${i.ukuran}) ${i.jumlah} pcs`).join(', ');
  const adaYangHilang = t.items.some((i) => !i.ada);
  return `Transaksi berisi ${daftar} akan dihapus dan stok produk tersebut dikembalikan.${
    adaYangHilang ? ' Produk yang sudah dihapus dari daftar produk tidak ikut dikembalikan stoknya.' : ''
  } Tindakan ini tidak bisa dibatalkan.`;
}
