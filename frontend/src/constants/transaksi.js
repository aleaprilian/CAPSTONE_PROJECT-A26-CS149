// Kanal penjualan di halaman Transaksi. `nilai` diselaraskan dengan enum Backend/Supabase
// (`Toko Offline`, `WhatsApp`, `Instagram`), dan `label` adalah teks yang tampil.
export const KANAL_PENJUALAN = [
  { nilai: 'Toko Offline', label: 'Toko Offline', kelas: 'bg-blue-50 text-blue-700' },
  { nilai: 'WhatsApp', label: 'WhatsApp', kelas: 'bg-emerald-50 text-emerald-700' },
  { nilai: 'Instagram', label: 'Instagram', kelas: 'bg-purple-50 text-purple-700' },
];

export const normalisasiKanal = (nilai) => {
  const bersih = String(nilai ?? '').trim();
  if (/^(toko\s*)?offline$/i.test(bersih)) return 'Toko Offline';
  return bersih || 'Toko Offline';
};

export const infoKanal = (nilai) => {
  const norm = normalisasiKanal(nilai);
  return KANAL_PENJUALAN.find((k) => k.nilai === norm) ?? { nilai: norm, label: norm, kelas: 'bg-slate-100 text-slate-700' };
};