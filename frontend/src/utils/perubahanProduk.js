import { KATEGORI_MASTER } from '../constants/produk.js';

const namaKategori = (id) =>
  KATEGORI_MASTER.find((k) => String(k.id) === String(id))?.nama_kategori ?? '-';

// Nilai form -> teks yang bisa dibandingkan dan ditampilkan.
function rapikan(n) {
  const stok = String(n.stok_pcs ?? '').trim();
  return {
    nama_produk: String(n.nama_produk ?? '').trim() || '-',
    kategori: n.category_id ? namaKategori(n.category_id) : '-',
    warna: String(n.warna ?? '').trim() || '-',
    ukuran: n.ukuran || '-',
    stok: stok === '' ? '-' : `${stok} pcs`,
  };
}

const KOLOM = [
  ['nama_produk', 'Nama Produk'],
  ['kategori', 'Kategori'],
  ['warna', 'Warna'],
  ['ukuran', 'Ukuran'],
  ['stok', 'Jumlah Stok'],
];

// asli = data sebelum diubah, baru = isi form sekarang
export function hitungPerubahan(asli, baru) {
  const a = rapikan(asli);
  const b = rapikan(baru);
  return KOLOM.map(([kunci, label]) => ({
    label,
    lama: a[kunci],
    baru: b[kunci],
    berubah: a[kunci] !== b[kunci],
  }));
}

export function adaPerubahan(asli, baru) {
  return hitungPerubahan(asli, baru).some((p) => p.berubah);
}