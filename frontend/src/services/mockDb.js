import { mockProducts } from '../data/mockProducts.js';

// Penyimpanan produk simulasi di localStorage supaya data bertahan setelah halaman dimuat ulang.
// Dipakai hanya saat VITE_USE_MOCK bukan "false". Hapus berkas ini setelah backend terhubung.
// Versi v2: data lama (v1) masih memuat kategori yang sudah dihapus sehingga tidak dipakai lagi.
const KUNCI = 'royalstore_produk_v2';
const KUNCI_LAMA = 'royalstore_produk_v1';

function salinSeed() {
  return mockProducts.map((p) => ({ ...p }));
}

export function bacaProduk() {
  try {
    localStorage.removeItem(KUNCI_LAMA);
    const mentah = localStorage.getItem(KUNCI);
    if (mentah) return JSON.parse(mentah);
  } catch {
    /* jatuh ke data awal */
  }
  return salinSeed();
}

export function simpanProduk(daftar) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(daftar));
  } catch {
    /* kuota penuh atau penyimpanan dinonaktifkan: data tetap hidup di memori */
  }
}

export function resetProduk() {
  try {
    localStorage.removeItem(KUNCI);
  } catch {
    /* abaikan */
  }
  return salinSeed();
}