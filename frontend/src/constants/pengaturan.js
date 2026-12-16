export const HARI_PENGINGAT = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

// Pilihan jam pengingat: 05:00 sampai 22:00, per jam.
export const JAM_PENGINGAT = Array.from({ length: 18 }, (_, i) => `${String(i + 5).padStart(2, '0')}:00`);

export const BATAS_KANAL_MAKS = 8;
export const BATAS_AMBANG_MAKS = 999;

export const PENGATURAN_AWAL = {
  profil: { namaLengkap: 'Egi', namaPengguna: 'egi_royalthrift', email: 'egi@royalstore.id', fotoUrl: null },
  toko: {
    namaToko: 'Royal Thrift Store',
    kanalAktif: ['Toko Offline', 'WhatsApp', 'Instagram'],
  },
  pengaturan: {
    bahasa: 'id',
    tema: 'terang',
    batasMenipis: 3,
    notifikasiAplikasi: true,
    pengingatRestock: false,
    hariPengingat: 'Senin',
    jamPengingat: '09:00',
  },
};