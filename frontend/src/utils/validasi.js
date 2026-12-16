import { BATAS_STOK_MAKS, KATEGORI_MASTER, UKURAN_OPSI } from '../constants/produk.js';
import { teks } from '../i18n/store.js';

/**
 * Validasi jumlah stok. Hanya bilangan bulat non-negatif yang diterima.
 * Mengembalikan pesan galat (string) atau '' jika valid.
 */
export function validasiStok(nilai) {
  const t = String(nilai ?? '').trim();
  if (t === '') return teks('Jumlah stok wajib diisi.', 'Stock quantity is required.');
  if (/^-\s*\d/.test(t)) return teks('Jumlah stok tidak boleh negatif. Isi dengan 0 atau lebih.', 'Stock quantity cannot be negative. Enter 0 or higher.');
  if (/^\d*[.,]\d*$/.test(t) && /\d/.test(t)) {
    return teks('Jumlah stok harus bilangan bulat tanpa desimal, mis. 5.', 'Stock quantity must be a whole number without decimals, e.g. 5.');
  }
  if (!/^\d+$/.test(t)) return teks('Jumlah stok hanya boleh berisi angka, tanpa huruf atau simbol.', 'Stock quantity must contain digits only.');
  if (Number(t) > BATAS_STOK_MAKS) return teks(`Jumlah stok maksimal ${BATAS_STOK_MAKS} pcs.`, `Maximum stock quantity is ${BATAS_STOK_MAKS} pcs.`);
  return '';
}

/**
 * Validasi seluruh form produk.
 * Mengembalikan objek { namaField: 'pesan' }; objek kosong berarti valid.
 */
export function validasiProduk(nilai) {
  const galat = {};

  const nama = (nilai.nama_produk ?? '').trim();
  if (!nama) galat.nama_produk = teks('Nama produk wajib diisi.', 'Product name is required.');
  else if (nama.length < 3) galat.nama_produk = teks('Nama produk minimal 3 karakter.', 'Product name must be at least 3 characters.');
  else if (nama.length > 80) galat.nama_produk = teks('Nama produk maksimal 80 karakter.', 'Product name must be at most 80 characters.');

  if (!nilai.category_id) galat.category_id = teks('Kategori belum dipilih. Pilih salah satu kategori.', 'Please select a category.');
  else if (!KATEGORI_MASTER.some((k) => String(k.id) === String(nilai.category_id))) {
    galat.category_id = teks('Kategori tidak dikenal. Pilih dari daftar kategori.', 'Unknown category. Please choose from the list.');
  }

  const warna = (nilai.warna ?? '').trim();
  if (!warna) galat.warna = teks('Warna wajib diisi, mis. Putih atau Biru Tua.', 'Color is required, e.g. White or Navy Blue.');
  else if (warna.length > 40) galat.warna = teks('Warna maksimal 40 karakter.', 'Color must be at most 40 characters.');

  if (!nilai.ukuran) galat.ukuran = teks('Ukuran belum dipilih. Pilih S, M, L, XL, atau Semua Ukuran.', 'Please select a size (S, M, L, XL, or All Sizes).');
  else if (!UKURAN_OPSI.includes(nilai.ukuran)) galat.ukuran = teks('Ukuran tidak valid.', 'Invalid size.');

  const galatStok = validasiStok(nilai.stok_pcs);
  if (galatStok) galat.stok_pcs = galatStok;

  return galat;
}

// Kriteria kata sandi baru (dipakai indikator checklist dan validasi form Atur Ulang Kata Sandi).
export const KRITERIA_KATA_SANDI = [
  { id: 'panjang', label: 'Minimal 8 karakter', labelEn: 'At least 8 characters', cek: (a) => a.length >= 8 },
  { id: 'kombinasi', label: 'Kombinasi huruf dan angka', labelEn: 'Combination of letters and numbers', cek: (a) => /[A-Za-z]/.test(a) && /\d/.test(a) },
  { id: 'cocok', label: 'Kata sandi cocok', labelEn: 'Passwords match', cek: (a, b) => a.length > 0 && a === b },
];

/**
 * Validasi kata sandi baru + konfirmasi.
 * Mengembalikan { kataSandiBaru, konfirmasiKataSandi } berisi pesan galat ('' jika valid).
 */
export function validasiKataSandiBaru(kataSandiBaru, konfirmasiKataSandi) {
  const galat = { kataSandiBaru: '', konfirmasiKataSandi: '' };
  if (!kataSandiBaru) galat.kataSandiBaru = teks('Kata sandi baru wajib diisi.', 'New password is required.');
  else if (kataSandiBaru.length < 8) galat.kataSandiBaru = teks('Kata sandi minimal 8 karakter.', 'Password must be at least 8 characters.');
  else if (!/[A-Za-z]/.test(kataSandiBaru) || !/\d/.test(kataSandiBaru)) {
    galat.kataSandiBaru = teks('Kata sandi harus berisi kombinasi huruf dan angka.', 'Password must include both letters and numbers.');
  }
  if (!konfirmasiKataSandi) galat.konfirmasiKataSandi = teks('Konfirmasi kata sandi wajib diisi.', 'Password confirmation is required.');
  else if (kataSandiBaru !== konfirmasiKataSandi) galat.konfirmasiKataSandi = teks('Kata sandi tidak cocok. Periksa kembali.', 'Passwords do not match. Please check again.');
  return galat;
}


