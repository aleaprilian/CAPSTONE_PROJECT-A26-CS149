// Penyimpanan bahasa aktif (disinkronkan oleh PengaturanProvider) & pemeta label domain ID <-> EN.
// Nilai kanonis di backend/database (mis. 'Kemeja', 'Senin', 'Toko Offline') TIDAK diubah — hanya label tampilan.

let bahasaAktif = 'id';

export function getBahasa() {
  return bahasaAktif;
}

export function isEnglish(bahasa = bahasaAktif) {
  return bahasa === 'en';
}

export function getLocale(bahasa = bahasaAktif) {
  return bahasa === 'en' ? 'en-US' : 'id-ID';
}

export function setBahasa(nilai) {
  const bersih = nilai === 'en' ? 'en' : 'id';
  bahasaAktif = bersih;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = bersih;
  }
}

/** Pilih teks berdasarkan bahasa aktif (atau bahasa eksplisit). */
export function teks(idText, enText, bahasa = bahasaAktif) {
  return bahasa === 'en' ? enText : idText;
}

const PETA_KATEGORI_EN = {
  blouse: 'Blouse',
  cardigan: 'Cardigan',
  kemeja: 'Shirt',
  dress: 'Dress',
  rok: 'Skirt',
  celana: 'Pants',
  'semua kategori': 'All Categories',
};

const PETA_STATUS_EN = {
  tersedia: 'In Stock',
  menipis: 'Low Stock',
  habis: 'Out of Stock',
  aman: 'Safe',
};

const PETA_HARI_EN = {
  senin: 'Monday',
  selasa: 'Tuesday',
  rabu: 'Wednesday',
  kamis: 'Thursday',
  jumat: 'Friday',
  sabtu: 'Saturday',
  minggu: 'Sunday',
};

const PETA_KANAL_EN = {
  'toko offline': 'Offline Store',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  telegram: 'Telegram',
  'semua kanal': 'All Channels',
};

const PETA_PRIORITAS_EN = {
  kritis: 'Critical',
  tinggi: 'High',
  sedang: 'Medium',
  rendah: 'Low',
};

const PETA_JENIS_MUTASI_EN = {
  penjualan: 'Sale',
  restock: 'Restock',
  koreksi: 'Adjustment',
  'produk baru': 'New Product',
  masuk: 'Stock In',
  keluar: 'Stock Out',
};

const PETA_WARNA_EN = {
  hitam: 'Black',
  putih: 'White',
  krem: 'Cream',
  'abu-abu': 'Gray',
  abu: 'Gray',
  'biru denim': 'Denim Blue',
  'biru denim muda': 'Light Denim Blue',
  'biru tua': 'Navy Blue',
  'biru muda': 'Light Blue',
  biru: 'Blue',
  merah: 'Red',
  maroon: 'Maroon',
  pink: 'Pink',
  oranye: 'Orange',
  kuning: 'Yellow',
  ungu: 'Purple',
  hijau: 'Green',
  'hijau army': 'Army Green',
  'cokelat muda': 'Light Brown',
  'coklat muda': 'Light Brown',
  cokelat: 'Brown',
  coklat: 'Brown',
};

export function labelKategori(nama, bahasa = bahasaAktif) {
  if (!nama || bahasa !== 'en') return nama;
  return PETA_KATEGORI_EN[String(nama).trim().toLowerCase()] ?? nama;
}

export function labelUkuran(ukuran, bahasa = bahasaAktif) {
  if (!ukuran || bahasa !== 'en') return ukuran;
  const rendah = String(ukuran).trim().toLowerCase();
  if (rendah === 'semua ukuran') return 'All Sizes';
  if (rendah === 'all size') return 'All Size';
  return ukuran;
}

export function labelStatus(status, bahasa = bahasaAktif) {
  if (!status || bahasa !== 'en') return status;
  return PETA_STATUS_EN[String(status).trim().toLowerCase()] ?? status;
}

export function labelHari(hari, bahasa = bahasaAktif) {
  if (!hari || bahasa !== 'en') return hari;
  return PETA_HARI_EN[String(hari).trim().toLowerCase()] ?? hari;
}

export function labelKanal(kanal, bahasa = bahasaAktif) {
  if (!kanal || bahasa !== 'en') return kanal;
  return PETA_KANAL_EN[String(kanal).trim().toLowerCase()] ?? kanal;
}

export function labelPrioritas(prioritas, bahasa = bahasaAktif) {
  if (!prioritas || bahasa !== 'en') return prioritas;
  return PETA_PRIORITAS_EN[String(prioritas).trim().toLowerCase()] ?? prioritas;
}

export function labelJenisMutasi(jenis, bahasa = bahasaAktif) {
  if (!jenis || bahasa !== 'en') return jenis;
  return PETA_JENIS_MUTASI_EN[String(jenis).trim().toLowerCase()] ?? jenis;
}

export function labelWarna(warna, bahasa = bahasaAktif) {
  if (!warna || bahasa !== 'en') return warna;
  return PETA_WARNA_EN[String(warna).trim().toLowerCase()] ?? warna;
}
