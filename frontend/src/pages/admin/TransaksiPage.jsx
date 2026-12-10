import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  Minus,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
} from 'lucide-react';
import FilterSelect from '../../components/admin/FilterSelect.jsx';
import KanalPenjualanSelect from '../../components/admin/KanalPenjualanSelect.jsx';
import Pagination from '../../components/admin/Pagination.jsx';
import ProductThumb from '../../components/admin/ProductThumb.jsx';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useKanalAktif } from '../../context/PengaturanContext.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import * as mutationService from '../../services/mutationService.js';
import { STATUS_STOK, getStatusStok } from '../../utils/stock.js';

const PER_HALAMAN = 8;

function formatWaktuLengkap(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const tgl = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
  return `${tgl}, ${jam}`;
}

function BadgeJenis({ jenis }) {
  const keluar = jenis === 'KELUAR';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
        keluar ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
      }`}
    >
      {keluar ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}
      {keluar ? 'Keluar' : 'Masuk'}
    </span>
  );
}

export default function TransaksiPage() {
  const { produk, memuat: memuatProduk, sinkronProduk } = useProducts();
  const kanalAktif = useKanalAktif();
  const toast = useToast();

  // State form transaksi
  const [mode, setMode] = useState('KELUAR'); // 'KELUAR' | 'MASUK'
  const [produkId, setProdukId] = useState('');
  const [jumlah, setJumlah] = useState('1');
  const [kanal, setKanal] = useState('');
  const [kanalMasuk, setKanalMasuk] = useState('Stok baru');
  const [catatan, setCatatan] = useState('');
  const [galatForm, setGalatForm] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);

  // State riwayat mutasi
  const [mutasi, setMutasi] = useState([]);
  const [memuatMutasi, setMemuatMutasi] = useState(true);
  const [galatMutasi, setGalatMutasi] = useState('');
  const [filter, setFilter] = useState({ cari: '', jenis: 'SEMUA', kanal: 'semua' });
  const [halaman, setHalaman] = useState(1);

  const muatMutasi = useCallback(async () => {
    setMemuatMutasi(true);
    setGalatMutasi('');
    try {
      const daftar = await mutationService.getMutations({ limit: 100 });
      setMutasi(Array.isArray(daftar) ? daftar : []);
    } catch (err) {
      setGalatMutasi(err.message);
    } finally {
      setMemuatMutasi(false);
    }
  }, []);

  useEffect(() => {
    muatMutasi();
  }, [muatMutasi]);

  // Pilih produk awal secara otomatis agar form cepat digunakan
  useEffect(() => {
    if (!produkId && produk.length > 0) {
      const tersedia = produk.find((p) => p.stok_pcs > 0) || produk[0];
      setProdukId(String(tersedia.id));
    }
  }, [produk, produkId]);

  useEffect(() => {
    if (!kanal && kanalAktif.length > 0) {
      setKanal(kanalAktif[0]);
    }
  }, [kanal, kanalAktif]);

  const produkTerpilih = useMemo(
    () => produk.find((p) => String(p.id) === String(produkId)) ?? null,
    [produk, produkId],
  );

  const produkUrut = useMemo(
    () => [...produk].sort((a, b) => a.nama_produk.localeCompare(b.nama_produk, 'id')),
    [produk],
  );

  const jumlahAngka = /^\d+$/.test(String(jumlah).trim()) ? Number(String(jumlah).trim()) : 0;
  const stokHabisDipilih = mode === 'KELUAR' && produkTerpilih && produkTerpilih.stok_pcs <= 0;
  const melebihiStok =
    mode === 'KELUAR' && produkTerpilih && produkTerpilih.stok_pcs > 0 && jumlahAngka > produkTerpilih.stok_pcs;

  const estimasiStokBaru = useMemo(() => {
    if (!produkTerpilih || jumlahAngka <= 0) return null;
    return mode === 'KELUAR'
      ? Math.max(0, produkTerpilih.stok_pcs - jumlahAngka)
      : produkTerpilih.stok_pcs + jumlahAngka;
  }, [produkTerpilih, jumlahAngka, mode]);

  // Ringkasan cepat
  const ringkasan = useMemo(() => {
    const keluarPcs = mutasi.filter((m) => m.jenis === 'KELUAR').reduce((acc, m) => acc + Number(m.jumlah || 0), 0);
    const masukPcs = mutasi.filter((m) => m.jenis === 'MASUK').reduce((acc, m) => acc + Number(m.jumlah || 0), 0);
    const perhatian = produk.filter((p) => getStatusStok(p.stok_pcs) !== STATUS_STOK.TERSEDIA).length;
    return { keluarPcs, masukPcs, perhatian };
  }, [mutasi, produk]);

  const opsiKanalFilter = useMemo(() => {
    const semuaKanal = [...new Set([...kanalAktif, 'Stok baru', ...mutasi.map((m) => m.kanal).filter(Boolean)])];
    return [{ value: 'semua', label: 'Semua' }, ...semuaKanal.map((k) => ({ value: k, label: k }))];
  }, [kanalAktif, mutasi]);

  const hasilFilter = useMemo(() => {
    const kata = filter.cari.trim().toLowerCase();
    return mutasi.filter((m) => {
      if (filter.jenis !== 'SEMUA' && m.jenis !== filter.jenis) return false;
      if (filter.kanal !== 'semua' && String(m.kanal).toLowerCase() !== filter.kanal.toLowerCase()) return false;
      if (kata) {
        const hay = `${m.nama_produk || ''} ${m.nama_kategori || ''} ${m.warna || ''} ${m.ukuran || ''} ${
          m.kanal || ''
        } ${m.catatan || ''}`.toLowerCase();
        if (!hay.includes(kata)) return false;
      }
      return true;
    });
  }, [mutasi, filter]);

  const totalHalaman = Math.ceil(hasilFilter.length / PER_HALAMAN);
  const halamanAktif = Math.min(halaman, Math.max(totalHalaman, 1));
  const awal = (halamanAktif - 1) * PER_HALAMAN;
  const tampil = hasilFilter.slice(awal, awal + PER_HALAMAN);

  const ubahJumlahLangkah = (delta) => {
    const saatIni = Number.parseInt(jumlah, 10) || 0;
    const maks = mode === 'KELUAR' && produkTerpilih ? Math.max(produkTerpilih.stok_pcs, 1) : 9999;
    const berikutnya = Math.min(Math.max(saatIni + delta, 1), maks);
    setJumlah(String(berikutnya));
    setGalatForm((g) => ({ ...g, jumlah: '' }));
  };

  const validasi = () => {
    const err = {};
    if (!produkTerpilih) err.produk = 'Pilih produk terlebih dahulu.';
    if (!/^\d+$/.test(String(jumlah).trim()) || Number(jumlah) < 1) {
      err.jumlah = 'Jumlah harus bilangan bulat minimal 1 pcs.';
    } else if (mode === 'KELUAR' && produkTerpilih) {
      if (produkTerpilih.stok_pcs <= 0) {
        err.jumlah = 'Stok produk sedang habis (0 pcs). Tidak dapat mencatat penjualan.';
      } else if (Number(jumlah) > produkTerpilih.stok_pcs) {
        err.jumlah = `Jumlah melebihi sisa stok saat ini (${produkTerpilih.stok_pcs} pcs).`;
      }
    }
    if (mode === 'KELUAR' && !kanal) {
      err.kanal = 'Pilih kanal penjualan.';
    }
    setGalatForm(err);
    return Object.keys(err).length === 0;
  };

  const kirimTransaksi = async (e) => {
    e.preventDefault();
    setGalatServer('');
    if (!validasi()) return;

    setMenyimpan(true);
    try {
      const hasil =
        mode === 'KELUAR'
          ? await mutationService.recordSale({
              product_id: produkTerpilih.id,
              jumlah: Number(jumlah),
              kanal,
              catatan,
            })
          : await mutationService.recordRestock({
              product_id: produkTerpilih.id,
              jumlah: Number(jumlah),
              kanal: kanalMasuk,
              catatan,
            });

      if (hasil?.product) sinkronProduk(hasil.product);
      if (hasil?.mutation) {
        setMutasi((daftar) => [hasil.mutation, ...daftar]);
      } else {
        await muatMutasi();
      }

      toast.sukses(
        mode === 'KELUAR'
          ? `Penjualan ${jumlah} pcs "${produkTerpilih.nama_produk}" dicatat. Sisa stok: ${hasil?.product?.stok_pcs ?? '-'} pcs.`
          : `Stok masuk +${jumlah} pcs "${produkTerpilih.nama_produk}" dicatat. Stok kini: ${hasil?.product?.stok_pcs ?? '-'} pcs.`,
      );
      setJumlah('1');
      setCatatan('');
      setGalatForm({});
    } catch (err) {
      setGalatServer(err.message);
      toast.gagal(err.message);
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] lg:max-w-none">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Transaksi</h1>
        <p className="mt-1 text-sm text-slate-500">
          Catat pergerakan stok keluar (penjualan) dan stok masuk (restock) secara atomik — murni kuantitas pcs tanpa data harga.
        </p>
      </div>

      {/* Ringkasan KPI singkat */}
      <dl className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Stok Keluar</dt>
          <dd className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">{ringkasan.keluarPcs}</span>
            <span className="text-xs font-medium text-slate-500">pcs tercatat</span>
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Stok Masuk</dt>
          <dd className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-700">+{ringkasan.masukPcs}</span>
            <span className="text-xs font-medium text-slate-500">pcs restock</span>
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Perlu Perhatian Stok</dt>
          <dd className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-amber-600">{ringkasan.perhatian}</span>
            <span className="text-xs font-medium text-slate-500">produk menipis / habis</span>
          </dd>
        </div>
      </dl>

      <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
        {/* Form Pencatatan Mutasi Stok */}
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('KELUAR');
                setGalatForm({});
                setGalatServer('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                mode === 'KELUAR' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShoppingBag size={15} />
              Stok Keluar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('MASUK');
                setGalatForm({});
                setGalatServer('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                mode === 'MASUK' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PackagePlus size={15} />
              Stok Masuk
            </button>
          </div>

          <form onSubmit={kirimTransaksi} className="mt-5 space-y-4">
            <div>
              <label htmlFor="pilih-produk" className="text-sm font-semibold text-slate-800">
                Pilih Produk
              </label>
              <select
                id="pilih-produk"
                value={produkId}
                disabled={memuatProduk || produkUrut.length === 0}
                onChange={(e) => {
                  setProdukId(e.target.value);
                  setGalatForm((g) => ({ ...g, produk: '', jumlah: '' }));
                  setGalatServer('');
                }}
                className={`mt-2 h-12 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 ${
                  galatForm.produk ? 'border-red-400' : 'border-slate-200'
                }`}
              >
                <option value="">-- Pilih pakaian --</option>
                {produkUrut.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_produk} ({p.warna}, {p.ukuran}) — Sisa {p.stok_pcs} pcs
                  </option>
                ))}
              </select>
              {galatForm.produk && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {galatForm.produk}
                </p>
              )}
            </div>

            {produkTerpilih && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb foto={produkTerpilih.foto_url} nama={produkTerpilih.nama_produk} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{produkTerpilih.nama_produk}</p>
                    <p className="text-xs text-slate-500">
                      {produkTerpilih.nama_kategori} • {produkTerpilih.warna} • {produkTerpilih.ukuran}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-bold text-slate-900">{produkTerpilih.stok_pcs} pcs</p>
                  <div className="mt-1">
                    <StatusBadge stok={produkTerpilih.stok_pcs} />
                  </div>
                </div>
              </div>
            )}

            {stokHabisDipilih && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700"
              >
                <CircleAlert size={15} className="mt-0.5 shrink-0" />
                Stok produk ini 0 pcs (Habis). Penjualan diblokir otomatis untuk mencegah stok minus. Gunakan tab{' '}
                <strong>Stok Masuk</strong> untuk menambah stok terlebih dahulu.
              </p>
            )}

            <div>
              <label htmlFor="jumlah-pcs" className="text-sm font-semibold text-slate-800">
                Jumlah {mode === 'KELUAR' ? 'Terjual' : 'Restock'} (pcs)
              </label>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => ubahJumlahLangkah(-1)}
                  disabled={stokHabisDipilih || jumlahAngka <= 1}
                  aria-label="Kurangi jumlah"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Minus size={16} />
                </button>
                <input
                  id="jumlah-pcs"
                  type="text"
                  inputMode="numeric"
                  value={jumlah}
                  disabled={stokHabisDipilih}
                  onChange={(e) => {
                    setJumlah(e.target.value);
                    setGalatForm((g) => ({ ...g, jumlah: '' }));
                    setGalatServer('');
                  }}
                  className={`h-12 w-full rounded-xl border bg-white px-4 text-center text-sm font-bold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-50 ${
                    galatForm.jumlah || melebihiStok ? 'border-red-400' : 'border-slate-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => ubahJumlahLangkah(1)}
                  disabled={stokHabisDipilih || (mode === 'KELUAR' && produkTerpilih && jumlahAngka >= produkTerpilih.stok_pcs)}
                  aria-label="Tambah jumlah"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Plus size={16} />
                </button>
              </div>
              {galatForm.jumlah ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {galatForm.jumlah}
                </p>
              ) : melebihiStok ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  Melebihi sisa stok saat ini ({produkTerpilih.stok_pcs} pcs).
                </p>
              ) : (
                estimasiStokBaru !== null &&
                !stokHabisDipilih && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Stok setelah dicatat:{' '}
                    <strong className={estimasiStokBaru === 0 ? 'text-red-600' : 'text-slate-900'}>
                      {estimasiStokBaru} pcs
                    </strong>
                  </p>
                )
              )}
            </div>

            {mode === 'KELUAR' ? (
              <KanalPenjualanSelect
                id="kanal-transaksi"
                nilai={kanal}
                onUbah={(val) => {
                  setKanal(val);
                  setGalatForm((g) => ({ ...g, kanal: '' }));
                }}
                galat={galatForm.kanal}
              />
            ) : (
              <div>
                <label htmlFor="sumber-stok" className="text-sm font-semibold text-slate-800">
                  Sumber Stok Masuk
                </label>
                <select
                  id="sumber-stok"
                  value={kanalMasuk}
                  onChange={(e) => setKanalMasuk(e.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="Stok baru">Stok baru (Sortir Bal)</option>
                  <option value="Retur / Penyesuaian">Retur / Penyesuaian Stok</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="catatan-mutasi" className="text-sm font-semibold text-slate-800">
                Catatan <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="catatan-mutasi"
                type="text"
                maxLength={160}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder={
                  mode === 'KELUAR'
                    ? 'Mis. Pembelian langsung atau konfirmasi WA'
                    : 'Mis. Restock sortir bal mingguan'
                }
                className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Jangan mencantumkan harga, nominal rupiah, atau data pribadi pembeli.
              </p>
            </div>

            {galatServer && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                <CircleAlert size={15} className="mt-0.5 shrink-0" />
                {galatServer}
              </p>
            )}

            <button
              type="submit"
              disabled={menyimpan || stokHabisDipilih || melebihiStok || !produkTerpilih}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                mode === 'KELUAR' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {menyimpan ? (
                <>
                  <Spinner /> Menyimpan...
                </>
              ) : mode === 'KELUAR' ? (
                'Simpan Penjualan'
              ) : (
                'Simpan Stok Masuk'
              )}
            </button>
          </form>
        </section>

        {/* Riwayat Mutasi Stok */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Riwayat Mutasi Stok</h2>
              <p className="text-xs text-slate-500">Log otomatis setiap barang keluar dan masuk</p>
            </div>
            <button
              type="button"
              onClick={muatMutasi}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Muat Ulang
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={filter.cari}
                onChange={(e) => {
                  setFilter((f) => ({ ...f, cari: e.target.value }));
                  setHalaman(1);
                }}
                placeholder="Cari nama produk, kategori, catatan..."
                aria-label="Cari riwayat mutasi"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <FilterSelect
              label="Jenis"
              value={filter.jenis}
              options={[
                { value: 'SEMUA', label: 'Semua' },
                { value: 'KELUAR', label: 'Keluar' },
                { value: 'MASUK', label: 'Masuk' },
              ]}
              onChange={(v) => {
                setFilter((f) => ({ ...f, jenis: v }));
                setHalaman(1);
              }}
            />
            <FilterSelect
              label="Kanal"
              value={filter.kanal}
              options={opsiKanalFilter}
              onChange={(v) => {
                setFilter((f) => ({ ...f, kanal: v }));
                setHalaman(1);
              }}
            />
          </div>

          <div className="mt-4 min-h-[260px]">
            {memuatMutasi && (
              <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status">
                <Spinner /> Memuat riwayat transaksi...
              </p>
            )}

            {!memuatMutasi && galatMutasi && (
              <div role="alert" className="py-16 text-center">
                <p className="text-sm text-red-600">{galatMutasi}</p>
                <button
                  type="button"
                  onClick={muatMutasi}
                  className="mt-4 h-10 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Coba lagi
                </button>
              </div>
            )}

            {!memuatMutasi && !galatMutasi && hasilFilter.length === 0 && (
              <p className="py-16 text-center text-sm text-slate-500">
                Belum ada riwayat mutasi yang sesuai filter.
              </p>
            )}

            {!memuatMutasi && !galatMutasi && hasilFilter.length > 0 && (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="rounded-l-lg px-3.5 py-3">Waktu</th>
                        <th className="px-3.5 py-3">Produk</th>
                        <th className="px-3.5 py-3">Jenis</th>
                        <th className="px-3.5 py-3">Jumlah</th>
                        <th className="px-3.5 py-3">Kanal</th>
                        <th className="rounded-r-lg px-3.5 py-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tampil.map((m) => (
                        <tr key={m.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                          <td className="whitespace-nowrap px-3.5 py-3 text-xs text-slate-500">
                            {formatWaktuLengkap(m.waktu_transaksi)}
                          </td>
                          <td className="px-3.5 py-3">
                            <p className="font-bold text-slate-900">{m.nama_produk || `Produk #${m.product_id}`}</p>
                            <p className="text-xs text-slate-500">
                              {[m.nama_kategori, m.warna, m.ukuran].filter(Boolean).join(' • ')}
                            </p>
                          </td>
                          <td className="px-3.5 py-3">
                            <BadgeJenis jenis={m.jenis} />
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 font-bold">
                            <span className={m.jenis === 'KELUAR' ? 'text-red-600' : 'text-emerald-700'}>
                              {m.jenis === 'KELUAR' ? `-${m.jumlah}` : `+${m.jumlah}`} pcs
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-xs font-medium text-slate-700">
                            {m.kanal}
                          </td>
                          <td className="max-w-[180px] truncate px-3.5 py-3 text-xs text-slate-500">
                            {m.catatan || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tampilan kartu mobile */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {tampil.map((m) => (
                    <li key={m.id} className="space-y-1.5 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{m.nama_produk || `Produk #${m.product_id}`}</p>
                          <p className="text-xs text-slate-500">
                            {[m.nama_kategori, m.warna, m.ukuran].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                        <BadgeJenis jenis={m.jenis} />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          {m.kanal} • {formatWaktuLengkap(m.waktu_transaksi)}
                        </span>
                        <span className={`font-bold ${m.jenis === 'KELUAR' ? 'text-red-600' : 'text-emerald-700'}`}>
                          {m.jenis === 'KELUAR' ? `-${m.jumlah}` : `+${m.jumlah}`} pcs
                        </span>
                      </div>
                      {m.catatan && <p className="text-xs text-slate-500">{m.catatan}</p>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {!memuatMutasi && !galatMutasi && hasilFilter.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Menampilkan {awal + 1} sampai {awal + tampil.length} dari {hasilFilter.length} mutasi
              </p>
              <Pagination halaman={halamanAktif} totalHalaman={totalHalaman} onUbah={setHalaman} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
