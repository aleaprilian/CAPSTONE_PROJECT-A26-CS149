// Logika jawaban "Asisten AI RoyalStore" (simulasi, tanpa AI sungguhan).
// Jawaban disusun dari data stok yang sama dengan halaman admin dan data contoh penjualan untuk prediksi 7 hari.
// Saat layanan RAG dari tim AI Engineer siap, ganti isi `jawabAsisten` dengan pemanggilan API backend
// (layanan Gen AI diakses lewat backend, bukan langsung dari frontend). Bentuk keluarannya tetap { teks, intent, berdata }.
// Tidak ada harga, omzet, laba/rugi, maupun margin di berkas ini.
import { KATEGORI_MASTER, KONTAK_TOKO } from '../constants/produk.js';
import { STATUS_STOK, getBatasMenipis, getStatusStok } from './stock.js';
import { perkiraanPermintaan, susunRekomendasi } from './restock.js';

export const INTENT = {
  STOK: 'Tanya Stok',
  RESTOCK: 'Saran Restock',
  TOKO: 'Info Toko',
  SAPAAN: 'Sapaan',
  DILUAR: 'Di Luar Konteks',
};

const LABEL_STATUS = {
  [STATUS_STOK.HABIS]: 'Habis',
  [STATUS_STOK.MENIPIS]: 'Menipis',
  [STATUS_STOK.TERSEDIA]: 'Tersedia',
};

const NAMA_KATEGORI = KATEGORI_MASTER.map((k) => k.nama_kategori);
const BATAS_DAFTAR = 5;

const labelUkuran = (p) => (p.ukuran === 'Semua Ukuran' ? 'Semua Ukuran' : `Ukuran ${p.ukuran}`);
const cocokUkuran = (p, ukuran) => !ukuran || p.ukuran === ukuran || p.ukuran === 'Semua Ukuran';
const kataDari = (teks) => teks.split(/[^a-z0-9]+/).filter(Boolean);

// ---------- Membaca maksud pertanyaan ----------

function bacaUkuran(t) {
  return (t.match(/\b(xl|s|m|l)\b/) || [])[1]?.toUpperCase() ?? null;
}

function bacaKategori(t) {
  return NAMA_KATEGORI.filter((k) => new RegExp(`\\b${k.toLowerCase()}\\b`).test(t));
}

// Mencocokkan nama produk. Satu kata khas (hanya ada di satu produk) sudah cukup, selain itu perlu minimal dua kata.
function bacaProduk(t, produk) {
  const kataTanya = new Set(kataDari(t));
  const kataKategori = new Set(NAMA_KATEGORI.map((k) => k.toLowerCase()));
  const kataProduk = produk.map((p) => new Set(kataDari(p.nama_produk.toLowerCase()).filter((k) => k.length >= 3)));
  const frekuensi = new Map();
  kataProduk.forEach((set) => set.forEach((k) => frekuensi.set(k, (frekuensi.get(k) ?? 0) + 1)));

  const kandidat = produk
    .map((p, i) => {
      const kena = [...kataProduk[i]].filter((k) => kataTanya.has(k));
      const khas = kena.some((k) => !kataKategori.has(k) && frekuensi.get(k) === 1);
      return { p, skor: kena.length, layak: kena.length >= 2 || khas };
    })
    .filter((x) => x.layak);
  const tertinggi = Math.max(0, ...kandidat.map((x) => x.skor));
  return kandidat.filter((x) => x.skor === tertinggi).map((x) => x.p);
}

// ---------- Penyusun jawaban ----------

function ringkasProduk(p, permintaan) {
  const status = getStatusStok(p.stok_pcs);
  const prediksi = permintaan.get(p.id) ?? 0;
  const saran = Math.max(prediksi, getBatasMenipis() + 1) - p.stok_pcs;
  const sisa = p.stok_pcs === 0 ? 'saat ini habis (0 pcs).' : `saat ini tersisa ${p.stok_pcs} pcs (${LABEL_STATUS[status]}).`;
  let kalimat = `${p.nama_produk} (${labelUkuran(p)}) ${sisa}`;
  if (prediksi === 0) {
    kalimat += ' Belum ada penjualan 30 hari terakhir, jadi belum ada prediksi.';
    if (status !== STATUS_STOK.TERSEDIA) kalimat += ` Disarankan restock +${saran} pcs agar stok tidak menipis.`;
  } else if (saran > 0 && (status !== STATUS_STOK.TERSEDIA || prediksi > p.stok_pcs)) {
    kalimat += ` Prediksi terjual 7 hari ke depan ~${prediksi} pcs, disarankan restock +${saran} pcs.`;
  } else {
    kalimat += ` Prediksi terjual 7 hari ke depan ~${prediksi} pcs, stok masih aman.`;
  }
  return kalimat;
}

