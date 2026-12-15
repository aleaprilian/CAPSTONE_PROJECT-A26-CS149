import { infoKanal } from '../constants/transaksi.js';
import { labelKanal, labelUkuran, labelWarna, teks } from '../i18n/store.js';
import { formatWaktu } from '../services/transaksiMock.js';

const teksItem = (i) =>
  `${i.nama ?? teks('Produk', 'Product')} · ${i.warna ? labelWarna(i.warna) : '-'} · ${i.ukuran ? labelUkuran(i.ukuran) : '-'} · ${i.jumlah} pcs`;

// Satu transaksi -> teks yang bisa dibandingkan dan ditampilkan.
// Waktu transaksi baru yang diisi otomatis ditandai waktuOtomatis: true.
function rapikan(t) {
  const items = t.items ?? [];
  const pcs = items.reduce((n, i) => n + i.jumlah, 0);
  return {
    produk: items.length ? items.map(teksItem).join('\n') : '-',
    total: teks(`${items.length} produk · ${pcs} pcs`, `${items.length} ${items.length === 1 ? 'item' : 'items'} · ${pcs} pcs`),
    kanal: labelKanal(infoKanal(t.kanal).label),
    waktu: t.waktuOtomatis ? teks('Otomatis saat disimpan', 'Automatic on save') : formatWaktu(t.waktu),
  };
}

// Dampak ke stok: "Nama (ukuran): 5 → 3 pcs". selisih = Map(produkId -> jumlah yang dikurangi dari stok).
function barisStok(produk, selisih) {
  const baris = [];
  selisih.forEach((beda, id) => {
    if (beda === 0) return;
    const p = produk.find((x) => x.id === id);
    if (!p) return;
    baris.push(`${p.nama_produk} (${labelUkuran(p.ukuran)}): ${p.stok_pcs} → ${p.stok_pcs - beda} pcs`);
  });
  return baris.join('\n');
}

/**
 * Ringkasan untuk popup Simpan.
 * lama = transaksi sebelum diubah (null untuk Catat Penjualan baru), baru = isi form sekarang.
 * Bentuk transaksi: { kanal, waktu, waktuOtomatis?, items: [{ nama, warna, ukuran, jumlah }] }
 */
export function hitungPerubahanTransaksi(lama, baru, produk = [], selisih = new Map()) {
  const a = lama ? rapikan(lama) : null;
  const b = rapikan(baru);
  const kolom = [
    ['produk', teks('Produk Terjual', 'Items Sold')],
    ['total', teks('Total', 'Total')],
    ['kanal', teks('Kanal', 'Channel')],
    ['waktu', teks('Waktu', 'Time')],
  ];
  const baris = kolom.map(([kunci, label]) => ({
    label,
    lama: a ? a[kunci] : '-',
    baru: b[kunci],
    berubah: a ? a[kunci] !== b[kunci] : false,
  }));
  const stok = barisStok(produk, selisih);
  if (stok) baris.push({ label: teks('Dampak Stok', 'Stock Impact'), baru: stok, info: true });
  return baris;
}

export function adaPerubahanTransaksi(lama, baru) {
  return hitungPerubahanTransaksi(lama, baru).some((p) => p.berubah);
}