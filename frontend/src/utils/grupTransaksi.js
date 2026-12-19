import { normalisasiKanal } from '../constants/transaksi.js';

const POLA_GRUP_TRX = /\[trx:([a-zA-Z0-9_-]{4,64})\]/;

/**
 * Membuat penanda grup unik untuk menggabungkan beberapa item produk
 * yang dicatat dalam satu transaksi penjualan yang sama.
 */
export function buatKodeGrupTransaksi() {
  const waktu = Date.now().toString(36);
  const acak = Math.random().toString(36).slice(2, 8);
  return `[trx:${waktu}-${acak}]`;
}

export function ekstrakKodeGrup(catatan) {
  if (typeof catatan !== 'string' || !catatan) return null;
  const cocok = catatan.match(POLA_GRUP_TRX);
  return cocok ? cocok[1] : null;
}

function parseWaktuMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
}

/**
 * Mengelompokkan daftar mutasi penjualan (KELUAR) dari API menjadi satu baris
 * transaksi per pembelian (mendukung 1 maupun multi-produk).
 *
 * Aturan pengelompokan:
 * 1. Mutasi yang memiliki tag `[trx:<kode>]` pada `catatan` selalu digabung ke grup yang sama.
 * 2. Mutasi lama tanpa tag yang memiliki `waktu_transaksi` (ms) & `kanal` identik serta
 *    `product_id` berbeda juga digabung otomatis agar transaksi multi-produk lama tetap rapi.
 */
export function kelompokkanMutasiPenjualan(rawList) {
  if (!Array.isArray(rawList)) return [];

  const hasil = [];
  const petaTag = new Map();
  const petaLegacy = new Map();

  rawList
    .filter((item) => item && (!item.jenis || String(item.jenis).toUpperCase() === 'KELUAR'))
    .forEach((item, idx) => {
      const waktuRaw = item.waktu ?? item.waktu_transaksi ?? item.created_at ?? '';
      const waktuValid = parseWaktuMs(waktuRaw);
      const waktuParsed = waktuValid ?? Date.now() - idx * 3600000;
      const kanalNorm = normalisasiKanal(item.kanal ?? item.channel ?? 'Toko Offline');

      // Format yang sudah terkelompok (mis. dari transaksiMock.js)
      if (Array.isArray(item.items)) {
        const itemsNorm = item.items.map((it) => ({
          ...it,
          jumlah: Math.abs(Number(it.jumlah ?? it.qty ?? 1)) || 1,
        }));
        const mutationIds = Array.isArray(item.mutationIds)
          ? item.mutationIds
          : itemsNorm.map((it) => it.mutationId).filter((v) => v != null);
        hasil.push({
          ...item,
          id: item.id ?? mutationIds[0] ?? `trx-${idx}`,
          waktu: waktuParsed,
          kanal: kanalNorm,
          groupTag: item.groupTag ?? null,
          mutationIds: mutationIds.length > 0 ? mutationIds : item.id != null ? [item.id] : [],
          items: itemsNorm,
        });
        return;
      }

      const jumlah = Math.abs(Number(item.jumlah ?? item.qty ?? item.perubahan_stok ?? 1)) || 1;
      const produkId = item.produkId ?? item.product_id ?? item.produk_id;
      const itemObj = {
        mutationId: item.id ?? null,
        produkId,
        nama: item.nama ?? item.nama_produk ?? 'Produk',
        kategori: item.kategori ?? item.nama_kategori ?? '-',
        warna: item.warna ?? '-',
        ukuran: item.ukuran ?? 'M',
        jumlah,
      };

      const kodeGrup = ekstrakKodeGrup(item.catatan);

      if (kodeGrup) {
        let grup = petaTag.get(kodeGrup);
        if (!grup) {
          grup = {
            id: item.id ?? `trx-${idx}`,
            waktu: waktuParsed,
            kanal: kanalNorm,
            groupTag: `[trx:${kodeGrup}]`,
            mutationIds: [],
            items: [],
          };
          petaTag.set(kodeGrup, grup);
          hasil.push(grup);
        }
        grup.items.push(itemObj);
        if (item.id != null) grup.mutationIds.push(item.id);
        return;
      }

      // Kompatibilitas transaksi multi-produk lama yang tersimpan dengan timestamp & kanal identik
      if (waktuValid !== null) {
        const kunciLegacy = `${waktuValid}|${kanalNorm.toLowerCase()}`;
        const daftarBucket = petaLegacy.get(kunciLegacy) ?? [];
        const cocok = daftarBucket.find(
          (b) => produkId == null || !b.items.some((it) => it.produkId === produkId),
        );
        if (cocok) {
          cocok.items.push(itemObj);
          if (item.id != null) cocok.mutationIds.push(item.id);
          return;
        }
        const baru = {
          id: item.id ?? `trx-${idx}`,
          waktu: waktuParsed,
          kanal: kanalNorm,
          groupTag: null,
          mutationIds: item.id != null ? [item.id] : [],
          items: [itemObj],
        };
        daftarBucket.push(baru);
        petaLegacy.set(kunciLegacy, daftarBucket);
        hasil.push(baru);
        return;
      }

      hasil.push({
        id: item.id ?? `trx-${idx}`,
        waktu: waktuParsed,
        kanal: kanalNorm,
        groupTag: null,
        mutationIds: item.id != null ? [item.id] : [],
        items: [itemObj],
      });
    });

  // Urutkan item di dalam tiap transaksi berdasarkan mutationId menaik agar urutan input konsisten
  return hasil.map((trx) => {
    if (trx.items.length <= 1) return trx;
    const sortedItems = [...trx.items].sort((a, b) => {
      const aNum = Number(a.mutationId);
      const bNum = Number(b.mutationId);
      if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
      return 0;
    });
    const sortedIds = sortedItems.map((it) => it.mutationId).filter((v) => v != null);
    return {
      ...trx,
      id: sortedIds[0] ?? trx.id,
      mutationIds: sortedIds.length > 0 ? sortedIds : trx.mutationIds,
      items: sortedItems,
    };
  });
}

export function cariTransaksiDalamDaftar(daftarTransaksi, id) {
  if (!Array.isArray(daftarTransaksi)) return null;
  const target = String(id);
  return (
    daftarTransaksi.find(
      (trx) =>
        String(trx.id) === target ||
        (Array.isArray(trx.mutationIds) && trx.mutationIds.some((mid) => String(mid) === target)),
    ) ?? null
  );
}
