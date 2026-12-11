// Perhitungan rekomendasi restock (simulasi) dari data stok dan penjualan contoh. Satuan pcs.
// Saat model forecasting tersambung, ganti `perkiraanPermintaan` dengan hasil API model.
import { PENJUALAN_CONTOH, PREDIKSI_7_HARI } from '../data/mockAnalitik.js';
import { STATUS_STOK, getBatasMenipis, getStatusStok } from './stock.js';

const URUTAN_PRIORITAS = { Kritis: 0, Tinggi: 1, Sedang: 2 };

// Prediksi 7 hari per produk = total prediksi toko dibagi menurut porsi penjualan 30 hari terakhir.
export function perkiraanPermintaan() {
  const bulan = PENJUALAN_CONTOH.filter((s) => s.lalu < 30);
  const totalPrediksi = PREDIKSI_7_HARI.reduce((a, b) => a + b, 0);
  const unit = new Map();
  bulan.forEach((s) => unit.set(s.produkId, (unit.get(s.produkId) ?? 0) + s.jumlah));
  return new Map([...unit].map(([id, n]) => [id, Math.round((n / bulan.length) * totalPrediksi)]));
}

// Kritis: habis dan prediksi >= 5. Tinggi: habis, atau prediksi melebihi stok. Sedang: sisanya.
function tentukanPrioritas(stok, prediksi) {
  if (stok === 0 && prediksi >= 5) return 'Kritis';
  if (stok === 0 || prediksi > stok) return 'Tinggi';
  return 'Sedang';
}

export function susunRekomendasi(produk) {
  const permintaan = perkiraanPermintaan();
  return produk
    .filter((p) => getStatusStok(p.stok_pcs) !== STATUS_STOK.TERSEDIA)
    .map((p) => {
      const prediksi = permintaan.get(p.id) ?? 0;
      // Cukup untuk memenuhi prediksi, sekaligus membuat stok keluar dari status Menipis.
      const saran = Math.max(prediksi, getBatasMenipis() + 1) - p.stok_pcs;
      return { ...p, prediksi, saran, status: getStatusStok(p.stok_pcs), prioritas: tentukanPrioritas(p.stok_pcs, prediksi) };
    })
    .sort(
      (a, b) =>
        URUTAN_PRIORITAS[a.prioritas] - URUTAN_PRIORITAS[b.prioritas] || b.prediksi - a.prediksi || a.stok_pcs - b.stok_pcs,
    );
}