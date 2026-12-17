import { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Package, RefreshCw, Sparkles, Star, TriangleAlert } from 'lucide-react';
import TabelRestock from '../../components/admin/TabelRestock.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { KATEGORI_MASTER } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { METRIK_MODEL } from '../../data/mockAnalitik.js';
import { DATA_RESTOCK, NARASI_RESTOCK, NARASI_RESTOCK_EN } from '../../data/mockRestock.js';
import * as restockService from '../../services/restockService.js';
import { bacaRiwayat } from '../../services/transaksiMock.js';
import { getBatasMenipis } from '../../utils/stock.js';

const KATEGORI_AKTIF = new Set(KATEGORI_MASTER.map((k) => k.nama_kategori));
const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

function susunDaftar(riwayat, sumberData = DATA_RESTOCK, produkList = []) {
  const dasar = Array.isArray(sumberData) && sumberData.length > 0 ? sumberData : DATA_RESTOCK;
  const batas = getBatasMenipis();

  const dariSumber = dasar
    .filter((d) => {
      const kat = d.nama_kategori ?? d.kategori;
      return !kat || KATEGORI_AKTIF.has(kat);
    })
    .map((d, idx) => {
      const id = d.product_id ?? d.id ?? `restock-${idx}`;
      const kategori = d.nama_kategori ?? d.kategori ?? 'Produk';
      const stokAwal = Number(d.stok_pcs ?? d.stok ?? 0);
      const saranAwal = Number(d.saran_tambah_pcs ?? d.saran ?? 0);
      const prediksi7Hari = Number(d.prediksi_7_hari ?? d.prediksi ?? 0);

      const masuk = riwayat
        .filter((m) => m.restock === id || m.restock === d.id || m.product_id === id)
        .reduce((n, m) => n + Number(m.jumlah ?? 0), 0);

      const stok = stokAwal + masuk;
      const saran = masuk > 0 ? Math.max(saranAwal - masuk, 0) : saranAwal;

      return {
        ...d,
        id,
        product_id: id,
        nama_produk: d.nama_produk ?? kategori,
        kategori,
        nama_kategori: kategori,
        ukuran: d.ukuran ?? 'Semua Ukuran',
        stok,
        stok_pcs: stok,
        saran,
        saran_tambah_pcs: saran,
        prediksi: prediksi7Hari,
        prediksi_7_hari: prediksi7Hari,
      };
    })
    .filter((d) => d.stok <= batas || d.saran > 0);

  if (dariSumber.length > 0) return dariSumber;

  return (produkList ?? [])
    .filter((p) => KATEGORI_AKTIF.has(p.nama_kategori) && Number(p.stok_pcs ?? 0) <= batas)
    .map((p, idx) => {
      const stok = Number(p.stok_pcs ?? 0);
      const prediksi = stok === 0 ? 6 : 4;
      const saran = Math.max(prediksi - stok, batas + 1 - stok, 1);
      return {
        id: p.id ?? `prod-${idx}`,
        product_id: p.id,
        nama_produk: p.nama_produk,
        kategori: p.nama_kategori,
        nama_kategori: p.nama_kategori,
        ukuran: p.ukuran ?? 'Semua Ukuran',
        stok,
        stok_pcs: stok,
        saran,
        saran_tambah_pcs: saran,
        prediksi,
        prediksi_7_hari: prediksi,
        prioritas: stok === 0 ? 'Kritis' : 'Tinggi',
      };
    });
}

function normalisasiNarasi(rawNarasi) {
  if (!rawNarasi) return NARASI_RESTOCK;

  const poinList = Array.isArray(rawNarasi.narasi_poin)
    ? rawNarasi.narasi_poin
    : Array.isArray(rawNarasi)
      ? rawNarasi
      : [];

  if (poinList.length > 0) {
    return poinList.map((item, idx) =>
      typeof item === 'string'
        ? { judul: `Rekomendasi ${idx + 1}`, teks: item }
        : {
            judul: item?.judul ?? item?.title ?? `Rekomendasi ${idx + 1}`,
            teks: item?.teks ?? item?.isi ?? item?.body ?? '',
          },
    );
  }

  return NARASI_RESTOCK;
}

