import { mockTransaksi } from '../data/mockTransaksi.js';
import { teks } from '../i18n/store.js';

// Penyimpanan riwayat simulasi di localStorage.
// - Data contoh (mockTransaksi) tetap di kode; yang dihapus/diubah dari halaman Transaksi dicatat
//   di daftar "tersembunyi" supaya tidak muncul lagi.
// - Entri baru (penjualan, restock) disimpan di localStorage.
// Satu transaksi penjualan bisa berisi beberapa produk. Setiap produk tetap disimpan sebagai satu
// entri "Keluar" (format lama) dan dikelompokkan lewat `transaksiId`, sehingga halaman Analitik dan
// Rekomendasi Restock yang membaca bacaRiwayat() tidak perlu diubah.
// Saat backend siap, ganti dengan:
//   GET    /transactions            -> daftar transaksi penjualan (beserta item)
//   POST   /transactions            body: { kanal, waktu, items: [{ product_id, jumlah }] }
//   PUT    /transactions/:id        body: sama seperti POST (backend menyesuaikan stok)
//   DELETE /transactions/:id        (backend mengembalikan stok)
// Tidak ada data harga, omzet, maupun margin yang disimpan.
const KUNCI = 'royalstore_transaksi_v1';
const KUNCI_TERSEMBUNYI = 'royalstore_transaksi_contoh_tersembunyi_v1';

function bacaJson(kunci) {
  try {
    const data = JSON.parse(localStorage.getItem(kunci));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function tulisJson(kunci, nilai) {
  try {
    localStorage.setItem(kunci, JSON.stringify(nilai));
  } catch {
    /* penyimpanan tidak tersedia: perubahan hanya hidup selama halaman terbuka */
  }
}

// Cadangan di memori bila localStorage tidak bisa dipakai.
let cadanganBaru = null;
let cadanganTersembunyi = null;

function bacaBaru() {
  const data = bacaJson(KUNCI);
  return data.length || !cadanganBaru ? data : cadanganBaru;
}

function simpanBaru(daftar) {
  cadanganBaru = daftar;
  tulisJson(KUNCI, daftar);
}

function bacaTersembunyi() {
  const data = bacaJson(KUNCI_TERSEMBUNYI);
  return data.length || !cadanganTersembunyi ? data : cadanganTersembunyi;
}

function simpanTersembunyi(daftar) {
  cadanganTersembunyi = daftar;
  tulisJson(KUNCI_TERSEMBUNYI, daftar);
}

/** Seluruh riwayat (penjualan & restock), terbaru lebih dulu. Format entri tidak berubah. */
export function bacaRiwayat() {
  const tersembunyi = new Set(bacaTersembunyi());
  const contoh = mockTransaksi.filter((m) => !tersembunyi.has(m.id));
  return [...bacaBaru(), ...contoh].sort((a, b) => b.waktu - a.waktu);
}

/** Dipakai halaman Rekomendasi Restock (stok masuk). */
export function tambahRiwayat(entri) {
  const baru = { ...entri, id: Date.now(), waktu: Date.now() };
  simpanBaru([baru, ...bacaBaru()]);
  return baru;
}

/* ---------------- Transaksi penjualan (multi-produk) ---------------- */

const idTransaksi = (m) => m.transaksiId ?? (mockTransaksi.includes(m) ? `c-${m.id}` : `r-${m.id}`);

/**
 * Riwayat penjualan dikelompokkan per transaksi:
 * { id, kanal, waktu, contoh, items: [{ produkId, ukuran, jumlah, nama, kategori, warna }] }
 * Hanya entri penjualan (jenis "Keluar") yang ikut; stok masuk tidak tampil di halaman Transaksi.
 */
export function bacaPenjualan() {
  const peta = new Map();
  bacaRiwayat()
    .filter((m) => m.jenis === 'Keluar')
    .forEach((m) => {
      const id = idTransaksi(m);
      if (!peta.has(id)) {
        peta.set(id, { id, kanal: m.kanal, waktu: m.waktu, contoh: !m.kategori, entriId: [], items: [] });
      }
      const t = peta.get(id);
      t.entriId.push(m.id);
      t.items.push({
        produkId: m.produkId,
        ukuran: m.ukuran,
        jumlah: m.jumlah,
        nama: m.nama,
        kategori: m.kategori,
        warna: m.warna,
      });
    });
  return [...peta.values()];
}

export function cariPenjualan(id) {
  return bacaPenjualan().find((t) => t.id === id) ?? null;
}

function buatEntri(transaksiId, { items, kanal, waktu }, contoh) {
  const dasar = Date.now();
  return items.map((it, i) => ({
    id: dasar + i,
    transaksiId,
    produkId: it.produkId,
    nama: it.nama,
    // Entri contoh yang diubah tetap tanpa `kategori` agar tidak terhitung dua kali di Analitik.
    ...(contoh ? {} : { kategori: it.kategori }),
    warna: it.warna,
    ukuran: it.ukuran,
    jenis: 'Keluar',
    jumlah: it.jumlah,
    kanal,
    waktu,
  }));
}

function buangEntri(transaksi) {
  const ids = new Set(transaksi.entriId);
  simpanBaru(bacaBaru().filter((m) => !ids.has(m.id)));
  const idContoh = mockTransaksi.filter((m) => ids.has(m.id)).map((m) => m.id);
  if (idContoh.length) simpanTersembunyi([...new Set([...bacaTersembunyi(), ...idContoh])]);
}

/** data: { kanal, waktu (ms), items: [{ produkId, ukuran, jumlah, nama, kategori, warna }] } */
export function simpanPenjualan(data) {
  const id = `t-${Date.now()}`;
  simpanBaru([...buatEntri(id, data, false), ...bacaBaru()]);
  return id;
}

export function ubahPenjualan(id, data) {
  const lama = cariPenjualan(id);
  if (!lama) {
    throw new Error(
      teks('Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'Transaction not found. It may have already been deleted.'),
    );
  }
  buangEntri(lama);
  simpanBaru([...buatEntri(id, data, lama.contoh), ...bacaBaru()]);
}

export function hapusPenjualan(id) {
  const lama = cariPenjualan(id);
  if (!lama) {
    throw new Error(
      teks('Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'Transaction not found. It may have already been deleted.'),
    );
  }
  buangEntri(lama);
}

/* ---------------- Format waktu ---------------- */

const dua = (n) => String(n).padStart(2, '0');

export function formatWaktu(waktu) {
  const d = new Date(waktu);
  return `${dua(d.getDate())}.${dua(d.getMonth() + 1)}.${d.getFullYear()} - ${dua(d.getHours())}:${dua(d.getMinutes())}`;
}

/** ms -> nilai input datetime-local ("2026-12-11T13:36"). */
export function keInputWaktu(waktu) {
  const d = new Date(waktu);
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}T${dua(d.getHours())}:${dua(d.getMinutes())}`;
}

/** Nilai input datetime-local -> ms (NaN bila kosong/tidak valid). */
export function dariInputWaktu(teks) {
  return teks ? new Date(teks).getTime() : NaN;
}