/** Validasi form profil. Mengembalikan objek { namaField: 'pesan' }; kosong berarti valid. */
export function validasiProfil({ namaLengkap, namaPengguna, email }) {
  const galat = {};
  const nama = (namaLengkap ?? '').trim();
  if (!nama) galat.namaLengkap = teks('Nama lengkap wajib diisi.', 'Full name is required.');
  else if (nama.length < 2) galat.namaLengkap = teks('Nama lengkap minimal 2 karakter.', 'Full name must be at least 2 characters.');
  else if (nama.length > 60) galat.namaLengkap = teks('Nama lengkap maksimal 60 karakter.', 'Full name must be at most 60 characters.');

  const pengguna = (namaPengguna ?? '').trim();
  if (!pengguna) galat.namaPengguna = teks('Nama pengguna wajib diisi.', 'Username is required.');
  else if (pengguna.length < 3) galat.namaPengguna = teks('Nama pengguna minimal 3 karakter.', 'Username must be at least 3 characters.');
  else if (pengguna.length > 30) galat.namaPengguna = teks('Nama pengguna maksimal 30 karakter.', 'Username must be at most 30 characters.');
  else if (!/^[a-z0-9_.]+$/.test(pengguna)) {
    galat.namaPengguna = teks('Nama pengguna hanya boleh huruf kecil, angka, titik, dan garis bawah.', 'Username may only contain lowercase letters, numbers, dots, and underscores.');
  }

  if (email !== undefined) {
    const bersihEmail = String(email ?? '').trim().toLowerCase();
    if (!bersihEmail) galat.email = teks('Alamat email wajib diisi.', 'Email address is required.');
    else if (bersihEmail.length > 160) galat.email = teks('Alamat email maksimal 160 karakter.', 'Email address must be at most 160 characters.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bersihEmail)) {
      galat.email = teks('Format email belum benar, mis. egi@royalstore.id.', 'Invalid email format, e.g. egi@royalstore.id.');
    }
  }
  return galat;
}

/** Validasi nama kanal baru terhadap daftar kanal aktif. Mengembalikan pesan galat atau ''. */
export function validasiNamaKanal(nama, daftar, maks = 8) {
  const bersih = (nama ?? '').trim().replace(/\s+/g, ' ');
  if (!bersih) return teks('Nama kanal wajib diisi.', 'Channel name is required.');
  if (bersih.length > 30) return teks('Nama kanal maksimal 30 karakter.', 'Channel name must be at most 30 characters.');
  if (/^(semua|stok\s*baru|penyesuaian)$/i.test(bersih)) {
    return teks(`Nama "${bersih}" tidak dapat dipakai sebagai kanal penjualan.`, `"${bersih}" cannot be used as a sales channel name.`);
  }
  const kandidat = /^(toko\s*)?offline$/i.test(bersih) ? 'Toko Offline' : bersih;
  if (daftar.some((k) => k.toLowerCase() === kandidat.toLowerCase())) {
    return teks(`Kanal "${kandidat}" sudah ada.`, `Channel "${kandidat}" already exists.`);
  }
  if (daftar.length >= maks) return teks(`Kanal aktif maksimal ${maks}. Hapus salah satu sebelum menambah.`, `Maximum of ${maks} active channels. Remove one before adding.`);
  return '';
}

/** Validasi ambang batas stok menipis: bilangan bulat 0 sampai 999. */
export function validasiAmbang(nilai) {
  const t = String(nilai ?? '').trim();
  if (t === '') return teks('Batas stok menipis wajib diisi.', 'Low-stock threshold is required.');
  if (/^-\s*\d/.test(t)) return teks('Batas stok menipis tidak boleh negatif. Isi dengan 0 atau lebih.', 'Low-stock threshold cannot be negative. Enter 0 or higher.');
  if (/^\d*[.,]\d*$/.test(t) && /\d/.test(t)) return teks('Batas stok menipis harus bilangan bulat tanpa desimal.', 'Low-stock threshold must be a whole number.');
  if (!/^\d+$/.test(t)) return teks('Batas stok menipis hanya boleh berisi angka.', 'Low-stock threshold must contain digits only.');
  if (Number(t) > 999) return teks('Batas stok menipis maksimal 999 pcs.', 'Maximum low-stock threshold is 999 pcs.');
  return '';
}