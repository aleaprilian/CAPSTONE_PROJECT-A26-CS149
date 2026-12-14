// DATA CONTOH (dummy) penjualan 60 hari terakhir untuk halaman Analitik. Satuan pcs, tanpa data harga.
// 1-10 Desember 2026 sama dengan angka di Beranda (38 pcs; 7-10 Desember mengikuti grafik Beranda).
import { TREN_MINGGUAN } from './mockBeranda.js';

export const HARI_INI = new Date(2026, 11, 10);

const [sen, sel, rab, kam] = TREN_MINGGUAN.map((d) => d.aktual);
// Indeks 0 = hari ini (10 Des), 1 = kemarin, dan seterusnya.
const TERBARU = [kam, rab, sel, sen, 2, 2, 3, 2, 3, 2];
const POLA_LAMA = [3, 2, 4, 2, 5, 3, 2];
const TOTAL_HARIAN = Array.from({ length: 60 }, (_, i) => TERBARU[i] ?? POLA_LAMA[i % 7]);

// Prediksi 11-17 Desember (tiga hari pertama sama dengan grafik Beranda).
export const PREDIKSI_7_HARI = [...TREN_MINGGUAN.slice(4).map((d) => d.prediksi), 5, 6, 5, 7];
export const METRIK_MODEL = { mae: 1.122, rmse: 1.629 }; // selaras hasil benchmark 6 kategori data-science/README.md

// [produkId, bobot kelarisan]
const BOBOT_PRODUK = [
  [1, 12], [7, 10], [3, 8], [5, 6], [8, 4], [18, 6], [2, 4], [9, 4], [4, 3], [23, 4], [11, 3], [12, 3], [13, 2], [24, 2], [15, 2],
];
const BOBOT_KANAL = [['Offline', 45], ['WhatsApp', 34], ['Instagram', 21]];

// Pembagian berbobot yang hasilnya selalu sama setiap kali halaman dibuka.
function pembagi(bobot) {
  const saldo = bobot.map(() => 0);
  const total = bobot.reduce((n, [, b]) => n + b, 0);
  return () => {
    bobot.forEach(([, b], i) => (saldo[i] += b));
    const i = saldo.indexOf(Math.max(...saldo));
    saldo[i] -= total;
    return bobot[i][0];
  };
}

const pilihProduk = pembagi(BOBOT_PRODUK);
const pilihKanal = pembagi(BOBOT_KANAL);

// Satu baris = 1 pcs terjual. `lalu` = berapa hari sebelum HARI_INI.
export const PENJUALAN_CONTOH = TOTAL_HARIAN.flatMap((jumlah, lalu) =>
  Array.from({ length: jumlah }, () => ({ lalu, produkId: pilihProduk(), kanal: pilihKanal(), jumlah: 1 })),
);