import api, { AppError, normalisasiGalat } from './api.js';
import { teks } from '../i18n/store.js';
import { bacaProduk, simpanProduk } from './mockDb.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const KUNCI_MUTASI = 'royalstore_mutasi_v1';

const buka = (res) => res.data?.data ?? res.data;

function buatSeedMutasi() {
  const produk = bacaProduk();
  const sekarang = Date.now();
  const jam = 3600000;
  const hari = 86400000;

  const contoh = [
    { idx: 1, jenis: 'KELUAR', jumlah: 2, kanal: 'WhatsApp', catatan: 'Konfirmasi via WA VIP', offset: 2 * jam },
    { idx: 2, jenis: 'KELUAR', jumlah: 1, kanal: 'Toko Offline', catatan: 'Pembelian langsung di toko', offset: 5 * jam },
    { idx: 0, jenis: 'KELUAR', jumlah: 2, kanal: 'Instagram', catatan: 'DM Instagram @royalstore522', offset: 1 * hari + 2 * jam },
    { idx: 4, jenis: 'MASUK', jumlah: 4, kanal: 'Stok baru', catatan: 'Sortir bal mingguan', offset: 1 * hari + 6 * jam },
    { idx: 5, jenis: 'KELUAR', jumlah: 1, kanal: 'Toko Offline', catatan: null, offset: 2 * hari + 3 * jam },
    { idx: 3, jenis: 'KELUAR', jumlah: 2, kanal: 'WhatsApp', catatan: 'Pelanggan tetap Pekanbaru', offset: 3 * hari + 1 * jam },
    { idx: 6, jenis: 'KELUAR', jumlah: 1, kanal: 'Instagram', catatan: null, offset: 4 * hari + 4 * jam },
    { idx: 8, jenis: 'KELUAR', jumlah: 2, kanal: 'Toko Offline', catatan: 'Pembelian akhir pekan', offset: 5 * hari + 2 * jam },
    { idx: 7, jenis: 'MASUK', jumlah: 3, kanal: 'Stok baru', catatan: 'Restock dari supplier', offset: 5 * hari + 5 * jam },
    { idx: 9, jenis: 'KELUAR', jumlah: 1, kanal: 'WhatsApp', catatan: null, offset: 6 * hari + 1 * jam },
  ];

  return contoh
    .map((c, i) => {
      const p = produk[c.idx % Math.max(produk.length, 1)];
      if (!p) return null;
      return {
        id: 100 - i,
        product_id: p.id,
        nama_produk: p.nama_produk,
        nama_kategori: p.nama_kategori,
        warna: p.warna,
        ukuran: p.ukuran,
        foto_url: p.foto_url ?? null,
        jenis: c.jenis,
        jumlah: c.jumlah,
        kanal: c.kanal,
        catatan: c.catatan,
        waktu_transaksi: new Date(sekarang - c.offset).toISOString(),
      };
    })
    .filter(Boolean);
}

export function bacaMutasiMock() {
  try {
    const mentah = localStorage.getItem(KUNCI_MUTASI);
    if (mentah) return JSON.parse(mentah);
  } catch {
    /* jatuh ke seed */
  }
  const awal = buatSeedMutasi();
  simpanMutasiMock(awal);
  return awal;
}

function simpanMutasiMock(daftar) {
  try {
    localStorage.setItem(KUNCI_MUTASI, JSON.stringify(daftar));
  } catch {
    /* penyimpanan penuh atau dinonaktifkan */
  }
}

export async function getMutations(params = {}) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(260);
      const semua = bacaMutasiMock();
      const jenis = String(params.jenis || '').toUpperCase();
      const kanal = String(params.kanal || '').toLowerCase();
      const kata = String(params.search || '').trim().toLowerCase();
      const productId = params.product_id ? Number(params.product_id) : null;

      const tersaring = semua.filter((m) => {
        if (jenis && jenis !== 'SEMUA' && m.jenis !== jenis) return false;
        if (kanal && kanal !== 'semua' && String(m.kanal).toLowerCase() !== kanal) return false;
        if (productId && m.product_id !== productId) return false;
        if (kata) {
          const hay = `${m.nama_produk} ${m.nama_kategori} ${m.warna} ${m.kanal} ${m.catatan ?? ''}`.toLowerCase();
          if (!hay.includes(kata)) return false;
        }
        return true;
      });
      return tersaring;
    }

    const query = {};
    if (params.jenis && params.jenis !== 'SEMUA') query.jenis = params.jenis;
    if (params.kanal && params.kanal !== 'semua') query.kanal = params.kanal;
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.product_id) query.product_id = params.product_id;
    if (params.limit) query.limit = params.limit;

    return buka(await api.get('/mutations', { params: query })) ?? [];
  } catch (error) {
    throw normalisasiGalat(error, teks('Riwayat transaksi stok gagal dimuat.', 'Failed to load stock transaction history.'));
  }
}

export async function getMutationById(id) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(200);
      const found = bacaMutasiMock().find((m) => String(m.id) === String(id));
      if (!found) {
        throw new AppError(
          teks('Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'Transaction not found. It may have already been deleted.'),
          { status: 404 },
        );
      }
      return found;
    }
    return buka(await api.get(`/mutations/${encodeURIComponent(id)}`));
  } catch (error) {
    throw normalisasiGalat(
      error,
      teks('Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'Transaction not found. It may have already been deleted.'),
    );
  }
}

