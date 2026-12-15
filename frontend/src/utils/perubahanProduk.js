import { KATEGORI_MASTER } from '../constants/produk.js';
import { labelKategori, labelUkuran, labelWarna, teks } from '../i18n/store.js';

const namaKategori = (id) =>
  KATEGORI_MASTER.find((k) => String(k.id) === String(id))?.nama_kategori ?? '-';

// Nilai form -> teks yang bisa dibandingkan dan ditampilkan.
function rapikan(n) {
  const stok = String(n.stok_pcs ?? '').trim();
  const kat = n.category_id ? namaKategori(n.category_id) : '-';
  const wrn = String(n.warna ?? '').trim() || '-';
  const ukr = n.ukuran || '-';
  return {
    nama_produk: String(n.nama_produk ?? '').trim() || '-',
    kategori: kat === '-' ? '-' : labelKategori(kat),
    warna: wrn === '-' ? '-' : labelWarna(wrn),
    ukuran: ukr === '-' ? '-' : labelUkuran(ukr),
    stok: stok === '' ? '-' : `${stok} pcs`,
  };
}

// asli = data sebelum diubah, baru = isi form sekarang
export function hitungPerubahan(asli, baru) {
  const a = rapikan(asli);
  const b = rapikan(baru);
  const kolom = [
    ['nama_produk', teks('Nama Produk', 'Product Name')],
    ['kategori', teks('Kategori', 'Category')],
    ['warna', teks('Warna', 'Color')],
    ['ukuran', teks('Ukuran', 'Size')],
    ['stok', teks('Jumlah Stok', 'Stock Quantity')],
  ];
  return kolom.map(([kunci, label]) => ({
    label,
    lama: a[kunci],
    baru: b[kunci],
    berubah: a[kunci] !== b[kunci],
  }));
}

export function adaPerubahan(asli, baru) {
  return hitungPerubahan(asli, baru).some((p) => p.berubah);
}