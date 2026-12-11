import { useState } from 'react';
import { Layers, Package, Sparkles, TrendingUp } from 'lucide-react';
import { PanelKanal, PanelKategori, PanelUkuran, PanelWawasan } from '../../components/admin/PanelAnalitik.jsx';
import TabelProdukTerlaris from '../../components/admin/TabelProdukTerlaris.jsx';
import TrenPenjualanChart from '../../components/admin/TrenPenjualanChart.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { HARI_INI, METRIK_MODEL, PENJUALAN_CONTOH, PREDIKSI_7_HARI } from '../../data/mockAnalitik.js';
import { bacaRiwayat } from '../../services/transaksiMock.js';

const PERIODE = [7, 14, 30];
const KANAL = ['Offline', 'WhatsApp', 'Instagram'];

const jumlahkan = (daftar) => daftar.reduce((n, s) => n + s.jumlah, 0);

function tanggal(selisih) {
  const d = new Date(HARI_INI);
  d.setDate(d.getDate() + selisih);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

// Persentase bulat yang totalnya tetap 100.
function persentase(nilai) {
  const total = nilai.reduce((a, b) => a + b, 0) || 1;
  const mentah = nilai.map((n) => (n / total) * 100);
  const hasil = mentah.map(Math.floor);
  const sisa = total && nilai.some(Boolean) ? 100 - hasil.reduce((a, b) => a + b, 0) : 0;
  mentah
    .map((m, i) => [m - hasil[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, sisa)
    .forEach(([, i]) => (hasil[i] += 1));
  return hasil;
}

function kelompok(penjualan, daftarNama, ambil) {
  const unit = daftarNama.map((nama) => jumlahkan(penjualan.filter((s) => ambil(s) === nama)));
  const persen = persentase(unit);
  return daftarNama.map((nama, i) => ({ nama, unit: unit[i], persen: persen[i] }));
}

// Penjualan baru dari halaman Transaksi ikut dihitung. Entri baru ditandai dengan adanya `kategori`.
function penjualanBaru() {
  return bacaRiwayat()
    .filter((m) => m.kategori && m.jenis === 'Keluar')
    .map((m) => ({ ...m, lalu: Math.max(0, Math.floor((HARI_INI - new Date(m.waktu).setHours(0, 0, 0, 0)) / 86400000)) }));
}

function Kartu({ judul, nilai, satuan, keterangan, ikon: Ikon, warna, sorot = false }) {
  return (
    <div className={`rounded-2xl border bg-white p-5 ${sorot ? 'border-blue-300' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">{judul}</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {nilai}
            {satuan && <span className="ml-2 text-sm font-medium text-slate-500">{satuan}</span>}
          </p>
        </div>
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${warna}`}>
          <Ikon size={20} strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-500">{keterangan}</p>
    </div>
  );
}

export default function AnalitikPenjualanPage() {
  const { produk, memuat, galat, muat } = useProducts();
  const [hari, setHari] = useState(7);
  const [baru] = useState(penjualanBaru);

  if (memuat) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
        <Spinner /> Memuat analitik penjualan...
      </p>
    );
  }
  if (galat) {
    return (
      <div role="alert" className="py-24 text-center">
        <p className="text-sm text-red-600">{galat}</p>
        <button type="button" onClick={muat} className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold">
          Coba lagi
        </button>
      </div>
    );
  }

  const semuaPenjualan = [
    ...PENJUALAN_CONTOH.map((s) => {
      const p = produk.find((x) => x.id === s.produkId);
      return p && { ...s, nama: p.nama_produk, kategori: p.nama_kategori, ukuran: p.ukuran };
    }).filter(Boolean),
    ...baru,
  ];
  const kini = semuaPenjualan.filter((s) => s.lalu < hari);
  const sebelum = semuaPenjualan.filter((s) => s.lalu >= hari && s.lalu < hari * 2);

  const total = jumlahkan(kini);
  const totalSebelum = jumlahkan(sebelum);
  const selisih = totalSebelum ? Math.round(((total - totalSebelum) / totalSebelum) * 100) : null;

  const kategori = kelompok(kini, KATEGORI_MASTER.map((k) => k.nama_kategori), (s) => s.kategori).sort((a, b) => b.unit - a.unit);
  const ukuran = kelompok(kini, UKURAN_OPSI, (s) => s.ukuran);
  const kanal = kelompok(kini, KANAL, (s) => s.kanal);
  const ukuranTeratas = [...ukuran].sort((a, b) => b.unit - a.unit)[0];
  const prediksi = PREDIKSI_7_HARI.reduce((a, b) => a + b, 0);

  // Per produk: hanya dipakai untuk catatan stok kritis di panel Wawasan AI (tidak ditampilkan di laporan).
  const produkTerjual = produk
    .map((p) => ({ ...p, unit: jumlahkan(kini.filter((s) => s.produkId === p.id)) }))
    .filter((p) => p.unit > 0);

  // Laporan terlaris per kategori dan ukuran: unit terjual dijumlahkan dari semua produk pada kategori + ukuran yang sama.
  const urutKategori = KATEGORI_MASTER.map((k) => k.nama_kategori);
  const terlaris = urutKategori
    .flatMap((nama) => UKURAN_OPSI.map((uk) => ({ nama, uk })))
    .map(({ nama, uk }) => {
      const milik = kini.filter((s) => s.kategori === nama && s.ukuran === uk);
      if (milik.length === 0) return null;
      const kanalUtama = kelompok(milik, KANAL, (s) => s.kanal).sort((a, b) => b.unit - a.unit)[0].nama;
      const stok = produk.filter((p) => p.nama_kategori === nama && p.ukuran === uk).reduce((n, p) => n + p.stok_pcs, 0);
      return { id: `${nama}|${uk}`, kategori: nama, ukuran: uk, unit: jumlahkan(milik), stok_pcs: stok, kanal: kanalUtama };
    })
    .filter(Boolean)
    .sort((a, b) => b.unit - a.unit);

  const tren = [
    ...Array.from({ length: hari }, (_, i) => {
      const lalu = hari - 1 - i;
      return { hari: tanggal(-lalu), aktual: jumlahkan(kini.filter((s) => s.lalu === lalu)), prediksi: null };
    }),
    ...PREDIKSI_7_HARI.map((n, i) => ({ hari: tanggal(i + 1), aktual: null, prediksi: n })),
  ];

  const perluIsi = produkTerjual.find((p) => p.stok_pcs <= 3);
  const wawasan = total
    ? `${kategori[0].nama} dan ${kategori[1].nama} paling laris dalam ${hari} hari terakhir, dan ukuran ${ukuranTeratas.nama} paling banyak terjual.` +
      (perluIsi ? ` Stok ${perluIsi.nama_produk} (${perluIsi.ukuran}) tinggal ${perluIsi.stok_pcs} pcs, sebaiknya segera diisi ulang.` : '')
    : 'Belum ada penjualan pada periode ini.';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Analitik Penjualan</h1>
          <p className="mt-1 text-sm text-slate-500">Analisis unit terjual, kategori terlaris, dan proyeksi permintaan.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Periode">
          {PERIODE.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={hari === n}
              onClick={() => setHari(n)}
              className={`h-11 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                hari === n ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {n} Hari Terakhir
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kartu
          judul="Total Unit Terjual"
          nilai={total}
          satuan="pcs"
          keterangan={selisih === null ? 'Belum ada data pembanding' : `${selisih > 0 ? '+' : ''}${selisih}% dibanding ${hari} hari sebelumnya`}
          ikon={Package}
          warna="bg-blue-100 text-blue-700"
        />
        <Kartu
          judul="Kategori Terlaris"
          nilai={total ? kategori[0].nama : '-'}
          keterangan={`${kategori[0].unit} pcs keluar (${kategori[0].persen}% total)`}
          ikon={Layers}
          warna="bg-amber-100 text-amber-700"
        />
        <Kartu
          judul="Ukuran Terlaris"
          nilai={total ? ukuranTeratas.nama : '-'}
          keterangan={`${ukuranTeratas.unit} pcs keluar (${ukuranTeratas.persen}% total)`}
          ikon={TrendingUp}
          warna="bg-emerald-100 text-emerald-700"
        />
        <Kartu
          judul="Prediksi 7 Hari"
          nilai={`~${prediksi}`}
          satuan="pcs"
          keterangan={`Estimasi contoh · MAE ${METRIK_MODEL.mae} unit`}
          ikon={Sparkles}
          warna="bg-blue-100 text-blue-700"
          sorot
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">Tren Penjualan Unit &amp; Proyeksi Penjualan</h2>
          <div className="mt-2 flex gap-5 text-xs font-semibold text-slate-700">
            <span className="flex items-center gap-2">
              <span className="w-6 border-t-[3px] border-blue-600" aria-hidden="true" />
              Aktual
            </span>
            <span className="flex items-center gap-2">
              <span className="w-6 border-t-[3px] border-dashed border-amber-600" aria-hidden="true" />
              Prediksi AI (contoh)
            </span>
          </div>
          <p className="mt-4 text-xs text-slate-500">Unit terjual (pcs) per hari</p>
          <TrenPenjualanChart data={tren} />
        </section>
        <PanelKanal data={kanal} total={total} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <PanelKategori data={kategori} />
        <PanelUkuran data={ukuran} />
        <PanelWawasan hari={hari} teks={wawasan} />
      </div>

      <TabelProdukTerlaris data={terlaris} />
    </div>
  );
}