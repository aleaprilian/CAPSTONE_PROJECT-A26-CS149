// DATA CONTOH (dummy) untuk halaman Beranda.
// Hanya data operasional (unit/pcs). Tidak ada harga, omzet, laba/rugi, maupun margin.
// Saat backend siap, ganti dengan data dari endpoint transaksi dan prediksi permintaan.

export const UNIT_TERJUAL_BULAN_INI = 38; // periode 1-10 Desember 2026

// Penjualan per hari (pcs), minggu 7-13 Desember 2026. Senin-Kamis aktual, Jumat-Minggu prediksi.
export const TREN_MINGGUAN = [
  { hari: 'Senin', aktual: 4, prediksi: null },
  { hari: 'Selasa', aktual: 7, prediksi: null },
  { hari: 'Rabu', aktual: 5, prediksi: null },
  { hari: 'Kamis', aktual: 8, prediksi: null },
  { hari: 'Jumat', aktual: null, prediksi: 6 },
  { hari: 'Sabtu', aktual: null, prediksi: 9 },
  { hari: 'Minggu', aktual: null, prediksi: 12 },
];

// produkId merujuk ke data produk, sehingga nama, kategori, dan foto selalu mengikuti halaman Produk.
export const MUTASI_TERBARU = [
  { id: 1, produkId: 1, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Offline', waktu: '10.12.2026 - 10:20' },
  { id: 2, produkId: 3, ukuran: 'L', jenis: 'Keluar', jumlah: 1, kanal: 'WhatsApp', waktu: '10.12.2026 - 09:05' },
  { id: 3, produkId: 5, ukuran: 'M', jenis: 'Keluar', jumlah: 1, kanal: 'Instagram', waktu: '09.12.2026 - 15:48' },
  { id: 4, produkId: 8, ukuran: 'S', jenis: 'Masuk', jumlah: 6, kanal: 'Stok baru', waktu: '08.12.2026 - 16:30' },
  { id: 5, produkId: 7, ukuran: 'Semua Ukuran', jenis: 'Keluar', jumlah: 2, kanal: 'Offline', waktu: '08.12.2026 - 10:12' },
];