export async function recordSale({ product_id, jumlah, kanal, catatan = '', waktu_transaksi = null }) {
  const rawKanal = String(kanal || '').trim();
  const normalizedKanal = /^(toko\s*)?offline$/i.test(rawKanal) ? 'Toko Offline' : rawKanal;
  const payload = {
    product_id: Number(product_id),
    jumlah: Number(jumlah),
    kanal: normalizedKanal,
    ...(catatan?.trim() ? { catatan: catatan.trim() } : {}),
    ...(waktu_transaksi ? { waktu_transaksi } : {}),
  };

  try {
    if (PAKAI_MOCK) {
      await tunggu(420);
      const produkDaftar = bacaProduk();
      const target = produkDaftar.find((p) => p.id === payload.product_id);
      if (!target) throw new AppError(teks('Produk tidak ditemukan.', 'Product not found.'), { status: 404 });
      if (target.stok_pcs <= 0) {
        throw new AppError(
          teks(
            'Stok habis (0 pcs). Penjualan tidak dapat disimpan untuk mencegah stok minus.',
            'Out of stock (0 pcs). Sale cannot be saved to prevent negative stock.',
          ),
          { status: 409 },
        );
      }
      if (target.stok_pcs < payload.jumlah) {
        throw new AppError(
          teks(
            `Stok tidak mencukupi. Sisa stok saat ini: ${target.stok_pcs} pcs.`,
            `Insufficient stock. Remaining stock: ${target.stok_pcs} pcs.`,
          ),
          { status: 409 },
        );
      }

      const produkBaru = { ...target, stok_pcs: target.stok_pcs - payload.jumlah };
      simpanProduk(produkDaftar.map((p) => (p.id === target.id ? produkBaru : p)));

      const daftarMutasi = bacaMutasiMock();
      const mutasiBaru = {
        id: daftarMutasi.reduce((maks, m) => Math.max(maks, m.id), 100) + 1,
        product_id: target.id,
        nama_produk: target.nama_produk,
        nama_kategori: target.nama_kategori,
        warna: target.warna,
        ukuran: target.ukuran,
        foto_url: target.foto_url ?? null,
        jenis: 'KELUAR',
        jumlah: payload.jumlah,
        kanal: payload.kanal,
        catatan: payload.catatan ?? null,
        waktu_transaksi: waktu_transaksi || new Date().toISOString(),
      };
      simpanMutasiMock([mutasiBaru, ...daftarMutasi]);
      return { mutation: mutasiBaru, product: produkBaru };
    }

    return buka(await api.post('/mutations/sale', payload));
  } catch (error) {
    throw normalisasiGalat(error, teks('Penjualan gagal dicatat.', 'Failed to record sale.'));
  }
}

export async function updateMutation(id, { product_id, jumlah, kanal, catatan = '', waktu_transaksi = null }) {
  const rawKanal = String(kanal || '').trim();
  const normalizedKanal = /^(toko\s*)?offline$/i.test(rawKanal) ? 'Toko Offline' : rawKanal;
  const payload = {
    product_id: Number(product_id),
    jumlah: Number(jumlah),
    kanal: normalizedKanal,
    ...(catatan?.trim() ? { catatan: catatan.trim() } : {}),
    ...(waktu_transaksi ? { waktu_transaksi } : {}),
  };

  try {
    return buka(await api.put(`/mutations/${encodeURIComponent(id)}`, payload));
  } catch (error) {
    throw normalisasiGalat(
      error,
      teks('Perubahan transaksi gagal disimpan.', 'Failed to save transaction changes.'),
    );
  }
}

export async function deleteMutation(id) {
  try {
    return buka(await api.delete(`/mutations/${encodeURIComponent(id)}`));
  } catch (error) {
    throw normalisasiGalat(
      error,
      teks('Transaksi gagal dihapus.', 'Failed to delete transaction.'),
    );
  }
}

export async function recordRestock({ product_id, jumlah, kanal = 'Stok baru', catatan = '' }) {
  const payload = {
    product_id: Number(product_id),
    jumlah: Number(jumlah),
    kanal: String(kanal || 'Stok baru').trim(),
    ...(catatan?.trim() ? { catatan: catatan.trim() } : {}),
  };

  try {
    if (PAKAI_MOCK) {
      await tunggu(420);
      const produkDaftar = bacaProduk();
      const target = produkDaftar.find((p) => p.id === payload.product_id);
      if (!target) throw new AppError('Produk tidak ditemukan.', { status: 404 });

      const produkBaru = { ...target, stok_pcs: target.stok_pcs + payload.jumlah };
      simpanProduk(produkDaftar.map((p) => (p.id === target.id ? produkBaru : p)));

      const daftarMutasi = bacaMutasiMock();
      const mutasiBaru = {
        id: daftarMutasi.reduce((maks, m) => Math.max(maks, m.id), 100) + 1,
        product_id: target.id,
        nama_produk: target.nama_produk,
        nama_kategori: target.nama_kategori,
        warna: target.warna,
        ukuran: target.ukuran,
        foto_url: target.foto_url ?? null,
        jenis: 'MASUK',
        jumlah: payload.jumlah,
        kanal: payload.kanal,
        catatan: payload.catatan ?? null,
        waktu_transaksi: new Date().toISOString(),
      };
      simpanMutasiMock([mutasiBaru, ...daftarMutasi]);
      return { mutation: mutasiBaru, product: produkBaru };
    }

    return buka(await api.post('/mutations/restock', payload));
  } catch (error) {
    throw normalisasiGalat(error, teks('Stok masuk gagal dicatat.', 'Failed to record stock restock.'));
  }
}
