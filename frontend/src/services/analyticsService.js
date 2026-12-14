import api, { normalisasiGalat } from './api.js';
import { KATEGORI_MASTER, UKURAN_OPSI } from '../constants/produk.js';
import { getBatasMenipis, getStatusStok, STATUS_STOK } from '../utils/stock.js';
import { bacaProduk } from './mockDb.js';
import { bacaMutasiMock } from './mutationService.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const buka = (res) => res.data?.data ?? res.data;

function hitungAnalitikMock(filters = {}) {
  const filterKat = filters.kategori && filters.kategori !== 'Semua' ? filters.kategori.toLowerCase() : null;
  const filterKanal = filters.kanal && filters.kanal !== 'Semua' ? filters.kanal.toLowerCase() : null;
  const filterUkuran = filters.ukuran && filters.ukuran !== 'Semua' ? filters.ukuran.toLowerCase() : null;

  const produk = bacaProduk().filter((p) => {
    if (filterKat && String(p.nama_kategori || '').toLowerCase() !== filterKat) return false;
    if (filterUkuran && String(p.ukuran || '').toLowerCase() !== filterUkuran) return false;
    return true;
  });
  const allowedIds = new Set(produk.map((p) => p.id));
  const mutasi = bacaMutasiMock().filter((m) => allowedIds.has(m.product_id));
  const batas = getBatasMenipis();
  const sekarang = Date.now();
  const hariMs = 86400000;

  const keluar = mutasi.filter(
    (m) => m.jenis === 'KELUAR' && (!filterKanal || String(m.kanal || '').toLowerCase() === filterKanal),
  );
  const terjual7 = keluar
    .filter((m) => sekarang - new Date(m.waktu_transaksi).getTime() <= 7 * hariMs)
    .reduce((acc, m) => acc + m.jumlah, 0);
  const terjual30 = keluar
    .filter((m) => sekarang - new Date(m.waktu_transaksi).getTime() <= 30 * hariMs)
    .reduce((acc, m) => acc + m.jumlah, 0);

  const trenHarian = [];
  for (let i = 6; i >= 0; i -= 1) {
    const tanggal = new Date(sekarang - i * hariMs).toISOString().slice(0, 10);
    const unitTerjual = keluar
      .filter((m) => m.waktu_transaksi.slice(0, 10) === tanggal)
      .reduce((acc, m) => acc + m.jumlah, 0);
    const unitMasuk = mutasi
      .filter((m) => m.jenis === 'MASUK' && m.waktu_transaksi.slice(0, 10) === tanggal)
      .reduce((acc, m) => acc + m.jumlah, 0);
    trenHarian.push({ tanggal, unit_terjual: unitTerjual, unit_masuk: unitMasuk });
  }

  const petaKategori = new Map(
    KATEGORI_MASTER.map((k) => [
      k.id,
      { id: k.id, nama_kategori: k.nama_kategori, unit_terjual: 0, total_stok_pcs: 0 },
    ]),
  );
  for (const p of produk) {
    const entri = petaKategori.get(p.category_id);
    if (entri) entri.total_stok_pcs += p.stok_pcs;
  }

  const petaProduk = new Map();
  for (const m of keluar) {
    petaProduk.set(m.product_id, (petaProduk.get(m.product_id) || 0) + m.jumlah);
    const prod = produk.find((p) => p.id === m.product_id);
    if (prod && petaKategori.has(prod.category_id)) {
      petaKategori.get(prod.category_id).unit_terjual += m.jumlah;
    }
  }

  const rankingKategori = [...petaKategori.values()].sort(
    (a, b) => b.unit_terjual - a.unit_terjual || b.total_stok_pcs - a.total_stok_pcs,
  );

  const rankingProduk = produk
    .map((p) => ({
      product_id: p.id,
      nama_produk: p.nama_produk,
      nama_kategori: p.nama_kategori,
      warna: p.warna,
      ukuran: p.ukuran,
      unit_terjual: petaProduk.get(p.id) || 0,
      stok_pcs: p.stok_pcs,
      status_stok: getStatusStok(p.stok_pcs),
    }))
    .sort((a, b) => b.unit_terjual - a.unit_terjual || a.stok_pcs - b.stok_pcs)
    .slice(0, 10);

  const kanalUnik = [...new Set(['Toko Offline', 'WhatsApp', 'Instagram', ...keluar.map((m) => m.kanal)])];
  const totalKeluar = keluar.reduce((acc, m) => acc + m.jumlah, 0) || 1;
  const distribusiKanal = kanalUnik.map((k) => {
    const unit = keluar.filter((m) => m.kanal === k).reduce((acc, m) => acc + m.jumlah, 0);
    return { kanal: k, unit_terjual: unit, persentase: Math.round((unit / totalKeluar) * 100) };
  });

  const distribusiUkuran = UKURAN_OPSI.map((uk) => {
    const prodsUk = produk.filter((p) => p.ukuran === uk);
    const ids = new Set(prodsUk.map((p) => p.id));
    const unit = keluar.filter((m) => ids.has(m.product_id)).reduce((acc, m) => acc + m.jumlah, 0);
    return {
      ukuran: uk,
      unit_terjual: unit,
      stok_pcs: prodsUk.reduce((acc, p) => acc + p.stok_pcs, 0),
    };
  });

  const habisCount = produk.filter((p) => getStatusStok(p.stok_pcs) === STATUS_STOK.HABIS).length;
  const menipisCount = produk.filter((p) => getStatusStok(p.stok_pcs) === STATUS_STOK.MENIPIS).length;

  return {
    kpis: {
      total_produk: produk.length,
      total_stok_pcs: produk.reduce((acc, p) => acc + p.stok_pcs, 0),
      unit_terjual_7_hari: terjual7,
      unit_terjual_30_hari: terjual30,
      stok_habis_count: habisCount,
      stok_menipis_count: menipisCount,
      perlu_perhatian_count: habisCount + menipisCount,
      batas_stok_menipis: batas,
      kategori_terlaris: rankingKategori[0]?.nama_kategori || '-',
    },
    tren_harian: trenHarian,
    ranking_kategori: rankingKategori,
    ranking_produk: rankingProduk,
    distribusi_kanal: distribusiKanal,
    distribusi_ukuran: distribusiUkuran,
  };
}

export async function getAnalyticsSummary(filters = {}) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(240);
      return hitungAnalitikMock(filters);
    }
    const params = {};
    if (filters.kategori && filters.kategori !== 'Semua') params.kategori = filters.kategori;
    if (filters.kanal && filters.kanal !== 'Semua') params.kanal = filters.kanal;
    if (filters.ukuran && filters.ukuran !== 'Semua') params.ukuran = filters.ukuran;
    return buka(await api.get('/analytics/summary', { params }));
  } catch (error) {
    throw normalisasiGalat(error, 'Ringkasan analitik penjualan gagal dimuat.');
  }
}
