// DATA CONTOH (dummy) halaman Rekomendasi Restock, sesuai desain, per kategori dan ukuran.
// Jaket pada desain diganti Celana karena bukan kategori aktif. Tanpa data harga.
export const DATA_RESTOCK = [
  { id: 'dress-m', kategori: 'Dress', ukuran: 'M', stok: 0, prediksi: 8, saran: 8, prioritas: 'Kritis' },
  { id: 'cardigan-semua', kategori: 'Cardigan', ukuran: 'Semua Ukuran', stok: 0, prediksi: 10, saran: 10, prioritas: 'Kritis' },
  { id: 'blouse-m', kategori: 'Blouse', ukuran: 'M', stok: 2, prediksi: 10, saran: 8, prioritas: 'Tinggi' },
  { id: 'blouse-l', kategori: 'Blouse', ukuran: 'L', stok: 1, prediksi: 5, saran: 4, prioritas: 'Tinggi' },
  { id: 'kemeja-l', kategori: 'Kemeja', ukuran: 'L', stok: 1, prediksi: 4, saran: 3, prioritas: 'Tinggi' },
  { id: 'kemeja-xl', kategori: 'Kemeja', ukuran: 'XL', stok: 0, prediksi: 2, saran: 2, prioritas: 'Tinggi' },
  { id: 'celana-l', kategori: 'Celana', ukuran: 'L', stok: 2, prediksi: 5, saran: 3, prioritas: 'Sedang' },
];

export const NARASI_RESTOCK = [
  {
    judul: 'Prioritas Pengisian Bal Baru',
    teks: 'Stok Blouse Peplum Kerah (M) tersisa 2 pcs dan Dress Floral Midi (M) habis (0 pcs). Segera tambah 12 pcs Blouse (ukuran M dan L) dan 8 pcs Dress sebelum akhir pekan.',
  },
  {
    judul: 'Antisipasi Kenaikan Permintaan',
    teks: 'Model forecasting memprediksi permintaan Cardigan Rajut (Semua Ukuran) naik 22% dari kanal WhatsApp. Siapkan minimal 10 pcs untuk mencegah stok kosong.',
  },
  {
    judul: 'Optimalisasi Stok Bergerak Lambat',
    teks: 'Rok Plisket (ukuran S) bergerak lebih lambat dibanding kategori lain. Disarankan tidak restock minggu ini dan memprioritaskan promosi di Instagram Story.',
  },
];

export const NARASI_RESTOCK_EN = [
  {
    judul: 'Priority Bale Replenishment',
    teks: 'Peplum Collar Blouse (M) has 2 pcs left and Floral Midi Dress (M) is out of stock (0 pcs). Add 12 pcs of Blouse (sizes M & L) and 8 pcs of Dress before the weekend.',
  },
  {
    judul: 'Prepare for Demand Surge',
    teks: 'The forecasting model predicts Knit Cardigan (All Sizes) demand rising 22% via WhatsApp. Prepare at least 10 pcs to prevent stockouts.',
  },
  {
    judul: 'Optimize Slow-Moving Stock',
    teks: 'Pleated Skirt (size S) is moving slower than other categories. Hold off on restocking this week and highlight it on Instagram Stories instead.',
  },
];