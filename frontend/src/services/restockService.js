import api, { normalisasiGalat } from './api.js';
import { getBatasMenipis, getStatusStok } from '../utils/stock.js';
import { bacaProduk } from './mockDb.js';
import { bacaMutasiMock } from './mutationService.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const KUNCI_NARASI = 'royalstore_narasi_mingguan_v1';
const buka = (res) => res.data?.data ?? res.data;

function getIsoWeekLabel(date = new Date()) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function susunNarasiRuleBased(items, periodeLabel) {
  const prioritas = items.filter((i) => i.saran_tambah_pcs > 0).slice(0, 3);
  const poin = [];

  if (prioritas.length > 0) {
    prioritas.forEach((p) => {
      poin.push(
        `Prioritaskan restock ${p.nama_produk} (${p.nama_kategori}, ukuran ${p.ukuran}): sisa ${p.stok_pcs} pcs, prediksi permintaan 7 hari ke depan ${p.prediksi_7_hari} pcs — disarankan tambah minimal ${p.saran_tambah_pcs} pcs.`,
      );
    });
  } else {
    poin.push(
      `Seluruh stok 6 kategori utama pada periode ${periodeLabel} berada dalam kondisi aman untuk memenuhi estimasi permintaan minggu ini.`,
    );
  }

  const perKategori = new Map();
  items.forEach((i) => {
    perKategori.set(i.nama_kategori, (perKategori.get(i.nama_kategori) || 0) + i.saran_tambah_pcs);
  });
  const topCat = [...perKategori.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topCat && topCat[1] > 0) {
    poin.push(
      `Saat memilih bal thrift minggu ini, fokuskan alokasi terbesar pada kategori ${topCat[0]} (total kebutuhan saran +${topCat[1]} pcs).`,
    );
  }

  return {
    periode_label: periodeLabel,
    narasi_poin: poin,
    sumber: 'FALLBACK_RULE',
    generated_at: new Date().toISOString(),
    cache_hit: false,
  };
}

function hitungRekomendasiMock() {
  const produk = bacaProduk();
  const mutasi = bacaMutasiMock().filter((m) => m.jenis === 'KELUAR');
  const batas = getBatasMenipis();

  const terjualPerProduk = new Map();
  mutasi.forEach((m) => {
    terjualPerProduk.set(m.product_id, (terjualPerProduk.get(m.product_id) || 0) + m.jumlah);
  });

  const prioRank = { Kritis: 0, Tinggi: 1, Sedang: 2 };
  const items = produk
    .map((p) => {
      const hist = terjualPerProduk.get(p.id) || 0;
      const prediksi = Math.max(hist + (p.stok_pcs <= batas ? 4 : 1), p.stok_pcs === 0 ? 6 : 2);
      const target = Math.max(prediksi, batas + 2);
      const saran = Math.max(0, target - p.stok_pcs);
      let prioritas = 'Sedang';
      if (p.stok_pcs === 0 || (saran > 0 && p.stok_pcs <= 1)) prioritas = 'Kritis';
      else if (p.stok_pcs <= batas || saran >= 3) prioritas = 'Tinggi';

      return {
        product_id: p.id,
        nama_produk: p.nama_produk,
        category_id: p.category_id,
        nama_kategori: p.nama_kategori,
        warna: p.warna,
        ukuran: p.ukuran,
        stok_pcs: p.stok_pcs,
        status_stok: getStatusStok(p.stok_pcs),
        prediksi_7_hari: prediksi,
        saran_tambah_pcs: saran,
        prioritas,
        mae: 1.08,
        rmse: 1.55,
      };
    })
    .sort((a, b) => prioRank[a.prioritas] - prioRank[b.prioritas] || b.saran_tambah_pcs - a.saran_tambah_pcs);

  const catAgg = new Map();
  items.forEach((item) => {
    const prev = catAgg.get(item.nama_kategori) || {
      nama_kategori: item.nama_kategori,
      prediksi_7_hari: 0,
      saran_tambah_pcs: 0,
      stok_tersisa: 0,
    };
    prev.prediksi_7_hari += item.prediksi_7_hari;
    prev.saran_tambah_pcs += item.saran_tambah_pcs;
    prev.stok_tersisa += item.stok_pcs;
    catAgg.set(item.nama_kategori, prev);
  });

  const ringkasanKategori = [...catAgg.values()].sort(
    (a, b) => b.saran_tambah_pcs - a.saran_tambah_pcs || b.prediksi_7_hari - a.prediksi_7_hari,
  );
  const perluRestock = items.filter((i) => i.saran_tambah_pcs > 0);
  const periodeLabel = getIsoWeekLabel();

  let narrative = null;
  try {
    const cached = JSON.parse(localStorage.getItem(KUNCI_NARASI));
    if (cached && cached.periode_label === periodeLabel) {
      narrative = { ...cached, cache_hit: true };
    }
  } catch {
    /* abaikan */
  }
  if (!narrative) {
    narrative = susunNarasiRuleBased(items, periodeLabel);
    try {
      localStorage.setItem(KUNCI_NARASI, JSON.stringify(narrative));
    } catch {
      /* abaikan */
    }
  }

  return {
    periode_label: periodeLabel,
    kpis: {
      perlu_restock_count: perluRestock.length,
      kritis_count: items.filter((i) => i.prioritas === 'Kritis').length,
      total_saran_tambah_pcs: perluRestock.reduce((acc, i) => acc + i.saran_tambah_pcs, 0),
      prioritas_utama_kategori: ringkasanKategori[0]?.nama_kategori || '-',
      mae: 1.08,
      rmse: 1.55,
    },
    ringkasan_kategori: ringkasanKategori,
    narrative,
    items,
  };
}

export async function getRestockRecommendations(params = {}) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(260);
      return hitungRekomendasiMock();
    }
    return buka(await api.get('/restock', { params }));
  } catch (error) {
    throw normalisasiGalat(error, 'Rekomendasi restock gagal dimuat.');
  }
}

export async function refreshRestockNarrative({ periode_label, force_refresh = true } = {}) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(600);
      const data = hitungRekomendasiMock();
      const periode = periode_label || data.periode_label;
      const narasiBaru = susunNarasiRuleBased(data.items, periode);
      try {
        localStorage.setItem(KUNCI_NARASI, JSON.stringify(narasiBaru));
      } catch {
        /* abaikan */
      }
      return narasiBaru;
    }
    return buka(
      await api.post(
        '/restock/narrative',
        { periode_label, force_refresh },
        { timeout: 25000 },
      ),
    );
  } catch (error) {
    throw normalisasiGalat(error, 'Narasi rekomendasi restock gagal diperbarui.');
  }
}
