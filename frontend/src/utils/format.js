import { getLocale, isEnglish } from '../i18n/store.js';

/** Kode produk tampilan, mis. RTS-BLS-014 (hanya untuk tampilan; bukan kolom basis data). */
export function kodeProduk(produk) {
  const awalan = (produk.nama_kategori || 'PRD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
  return `RTS-${awalan}-${String(produk.id).padStart(3, '0')}`;
}

/** Waktu relatif untuk notifikasi: "Baru saja" / "Just now", "10 menit lalu" / "10 mins ago", dll. */
export function waktuRelatif(waktu, sekarang = Date.now()) {
  const en = isEnglish();
  const selisihMenit = Math.floor((sekarang - waktu) / 60000);
  if (selisihMenit < 1) return en ? 'Just now' : 'Baru saja';
  if (selisihMenit < 60) {
    return en
      ? `${selisihMenit} ${selisihMenit === 1 ? 'min' : 'mins'} ago`
      : `${selisihMenit} menit lalu`;
  }

  const tanggal = new Date(waktu);
  const hariIni = new Date(sekarang);
  const awalHari = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const selisihHari = Math.round((awalHari(hariIni) - awalHari(tanggal)) / 86400000);
  const jam = tanggal.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');

  if (selisihHari === 0) {
    const j = Math.floor(selisihMenit / 60);
    return en ? `${j} ${j === 1 ? 'hour' : 'hours'} ago` : `${j} jam lalu`;
  }
  if (selisihHari === 1) return en ? `Yesterday, ${jam}` : `Kemarin, ${jam}`;
  return tanggal.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.');
}