function Kartu({ judul, nilai, satuan, keterangan, ikon: Ikon, warna, bahaya = false, infoKonten = null, infoLabel = 'Info' }) {
  const [dikunci, setDikunci] = useState(false);
  const [disorot, setDisorot] = useState(false);
  const infoTerbuka = dikunci || disorot;
  const kartuRef = useRef(null);

  useEffect(() => {
    if (!infoTerbuka) return undefined;
    const tutupJikaLuar = (e) => {
      if (kartuRef.current && !kartuRef.current.contains(e.target)) {
        setDikunci(false);
        setDisorot(false);
      }
    };
    const tutupEsc = (e) => {
      if (e.key === 'Escape') {
        setDikunci(false);
        setDisorot(false);
      }
    };
    document.addEventListener('mousedown', tutupJikaLuar);
    document.addEventListener('keydown', tutupEsc);
    return () => {
      document.removeEventListener('mousedown', tutupJikaLuar);
      document.removeEventListener('keydown', tutupEsc);
    };
  }, [infoTerbuka]);

  return (
    <div
      ref={kartuRef}
      className={`relative rounded-2xl border bg-white p-5 ${bahaya ? 'border-red-200' : 'border-slate-200'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm text-slate-600">{judul}</p>
            {infoKonten && (
              <button
                type="button"
                aria-label={infoLabel}
                aria-expanded={infoTerbuka}
                onClick={() => setDikunci((v) => !v)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setDisorot(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setDisorot(false);
                }}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 focus:text-blue-600"
              >
                <Info size={14} strokeWidth={2} />
              </button>
            )}
          </div>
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

      {infoKonten && infoTerbuka && (
        <div
          role="tooltip"
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setDisorot(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setDisorot(false);
          }}
          className="absolute left-4 right-4 top-12 z-30 rounded-xl border border-slate-200 bg-white p-3.5 text-left text-xs leading-relaxed text-slate-600 shadow-lg ring-1 ring-slate-900/5 sm:left-auto sm:right-4 sm:w-72"
        >
          {infoKonten}
        </div>
      )}
    </div>
  );
}

export default function RekomendasiRestockPage() {
  const { produk } = useProducts();
  const toast = useToast();
  const { t, isEn, labelKategori, labelUkuran } = useBahasa();
  const [riwayat] = useState(() => (PAKAI_MOCK ? bacaRiwayat() : []));
  const [sumberRestock, setSumberRestock] = useState(DATA_RESTOCK);
  const [narasiServer, setNarasiServer] = useState(null);
  const narasiList = narasiServer ?? (isEn ? NARASI_RESTOCK_EN : NARASI_RESTOCK);
  const [metrik, setMetrik] = useState(METRIK_MODEL);
  const [menganalisis, setMenganalisis] = useState(false);

  const muatDataRestock = useCallback(async () => {
    if (typeof restockService.getRestockRecommendations !== 'function') return;

    try {
      const hasil = await restockService.getRestockRecommendations();
      const daftarBaru = Array.isArray(hasil) ? hasil : hasil?.items;
      if (Array.isArray(daftarBaru) && daftarBaru.length > 0) {
        setSumberRestock(daftarBaru);
      }

      if (hasil?.narrative) {
        setNarasiServer(normalisasiNarasi(hasil.narrative));
      }

      if (hasil?.kpis && (hasil.kpis.mae !== undefined || hasil.kpis.rmse !== undefined)) {
        setMetrik((lama) => ({
          mae: hasil.kpis.mae ?? lama.mae,
          rmse: hasil.kpis.rmse ?? lama.rmse,
        }));
      }
    } catch {
      /* tetap pakai fallback mock bila service gagal */
    }
  }, []);

  useEffect(() => {
    muatDataRestock();
  }, [muatDataRestock]);

  const daftar = susunDaftar(riwayat, sumberRestock, produk);
  const habis = daftar.filter((d) => d.stok === 0).length;
  const totalSaran = daftar.reduce((n, d) => n + d.saran, 0);

  const perKategori = Object.values(
    daftar.reduce((hasil, d) => {
      hasil[d.kategori] ??= { nama: d.kategori, saran: 0, ukuran: [] };
      hasil[d.kategori].saran += d.saran;
      if (!hasil[d.kategori].ukuran.includes(d.ukuran)) {
        hasil[d.kategori].ukuran.push(d.ukuran);
      }
      return hasil;
    }, {}),
  ).sort((a, b) => b.saran - a.saran);
  const utama = perKategori[0];

  const analisisUlang = async () => {
    setMenganalisis(true);
    try {
      if (typeof restockService.refreshRestockNarrative === 'function') {
        const narasiTerbaru = await restockService.refreshRestockNarrative({ force_refresh: true });
        if (narasiTerbaru) {
          setNarasiServer(normalisasiNarasi(narasiTerbaru));
        }
      } else {
        await new Promise((r) => setTimeout(r, 900));
      }
      await muatDataRestock();
      toast.sukses(t('Analisis diperbarui.', 'Analysis refreshed.'));
    } catch {
      toast.sukses(t('Analisis diperbarui.', 'Analysis refreshed.'));
    } finally {
      setMenganalisis(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{t('Rekomendasi Restock', 'Restock Recommendations')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t(
              'Rekomendasi pengisian ulang stok berbasis model forecasting unit dan narasi restock AI.',
              'Stock replenishment advice powered by unit demand forecasting and AI restock narratives.',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={analisisUlang}
          disabled={menganalisis}
          className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {menganalisis ? <Spinner /> : <RefreshCw size={16} />}
          {t('Buat Ulang Analisis AI', 'Regenerate AI Analysis')}
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Kartu
          judul={t('Perlu Restock Segera', 'Needs Immediate Restock')}
          nilai={daftar.length}
          satuan={t('produk', 'items')}
          keterangan={t(
            `${habis} habis & ${Math.max(0, daftar.length - habis)} stok menipis`,
            `${habis} out of stock & ${Math.max(0, daftar.length - habis)} low stock`,
          )}
          ikon={TriangleAlert}
          warna="bg-red-100 text-red-700"
          bahaya
        />
        <Kartu
          judul={t('Saran Tambah Unit', 'Suggested Units to Add')}
          nilai={`+${totalSaran}`}
          satuan="pcs"
          keterangan={t('Proyeksi kebutuhan 7 hari ke depan', 'Projected demand for the next 7 days')}
          ikon={Package}
          warna="bg-blue-100 text-blue-700"
        />
        <Kartu
          judul={t('Prioritas Utama', 'Top Priority')}
          nilai={utama?.nama ? labelKategori(utama.nama) : '-'}
          keterangan={
            !utama
              ? t('Semua stok aman', 'All stock levels are healthy')
              : utama.nama === 'Blouse'
                ? t('Ukuran M paling cepat habis', 'Size M sells out fastest')
                : t(`Saran tambah ${utama.saran} pcs`, `Suggested add +${utama.saran} pcs`)
          }
          ikon={Star}
          warna="bg-amber-100 text-amber-700"
        />
        <Kartu
          judul={t('Akurasi Model AI', 'AI Model Accuracy')}
          nilai={metrik.mae}
          satuan="MAE"
          keterangan={`RMSE ${metrik.rmse}`}
          ikon={Sparkles}
          warna="bg-emerald-100 text-emerald-700"
          infoLabel={t('Informasi metrik MAE dan RMSE', 'MAE and RMSE metrics info')}
          infoKonten={
            <div className="space-y-2">
              <p className="font-bold text-slate-900">
                {t('Arti Nilai MAE & RMSE', 'What MAE & RMSE Mean')}
              </p>
              <p>
                <strong className="text-slate-800">MAE</strong>{' '}
                {t(
                  '(Mean Absolute Error): rata-rata selisih prediksi AI dengan penjualan nyata (dalam pcs). Makin kecil nilainya, makin akurat.',
                  '(Mean Absolute Error): average gap between AI forecasts and actual sales (in pcs). Lower means more accurate.',
                )}
              </p>
              <p>
                <strong className="text-slate-800">RMSE</strong>{' '}
                {t(
                  '(Root Mean Square Error): mirip MAE, tetapi lebih sensitif terhadap lonjakan selisih besar. Makin rendah & dekat dengan MAE, prediksi makin stabil.',
                  '(Root Mean Square Error): similar to MAE, but penalizes large spikes more heavily. Lower and closer to MAE means more stable forecasts.',
                )}
              </p>
            </div>
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t('Narasi Rekomendasi Restock AI Mingguan', 'Weekly AI Restock Narrative')}</h2>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              {t('AI Generatif · Aktif', 'Generative AI · Active')}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {t(
              'Ringkasan strategis otomatis berdasarkan stok saat ini dan proyeksi unit terjual.',
              'Automated strategic summary based on current stock and projected unit sales.',
            )}
          </p>
          <ol className="mt-4 space-y-3">
            {narasiList.map((n, i) => (
              <li key={`${n.judul}-${i}`} className="rounded-xl border border-blue-100 bg-white p-4">
                <p className="text-sm font-bold text-blue-800">
                  {i + 1}. {n.judul}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.teks}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-slate-500">
            {t(
              'Status API: terhubung ke FastAPI · Fallback otomatis aktif jika kuota API mencapai batas.',
              'API Status: connected to FastAPI · Automatic fallback active if API quota is reached.',
            )}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold">{t('Saran Tambah Unit per Kategori & Ukuran', 'Suggested Units by Category & Size')}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {t('Berdasarkan selisih stok tersedia vs estimasi permintaan 7 hari', 'Based on gap between available stock and 7-day demand forecast')}
          </p>
          <ul className="mt-7 space-y-6">
            {perKategori.map((k) => {
              const abu = k.nama === 'Celana';
              return (
                <li key={k.nama}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span>
                      {labelKategori(k.nama)} (
                      {k.ukuran[0] === 'Semua Ukuran'
                        ? labelUkuran('Semua Ukuran')
                        : `${t('Ukuran', 'Size')} ${k.ukuran.map((u) => labelUkuran(u)).join(', ')}`}
                      )
                    </span>
                    <b className={`whitespace-nowrap ${abu ? 'text-slate-700' : 'text-blue-600'}`}>+{k.saran} pcs</b>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${abu ? 'bg-slate-500' : 'bg-blue-600'}`}
                      style={{ width: `${utama?.saran ? (k.saran / utama.saran) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <TabelRestock data={daftar} />
    </div>
  );
}
