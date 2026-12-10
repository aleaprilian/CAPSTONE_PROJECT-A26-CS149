import { BATAS_STOK_MAKS, KATEGORI_MASTER, UKURAN_OPSI } from '../constants/produk.js';

/**
 * Validasi jumlah stok. Hanya bilangan bulat non-negatif yang diterima.
 * Mengembalikan pesan galat (string) atau '' jika valid.
 */
export function validasiStok(nilai) {
  const teks = String(nilai ?? '').trim();
  if (teks === '') return 'Jumlah stok wajib diisi.';
  if (/^-\s*\d/.test(teks)) return 'Jumlah stok tidak boleh negatif. Isi dengan 0 atau lebih.';
  if (/^\d*[.,]\d*$/.test(teks) && /\d/.test(teks)) {
    return 'Jumlah stok harus bilangan bulat tanpa desimal, mis. 5.';
  }
  if (!/^\d+$/.test(teks)) return 'Jumlah stok hanya boleh berisi angka, tanpa huruf atau simbol.';
  if (Number(teks) > BATAS_STOK_MAKS) return `Jumlah stok maksimal ${BATAS_STOK_MAKS} pcs.`;
  return '';
}

/**
 * Validasi seluruh form produk.
 * Mengembalikan objek { namaField: 'pesan' }; objek kosong berarti valid.
 */
export function validasiProduk(nilai) {
  const galat = {};

  const nama = (nilai.nama_produk ?? '').trim();
  if (!nama) galat.nama_produk = 'Nama produk wajib diisi.';
  else if (nama.length < 3) galat.nama_produk = 'Nama produk minimal 3 karakter.';
  else if (nama.length > 80) galat.nama_produk = 'Nama produk maksimal 80 karakter.';

  if (!nilai.category_id) galat.category_id = 'Kategori belum dipilih. Pilih salah satu kategori.';
  else if (!KATEGORI_MASTER.some((k) => String(k.id) === String(nilai.category_id))) {
    galat.category_id = 'Kategori tidak dikenal. Pilih dari daftar kategori.';
  }

  const warna = (nilai.warna ?? '').trim();
  if (!warna) galat.warna = 'Warna wajib diisi, mis. Putih atau Biru Tua.';
  else if (warna.length > 40) galat.warna = 'Warna maksimal 40 karakter.';

  if (!nilai.ukuran) galat.ukuran = 'Ukuran belum dipilih. Pilih S, M, L, XL, atau Semua Ukuran.';
  else if (!UKURAN_OPSI.includes(nilai.ukuran)) galat.ukuran = 'Ukuran tidak valid.';

  const galatStok = validasiStok(nilai.stok_pcs);
  if (galatStok) galat.stok_pcs = galatStok;

  return galat;
}

// Kriteria kata sandi baru (dipakai indikator checklist dan validasi form Atur Ulang Kata Sandi).
export const KRITERIA_KATA_SANDI = [
  { id: 'panjang', label: 'Minimal 8 karakter', cek: (a) => a.length >= 8 },
  { id: 'kombinasi', label: 'Kombinasi huruf dan angka', cek: (a) => /[A-Za-z]/.test(a) && /\d/.test(a) },
  { id: 'cocok', label: 'Kata sandi cocok', cek: (a, b) => a.length > 0 && a === b },
];

/**
 * Validasi kata sandi baru + konfirmasi.
 * Mengembalikan { kataSandiBaru, konfirmasiKataSandi } berisi pesan galat ('' jika valid).
 */
export function validasiKataSandiBaru(kataSandiBaru, konfirmasiKataSandi) {
  const galat = { kataSandiBaru: '', konfirmasiKataSandi: '' };
  if (!kataSandiBaru) galat.kataSandiBaru = 'Kata sandi baru wajib diisi.';
  else if (kataSandiBaru.length < 8) galat.kataSandiBaru = 'Kata sandi minimal 8 karakter.';
  else if (!/[A-Za-z]/.test(kataSandiBaru) || !/\d/.test(kataSandiBaru)) {
    galat.kataSandiBaru = 'Kata sandi harus berisi kombinasi huruf dan angka.';
  }
  if (!konfirmasiKataSandi) galat.konfirmasiKataSandi = 'Konfirmasi kata sandi wajib diisi.';
  else if (kataSandiBaru !== konfirmasiKataSandi) galat.konfirmasiKataSandi = 'Kata sandi tidak cocok. Periksa kembali.';
  return galat;
}


/** Validasi form profil. Mengembalikan objek { namaField: 'pesan' }; kosong berarti valid. */
export function validasiProfil({ namaLengkap, namaPengguna }) {
  const galat = {};
  const nama = (namaLengkap ?? '').trim();
  if (!nama) galat.namaLengkap = 'Nama lengkap wajib diisi.';
  else if (nama.length < 2) galat.namaLengkap = 'Nama lengkap minimal 2 karakter.';
  else if (nama.length > 60) galat.namaLengkap = 'Nama lengkap maksimal 60 karakter.';

  const pengguna = (namaPengguna ?? '').trim();
  if (!pengguna) galat.namaPengguna = 'Nama pengguna wajib diisi.';
  else if (pengguna.length < 3) galat.namaPengguna = 'Nama pengguna minimal 3 karakter.';
  else if (pengguna.length > 30) galat.namaPengguna = 'Nama pengguna maksimal 30 karakter.';
  else if (!/^[a-z0-9_.]+$/.test(pengguna)) {
    galat.namaPengguna = 'Nama pengguna hanya boleh huruf kecil, angka, titik, dan garis bawah.';
  }
  return galat;
}

/** Validasi nama kanal baru terhadap daftar kanal aktif. Mengembalikan pesan galat atau ''. */
export function validasiNamaKanal(nama, daftar, maks = 8) {
  const bersih = (nama ?? '').trim();
  if (!bersih) return 'Nama kanal wajib diisi.';
  if (bersih.length > 30) return 'Nama kanal maksimal 30 karakter.';
  if (daftar.some((k) => k.toLowerCase() === bersih.toLowerCase())) return `Kanal "${bersih}" sudah ada.`;
  if (daftar.length >= maks) return `Kanal aktif maksimal ${maks}. Hapus salah satu sebelum menambah.`;
  return '';
}

/** Validasi ambang batas stok menipis: bilangan bulat 0 sampai 999. */
export function validasiAmbang(nilai) {
  const teks = String(nilai ?? '').trim();
  if (teks === '') return 'Batas stok menipis wajib diisi.';
  if (/^-\s*\d/.test(teks)) return 'Batas stok menipis tidak boleh negatif. Isi dengan 0 atau lebih.';
  if (/^\d*[.,]\d*$/.test(teks) && /\d/.test(teks)) return 'Batas stok menipis harus bilangan bulat tanpa desimal.';
  if (!/^\d+$/.test(teks)) return 'Batas stok menipis hanya boleh berisi angka.';
  if (Number(teks) > 999) return 'Batas stok menipis maksimal 999 pcs.';
  return '';
}