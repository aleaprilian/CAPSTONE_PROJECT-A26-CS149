/** Kode produk tampilan, mis. RTS-BLS-014 (hanya untuk tampilan; bukan kolom basis data). */
export function kodeProduk(produk) {
  const awalan = (produk.nama_kategori || 'PRD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
  return `RTS-${awalan}-${String(produk.id).padStart(3, '0')}`;
}

/** Waktu relatif untuk notifikasi: "Baru saja", "10 menit lalu", "2 jam lalu", "Kemarin, 16:30", atau tanggal. */
export function waktuRelatif(waktu, sekarang = Date.now()) {
  const selisihMenit = Math.floor((sekarang - waktu) / 60000);
  if (selisihMenit < 1) return 'Baru saja';
  if (selisihMenit < 60) return `${selisihMenit} menit lalu`;

  const tanggal = new Date(waktu);
  const hariIni = new Date(sekarang);
  const awalHari = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const selisihHari = Math.round((awalHari(hariIni) - awalHari(tanggal)) / 86400000);
  const jam = tanggal.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');

  if (selisihHari === 0) return `${Math.floor(selisihMenit / 60)} jam lalu`;
  if (selisihHari === 1) return `Kemarin, ${jam}`;
  return tanggal.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.');
}