function jawabProduk(cocok, ukuran, permintaan) {
  const tampil = cocok.slice(0, 3);
  const baris = tampil.map((p) => {
    const catatan = cocokUkuran(p, ukuran) ? '' : `Ukuran ${ukuran} belum tercatat untuk produk ini, yang tercatat: ${labelUkuran(p)}. `;
    return `${tampil.length > 1 ? '• ' : ''}${catatan}${ringkasProduk(p, permintaan)}`;
  });
  const sisa = cocok.length - tampil.length;
  const awal = tampil.length > 1 ? 'Ada beberapa produk yang cocok:\n' : '';
  return `${awal}${baris.join('\n')}${sisa > 0 ? `\nDan ${sisa} produk lain yang mirip.` : ''}`;
}

function jawabUkuranKategori(produk, ukuran, kategori) {
  const nama = [kategori.join(' & '), ukuran ? `ukuran ${ukuran}` : ''].filter(Boolean).join(' ');
  const hasil = produk.filter((p) => cocokUkuran(p, ukuran) && (kategori.length === 0 || kategori.includes(p.nama_kategori)));
  const tersedia = hasil.filter((p) => p.stok_pcs > 0).sort((a, b) => b.stok_pcs - a.stok_pcs);
  const habis = hasil.length - tersedia.length;
  if (tersedia.length === 0) {
    return `Stok ${nama} belum tersedia saat ini${habis > 0 ? ` (${habis} produk sedang habis)` : ''}. Coba cek ukuran atau kategori lain.`;
  }
  const total = tersedia.reduce((n, p) => n + p.stok_pcs, 0);
  const baris = tersedia
    .slice(0, BATAS_DAFTAR)
    .map((p) => `• ${p.nama_produk} (${labelUkuran(p)}): ${p.stok_pcs} pcs (${LABEL_STATUS[getStatusStok(p.stok_pcs)]})`);
  const lebih = tersedia.length - BATAS_DAFTAR;
  return [
    `Stok ${nama}: ${tersedia.length} produk tersedia, total ${total} pcs.`,
    ...baris,
    lebih > 0 ? `Dan ${lebih} produk lainnya.` : '',
    habis > 0 ? `${habis} produk lain sedang habis.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function jawabKritis(produk) {
  const rawan = produk.filter((p) => getStatusStok(p.stok_pcs) !== STATUS_STOK.TERSEDIA).sort((a, b) => a.stok_pcs - b.stok_pcs);
  if (rawan.length === 0) return 'Semua produk masih berstatus tersedia. Tidak ada stok menipis atau habis.';
  const habis = rawan.filter((p) => p.stok_pcs === 0).length;
  const baris = rawan
    .slice(0, BATAS_DAFTAR)
    .map((p) => `• ${p.nama_produk} (${labelUkuran(p)}): ${p.stok_pcs === 0 ? 'Habis' : `sisa ${p.stok_pcs} pcs`}`);
  const lebih = rawan.length - BATAS_DAFTAR;
  return [
    `Ada ${rawan.length} produk menipis atau habis (${habis} habis, ${rawan.length - habis} menipis):`,
    ...baris,
    lebih > 0 ? `Dan ${lebih} produk lainnya.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function jawabRingkasan(produk) {
  const total = produk.reduce((n, p) => n + p.stok_pcs, 0);
  const hitung = (s) => produk.filter((p) => getStatusStok(p.stok_pcs) === s).length;
  return `Saat ini tercatat ${produk.length} produk dengan total ${total} pcs: ${hitung(STATUS_STOK.TERSEDIA)} tersedia, ${hitung(STATUS_STOK.MENIPIS)} menipis, ${hitung(STATUS_STOK.HABIS)} habis. Sebutkan ukuran, kategori, atau nama produk untuk cek lebih detail, misalnya "Cek stok Blouse ukuran M". Kategori aktif: ${NAMA_KATEGORI.join(', ')}.`;
}

function jawabRestock(produk, ukuran, kategori) {
  const semua = susunRekomendasi(produk);
  const daftar = semua.filter((p) => cocokUkuran(p, ukuran) && (kategori.length === 0 || kategori.includes(p.nama_kategori)));
  const nama = [kategori.join(' & '), ukuran ? `ukuran ${ukuran}` : ''].filter(Boolean).join(' ');
  if (daftar.length === 0) {
    return nama
      ? `Tidak ada produk ${nama} yang perlu restock saat ini. Stoknya masih aman.`
      : 'Semua stok masih aman, belum ada produk yang perlu restock.';
  }
  const baris = daftar
    .slice(0, 3)
    .map((p) => `• ${p.nama_produk} (${labelUkuran(p)}): sisa ${p.stok_pcs} pcs, prediksi ~${p.prediksi} pcs, restock +${p.saran} pcs (${p.prioritas})`);
  return [
    `Ada ${daftar.length} produk${nama ? ` ${nama}` : ''} yang perlu restock. Prioritas teratas:`,
    ...baris,
    'Daftar lengkap ada di halaman Rekomendasi Restock.',
  ].join('\n');
}

function jawabInfoToko() {
  return `Royal Thrift Store berlokasi di ${KONTAK_TOKO.alamat}, buka ${KONTAK_TOKO.jamOperasional}. Pesanan online bisa lewat WhatsApp ${KONTAK_TOKO.whatsappTampil} atau Instagram ${KONTAK_TOKO.instagramNama}.`;
}

// ---------- Titik masuk ----------

/** @returns {{ teks: string, intent: string, berdata: boolean }} berdata = jawaban dari data stok (bubble biru muda). */
export function jawabAsisten(tanya, produk) {
  const t = tanya.toLowerCase();
  const ukuran = bacaUkuran(t);
  const kategori = bacaKategori(t);
  const cocok = bacaProduk(t, produk);
  const permintaan = perkiraanPermintaan();

  if (/harga|omzet|laba|rugi|untung|margin|modal|pendapatan/.test(t)) {
    return {
      teks: 'Maaf, asisten ini tidak menampilkan data keuangan toko. Saya hanya membantu seputar stok, ukuran, saran restock, dan info toko.',
      intent: INTENT.DILUAR,
      berdata: false,
    };
  }
  if (/restock|re-stock|stok ulang|kulakan|saran|rekomendasi|perlu (tambah|beli)/.test(t)) {
    const teks = cocok.length ? jawabProduk(cocok, ukuran, permintaan) : jawabRestock(produk, ukuran, kategori);
    return { teks, intent: INTENT.RESTOCK, berdata: true };
  }
  if (/info toko|lokasi|alamat|jam (buka|operasional)|buka jam|operasional|kontak|whatsapp|\bwa\b|instagram|\big\b|peta|maps/.test(t)) {
    return { teks: jawabInfoToko(), intent: INTENT.TOKO, berdata: false };
  }
  if (cocok.length) return { teks: jawabProduk(cocok, ukuran, permintaan), intent: INTENT.STOK, berdata: true };
  if (ukuran || kategori.length) return { teks: jawabUkuranKategori(produk, ukuran, kategori), intent: INTENT.STOK, berdata: true };
  if (/menipis|habis|kosong/.test(t)) return { teks: jawabKritis(produk), intent: INTENT.STOK, berdata: true };
  if (/stok|sisa|tersedia|ukuran|size|ready|persediaan/.test(t)) {
    return { teks: jawabRingkasan(produk), intent: INTENT.STOK, berdata: true };
  }
  if (/^(halo|hai|hi|hei|selamat (pagi|siang|sore|malam)|terima kasih|makasih|thanks)/.test(t)) {
    return { teks: 'Halo! Saya bisa bantu cek stok, ukuran, saran restock, dan info toko. Mau cek apa?', intent: INTENT.SAPAAN, berdata: false };
  }
  return {
    teks: 'Maaf, saya hanya bisa membantu seputar stok, ukuran, saran restock, dan info Royal Thrift Store. Coba tanyakan, misalnya "Cek stok Dress ukuran M" atau "Saran restock".',
    intent: INTENT.DILUAR,
    berdata: false,
  };
}