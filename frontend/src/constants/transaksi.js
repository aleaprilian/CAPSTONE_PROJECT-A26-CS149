// Kanal penjualan bawaan di halaman Transaksi. Kanal tambahan dari halaman Profil
// otomatis tampil mengikuti `useKanalAktif()` dengan warna badge yang konsisten.
export const KANAL_PENJUALAN = [
  { nilai: 'Toko Offline', label: 'Toko Offline', kelas: 'bg-blue-50 text-blue-700' },
  { nilai: 'WhatsApp', label: 'WhatsApp', kelas: 'bg-emerald-50 text-emerald-700' },
  { nilai: 'Instagram', label: 'Instagram', kelas: 'bg-purple-50 text-purple-700' },
];

const WARNA_KANAL_TAMBAHAN = [
  'bg-amber-50 text-amber-700',
  'bg-rose-50 text-rose-700',
  'bg-teal-50 text-teal-700',
  'bg-indigo-50 text-indigo-700',
  'bg-cyan-50 text-cyan-700',
];

export const normalisasiKanal = (nilai) => {
  const bersih = String(nilai ?? '').trim();
  if (/^(toko\s*)?offline$/i.test(bersih)) return 'Toko Offline';
  return bersih || 'Toko Offline';
};

export const infoKanal = (nilai) => {
  const norm = normalisasiKanal(nilai);
  const bawaan = KANAL_PENJUALAN.find((k) => k.nilai.toLowerCase() === norm.toLowerCase());
  if (bawaan) return bawaan;
  const hash = [...norm.toLowerCase()].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const kelas = WARNA_KANAL_TAMBAHAN[hash % WARNA_KANAL_TAMBAHAN.length];
  return { nilai: norm, label: norm, kelas };
};