import { infoKanal } from '../constants/transaksi.js';
import { formatWaktu } from '../services/transaksiMock.js';

const teksItem = (i) => `${i.nama ?? 'Produk'} · ${i.warna ?? '-'} · ${i.ukuran ?? '-'} · ${i.jumlah} pcs`;

// Satu transaksi -> teks yang bisa dibandingkan dan ditampilkan.
// Waktu transaksi baru yang diisi otomatis ditandai waktuOtomatis: true.
function rapikan(t) {
  const items = t.items ?? [];
  const pcs = items.reduce((n, i) => n + i.jumlah, 0);
  return {
    produk: items.length ? items.map(teksItem).join('\n') : '-',
    total: `${items.length} produk · ${pcs} pcs`,
    kanal: infoKanal(t.kanal).label,
    waktu: t.waktuOtomatis ? 'Otomatis saat disimpan' : formatWaktu(t.waktu),
  };
}

const KOLOM = [
  ['produk', 'Produk Terjual'],
  ['total', 'Total'],
  ['kanal', 'Kanal'],
  ['waktu', 'Waktu'],
];

// Dampak ke stok: "Nama (ukuran): 5 → 3 pcs". selisih = Map(produkId -> jumlah yang dikurangi dari stok).
function barisStok(produk, selisih) {
  const baris = [];
  selisih.forEach((beda, id) => {
    if (beda === 0) return;
    const p = produk.find((x) => x.id === id);
    if (!p) return;
    baris.push(`${p.nama_produk} (${p.ukuran}): ${p.stok_pcs} → ${p.stok_pcs - beda} pcs`);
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
  const baris = KOLOM.map(([kunci, label]) => ({
    label,
    lama: a ? a[kunci] : '-',
    baru: b[kunci],
    berubah: a ? a[kunci] !== b[kunci] : false,
  }));
  const stok = barisStok(produk, selisih);
  if (stok) baris.push({ label: 'Dampak Stok', baru: stok, info: true });
  return baris;
}

export function adaPerubahanTransaksi(lama, baru) {
  return hitungPerubahanTransaksi(lama, baru).some((p) => p.berubah);
}