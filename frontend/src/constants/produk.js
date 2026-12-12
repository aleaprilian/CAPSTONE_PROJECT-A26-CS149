// Konstanta produk yang dipakai bersama oleh halaman admin dan katalog publik.
// Hanya 6 kategori aktif yang dipakai di katalog dan admin.

export const KATEGORI_MASTER = [
  { id: 1, nama_kategori: 'Blouse' },
  { id: 2, nama_kategori: 'Cardigan' },
  { id: 3, nama_kategori: 'Kemeja' },
  { id: 4, nama_kategori: 'Dress' },
  { id: 5, nama_kategori: 'Rok' },
  { id: 6, nama_kategori: 'Celana' },
];

export const UKURAN_OPSI = ['S', 'M', 'L', 'XL', 'Semua Ukuran'];

// Ukuran standar untuk filter (produk "Semua Ukuran" ikut tampil pada ukuran apa pun).
export const UKURAN_FILTER = ['S', 'M', 'L', 'XL'];

export const BATAS_STOK_MAKS = 9999;

// Kontak resmi toko (sumber: dokumen use case).
export const KONTAK_TOKO = {
  whatsappTampil: '+62 852-7196-8290',
  whatsappUrl: 'https://wa.me/6285271968290',
  instagramNama: '@royalstore522',
  instagramUrl: 'https://instagram.com/royalstore522',
  telegramNama: '@royalthrift_store_bot',
  telegramUrl: 'https://t.me/royalthrift_store_bot',
  mapsUrl: 'https://maps.app.goo.gl/n2mFEcZDXB4oPbD46',
  jamOperasional: 'Setiap Hari, 10.00 – 21.00 WIB',
  alamat: 'Pekanbaru, Riau',
};