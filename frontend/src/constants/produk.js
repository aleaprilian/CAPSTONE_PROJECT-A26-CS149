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
  mapsEmbedUrlId:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1994.84!2d101.3757562!3d0.4814656!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31d5a969a5bd425f%3A0x7633ab431a68cf2c!2sRoyal%20Thrift%20syore!5e0!3m2!1sid!2sid!4v1700000000000!5m2!1sid!2sid',
  mapsEmbedUrlEn:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1994.84!2d101.3757562!3d0.4814656!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31d5a969a5bd425f%3A0x7633ab431a68cf2c!2sRoyal%20Thrift%20syore!5e0!3m2!1sen!2sid!4v1700000000000!5m2!1sen!2sid',
  jamOperasional: 'Setiap Hari, 10.00 – 21.00 WIB',
  alamat: 'Pekanbaru, Riau',
};