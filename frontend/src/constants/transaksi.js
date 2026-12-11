// Kanal penjualan di halaman Transaksi. `nilai` disimpan di riwayat (dipakai juga oleh halaman Analitik),
// `label` adalah teks yang tampil. Tidak ada jenis mutasi Masuk/Keluar di halaman Transaksi.
export const KANAL_PENJUALAN = [
  { nilai: 'Offline', label: 'Toko Offline', kelas: 'bg-blue-50 text-blue-700' },
  { nilai: 'WhatsApp', label: 'WhatsApp', kelas: 'bg-emerald-50 text-emerald-700' },
  { nilai: 'Instagram', label: 'Instagram', kelas: 'bg-purple-50 text-purple-700' },
];

export const infoKanal = (nilai) =>
  KANAL_PENJUALAN.find((k) => k.nilai === nilai) ?? { nilai, label: nilai, kelas: 'bg-slate-100 text-slate-700' };