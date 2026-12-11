import { useCallback, useState } from 'react';
import { Package, RefreshCw, Sparkles, Star, TriangleAlert } from 'lucide-react';
import DialogRestock from '../../components/admin/DialogRestock.jsx';
import TabelRestock from '../../components/admin/TabelRestock.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { METRIK_MODEL } from '../../data/mockAnalitik.js';
import { DATA_RESTOCK, NARASI_RESTOCK } from '../../data/mockRestock.js';
import { bacaRiwayat, tambahRiwayat } from '../../services/transaksiMock.js';
import { getBatasMenipis } from '../../utils/stock.js';

// Stok baris = stok awal pada desain + restock yang sudah dicatat. Baris hilang jika stoknya sudah aman.
function susunDaftar(riwayat) {
  return DATA_RESTOCK.map((d) => {
    const masuk = riwayat.filter((m) => m.restock === d.id).reduce((n, m) => n + m.jumlah, 0);
    const stok = d.stok + masuk;
    // Sebelum ada restock, angka saran persis seperti desain.
    const saran = masuk ? Math.max(d.saran - masuk, getBatasMenipis() + 1 - stok) : d.saran;
    return { ...d, stok, saran };
  }).filter((d) => d.stok <= getBatasMenipis());
}

function Kartu({ judul, nilai, satuan, keterangan, ikon: Ikon, warna, bahaya = false }) {
  return (
    <div className={`rounded-2xl border bg-white p-5 ${bahaya ? 'border-red-200' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">{judul}</p>
          <p className={`mt-2 text-3xl font-extrabold tracking-tight ${bahaya ? 'text-red-700' : ''}`}>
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

export default function RekomendasiRestockPage() {
  const toast = useToast();
  const [riwayat, setRiwayat] = useState(bacaRiwayat);
  const [dipilih, setDipilih] = useState(null);
  const [menganalisis, setMenganalisis] = useState(false);
  const tutup = useCallback(() => setDipilih(null), []);

  const daftar = susunDaftar(riwayat);
  const habis = daftar.filter((d) => d.stok === 0).length;
  const totalSaran = daftar.reduce((n, d) => n + d.saran, 0);

  const perKategori = Object.values(
    daftar.reduce((hasil, d) => {
      hasil[d.kategori] ??= { nama: d.kategori, saran: 0, ukuran: [] };
      hasil[d.kategori].saran += d.saran;
      hasil[d.kategori].ukuran.push(d.ukuran);
      return hasil;
    }, {}),
  ).sort((a, b) => b.saran - a.saran);
  const utama = perKategori[0];

  const analisisUlang = async () => {
    setMenganalisis(true);
    await new Promise((r) => setTimeout(r, 900));
    setMenganalisis(false);
    toast.sukses('Analisis diperbarui.');
  };

  const simpanRestock = (item, jumlah) => {
    const entri = tambahRiwayat({
      restock: item.id,
      nama: `Restock ${item.kategori}`,
      kategori: item.kategori,
      warna: '-',
      ukuran: item.ukuran,
      jenis: 'Masuk',
      jumlah,
      kanal: 'Stok baru',
    });
    setRiwayat((lama) => [entri, ...lama]);
    toast.sukses(`Stok ${item.kategori} ukuran ${item.ukuran} bertambah ${jumlah} pcs.`);
    setDipilih(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Rekomendasi Restock</h1>
          <p className="mt-1 text-sm text-slate-500">
            Rekomendasi pengisian ulang stok berbasis model forecasting unit dan narasi restock AI.
          </p>
        </div>
        <button
          type="button"
          onClick={analisisUlang}
          disabled={menganalisis}
          className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {menganalisis ? <Spinner /> : <RefreshCw size={16} />}
          Buat Ulang Analisis AI
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Kartu
          judul="Perlu Restock Segera"
          nilai={daftar.length}
          satuan="produk"
          keterangan={`${habis} habis & ${daftar.length - habis} stok menipis`}
          ikon={TriangleAlert}
          warna="bg-red-100 text-red-700"
          bahaya
        />
        <Kartu
          judul="Saran Tambah Unit"
          nilai={`+${totalSaran}`}
          satuan="pcs"
          keterangan="Proyeksi kebutuhan 7 hari ke depan"
          ikon={Package}
          warna="bg-blue-100 text-blue-700"
        />
        <Kartu
          judul="Prioritas Utama"
          nilai={utama?.nama ?? '-'}
          keterangan={
            !utama ? 'Semua stok aman' : utama.nama === 'Blouse' ? 'Ukuran M paling cepat habis' : `Saran tambah ${utama.saran} pcs`
          }
          ikon={Star}
          warna="bg-amber-100 text-amber-700"
        />
        <Kartu
          judul="Akurasi Model AI"
          nilai={METRIK_MODEL.mae}
          satuan="MAE"
          keterangan={`RMSE ${METRIK_MODEL.rmse}`}
          ikon={Sparkles}
          warna="bg-emerald-100 text-emerald-700"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Narasi Rekomendasi Restock AI Mingguan</h2>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">AI Generatif · Aktif</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Ringkasan strategis otomatis berdasarkan stok saat ini dan proyeksi unit terjual (tanpa data harga atau margin laba).
          </p>
          <ol className="mt-4 space-y-3">
            {NARASI_RESTOCK.map((n, i) => (
              <li key={n.judul} className="rounded-xl border border-blue-100 bg-white p-4">
                <p className="text-sm font-bold text-blue-800">
                  {i + 1}. {n.judul}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.teks}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-slate-500">
            Status API: terhubung ke FastAPI · Fallback otomatis aktif jika kuota API mencapai batas.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">Saran Tambah Unit per Kategori &amp; Ukuran</h2>
          <p className="mt-1 text-xs text-slate-500">Berdasarkan selisih stok tersedia vs estimasi permintaan 7 hari</p>
          <ul className="mt-7 space-y-6">
            {perKategori.map((k) => {
              const abu = k.nama === 'Celana';
              return (
                <li key={k.nama}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span>
                      {k.nama} ({k.ukuran[0] === 'Semua Ukuran' ? 'Semua Ukuran' : `Ukuran ${k.ukuran.join(', ')}`})
                    </span>
                    <b className={`whitespace-nowrap ${abu ? 'text-slate-700' : 'text-blue-600'}`}>+{k.saran} pcs</b>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${abu ? 'bg-slate-500' : 'bg-blue-600'}`}
                      style={{ width: `${(k.saran / utama.saran) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <TabelRestock data={daftar} onRestock={setDipilih} />

      {dipilih && (
        <DialogRestock
          item={{ ...dipilih, nama_produk: dipilih.kategori, stok_pcs: dipilih.stok }}
          onBatal={tutup}
          onSimpan={(_, jumlah) => simpanRestock(dipilih, jumlah)}
        />
      )}
    </div>
  );
}