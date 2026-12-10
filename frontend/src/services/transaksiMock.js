import { mockTransaksi } from '../data/mockTransaksi.js';

// Penyimpanan riwayat simulasi di localStorage. Hanya transaksi baru yang disimpan.
// Saat backend siap, ganti dengan GET /transactions dan POST /transactions
// (pengurangan stok sebaiknya dilakukan backend dalam satu proses dengan pencatatan).
const KUNCI = 'royalstore_transaksi_v1';

function bacaBaru() {
  try {
    const data = JSON.parse(localStorage.getItem(KUNCI));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function bacaRiwayat() {
  return [...bacaBaru(), ...mockTransaksi].sort((a, b) => b.waktu - a.waktu);
}

export function tambahRiwayat(entri) {
  const baru = { ...entri, id: Date.now(), waktu: Date.now() };
  try {
    localStorage.setItem(KUNCI, JSON.stringify([baru, ...bacaBaru()]));
  } catch {
    /* penyimpanan tidak tersedia: riwayat baru hanya hidup selama halaman terbuka */
  }
  return baru;
}

export function formatWaktu(waktu) {
  const d = new Date(waktu);
  const dua = (n) => String(n).padStart(2, '0');
  return `${dua(d.getDate())}.${dua(d.getMonth() + 1)}.${d.getFullYear()} - ${dua(d.getHours())}:${dua(d.getMinutes())}`;
}