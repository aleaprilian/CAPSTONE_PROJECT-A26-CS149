// DATA CONTOH (dummy) riwayat transaksi/mutasi. Hanya data operasional (pcs), tanpa data harga.
// 5 mutasi terbaru diambil dari data Beranda supaya kedua halaman konsisten.
// Entri dengan `transaksiId` yang sama adalah satu transaksi penjualan berisi beberapa produk.
import { MUTASI_TERBARU } from './mockBeranda.js';

const MUTASI_LAMA = [
  { id: 6, produkId: 2, ukuran: 'L', jenis: 'Masuk', jumlah: 4, kanal: 'Stok baru', waktu: '07.12.2026 - 15:40' },
  { id: 7, produkId: 12, ukuran: 'L', jenis: 'Keluar', jumlah: 1, kanal: 'WhatsApp', waktu: '07.12.2026 - 13:15' },
  { id: 8, produkId: 23, ukuran: 'M', jenis: 'Keluar', jumlah: 2, kanal: 'Offline', waktu: '06.12.2026 - 17:02' },
  { id: 9, produkId: 15, ukuran: 'XL', jenis: 'Masuk', jumlah: 5, kanal: 'Stok baru', waktu: '05.12.2026 - 11:00' },
  { id: 10, produkId: 4, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Instagram', waktu: '04.12.2026 - 19:25' },
  { id: 11, produkId: 13, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Offline', waktu: '03.12.2026 - 14:10' },
  { id: 12, produkId: 22, ukuran: 'L', jenis: 'Masuk', jumlah: 3, kanal: 'Stok baru', waktu: '02.12.2026 - 10:30' },
];

// Contoh penjualan multi-produk (satu transaksi, beberapa produk).
const PENJUALAN_MULTI = [
  { id: 13, transaksiId: 'c-13', produkId: 4, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Instagram', waktu: '09.12.2026 - 19:10' },
  { id: 14, transaksiId: 'c-13', produkId: 2, ukuran: 'L', jenis: 'Keluar', jumlah: 2, kanal: 'Instagram', waktu: '09.12.2026 - 19:10' },
  { id: 15, transaksiId: 'c-13', produkId: 18, ukuran: 'Semua Ukuran', jenis: 'Keluar', jumlah: 1, kanal: 'Instagram', waktu: '09.12.2026 - 19:10' },
  { id: 16, transaksiId: 'c-16', produkId: 23, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Offline', waktu: '07.12.2026 - 11:30' },
  { id: 17, transaksiId: 'c-16', produkId: 8, ukuran: 'S', jenis: 'Keluar', jumlah: 2, kanal: 'Offline', waktu: '07.12.2026 - 11:30' },
];

// "10.12.2026 - 10:20" menjadi angka waktu (milidetik).
function keAngkaWaktu(teks) {
  const [hari, bulan, tahun, jam, menit] = teks.split(/\D+/).map(Number);
  return new Date(tahun, bulan - 1, hari, jam, menit).getTime();
}

export const mockTransaksi = [...MUTASI_TERBARU, ...MUTASI_LAMA, ...PENJUALAN_MULTI].map((m) => ({ ...m, waktu: keAngkaWaktu(m.waktu) }));