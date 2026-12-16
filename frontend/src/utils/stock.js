import { isEnglish } from '../i18n/store.js';

// Aturan status stok: Habis = 0, Menipis = 1 sampai batas, Tersedia = di atas batas.
// Batas "Menipis" diatur di halaman Pengaturan (nilai awal 3 pcs).
export const BATAS_MENIPIS_AWAL = 3;

export const STATUS_STOK = {
  HABIS: 'habis',
  MENIPIS: 'menipis',
  TERSEDIA: 'tersedia',
};

// Disimpan di modul agar dibaca langsung oleh seluruh komponen status stok.
// Nilainya diperbarui oleh PengaturanProvider saat aplikasi dimuat dan saat pengaturan disimpan.
let batasMenipis = BATAS_MENIPIS_AWAL;

export const getBatasMenipis = () => batasMenipis;

export function setBatasMenipis(nilai) {
  if (Number.isInteger(nilai) && nilai >= 0) batasMenipis = nilai;
}

export function getStatusStok(stok) {
  if (stok <= 0) return STATUS_STOK.HABIS;
  if (stok <= batasMenipis) return STATUS_STOK.MENIPIS;
  return STATUS_STOK.TERSEDIA;
}

export function teksStokPublik(stok) {
  const en = isEnglish();
  const status = getStatusStok(stok);
  if (status === STATUS_STOK.MENIPIS) {
    return en
      ? `Low Stock • ${stok} ${stok === 1 ? 'pc' : 'pcs'} left`
      : `Menipis • Sisa ${stok} ${stok === 1 ? 'pc' : 'pcs'}`;
  }
  if (status === STATUS_STOK.TERSEDIA) {
    return en ? `In Stock • ${stok} pcs` : `Tersedia • ${stok} pcs`;
  }
  return en ? 'Out of Stock' : 'Habis';
}

/** Teks rentang tiap status untuk batas tertentu, mis. { menipis: '1 sampai 3 pcs', tersedia: 'lebih dari 3 pcs' }. */
export function teksRentangStatus(batas = batasMenipis) {
  const en = isEnglish();
  return {
    habis: '0 pcs',
    menipis:
      batas === 0
        ? en ? 'disabled' : 'tidak digunakan'
        : batas === 1
          ? '1 pc'
          : en ? `1 to ${batas} pcs` : `1 sampai ${batas} pcs`,
    tersedia: en ? `more than ${batas} pcs` : `lebih dari ${batas} pcs`,
  };
}