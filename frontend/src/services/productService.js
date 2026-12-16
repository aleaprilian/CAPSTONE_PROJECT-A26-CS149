import api, { AppError, normalisasiGalat } from './api.js';
import { KATEGORI_MASTER } from '../constants/produk.js';
import { teks } from '../i18n/store.js';
import { bacaProduk, simpanProduk } from './mockDb.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// Kontrak API yang diusulkan (sesuaikan bersama tim backend):
//   GET    /products          -> [produk] atau { data: [produk] }
//   POST   /products          body: { nama_produk, category_id, warna, ukuran, stok_pcs, foto_url }
//   PUT    /products/:id      body: sama seperti POST
//   DELETE /products/:id
// Produk tidak memuat harga, omzet, maupun margin (batasan privasi UMKM).

const buka = (res) => res.data?.data ?? res.data;

function namaKategori(categoryId) {
  return KATEGORI_MASTER.find((k) => String(k.id) === String(categoryId))?.nama_kategori ?? '';
}

function rapikan(nilai) {
  const payload = {
    nama_produk: nilai.nama_produk.trim(),
    category_id: Number(nilai.category_id),
    warna: nilai.warna.trim(),
    ukuran: nilai.ukuran,
    stok_pcs: Number(String(nilai.stok_pcs).trim()),
    foto_url: nilai.foto_url ?? null,
  };
  if (nilai.ai_detected_category !== undefined) {
    payload.ai_detected_category = nilai.ai_detected_category ?? null;
  }
  if (nilai.ai_detected_color !== undefined) {
    payload.ai_detected_color = nilai.ai_detected_color ?? null;
  }
  return payload;
}

function adaDuplikat(daftar, data, abaikanId = null) {
  const kunci = (p) => `${p.nama_produk}|${p.warna}|${p.ukuran}`.toLowerCase();
  return daftar.some((p) => p.id !== abaikanId && kunci(p) === kunci(data));
}

const galatDuplikat = () =>
  new AppError(
    teks(
      'Produk dengan nama, warna, dan ukuran yang sama sudah ada. Ubah stok produk tersebut atau gunakan nama lain.',
      'A product with the same name, color, and size already exists. Update its stock or use a different name.',
    ),
    {
      status: 409,
      fieldErrors: {
        nama_produk: teks(
          'Produk dengan nama, warna, dan ukuran yang sama sudah ada.',
          'A product with the same name, color, and size already exists.',
        ),
      },
    },
  );

export async function getProducts() {
  try {
    if (PAKAI_MOCK) {
      await tunggu(450);
      return bacaProduk();
    }
    return buka(await api.get('/products'));
  } catch (error) {
    throw normalisasiGalat(error, teks('Data produk gagal dimuat.', 'Failed to load products.'));
  }
}

export async function createProduct(nilai) {
  const data = rapikan(nilai);
  try {
    if (PAKAI_MOCK) {
      await tunggu(700);
      const daftar = bacaProduk();
      if (adaDuplikat(daftar, data)) throw galatDuplikat();
      const baru = {
        id: daftar.reduce((maks, p) => Math.max(maks, p.id), 0) + 1,
        ...data,
        nama_kategori: namaKategori(data.category_id),
        ai_detected_category: nilai.ai_detected_category ?? null,
        ai_detected_color: nilai.ai_detected_color ?? null,
      };
      simpanProduk([...daftar, baru]);
      return baru;
    }
    return buka(await api.post('/products', data, { timeout: 20000 }));
  } catch (error) {
    throw normalisasiGalat(error, teks('Produk gagal disimpan.', 'Failed to save product.'));
  }
}

export async function updateProduct(id, nilai) {
  const data = rapikan(nilai);
  try {
    if (PAKAI_MOCK) {
      await tunggu(700);
      const daftar = bacaProduk();
      const lama = daftar.find((p) => p.id === id);
      if (!lama) {
        throw new AppError(
          teks('Produk tidak ditemukan. Mungkin sudah dihapus.', 'Product not found. It may have been deleted.'),
          { status: 404 },
        );
      }
      if (adaDuplikat(daftar, data, id)) throw galatDuplikat();
      const baru = { ...lama, ...data, nama_kategori: namaKategori(data.category_id) };
      simpanProduk(daftar.map((p) => (p.id === id ? baru : p)));
      return baru;
    }
    return buka(await api.put(`/products/${id}`, data, { timeout: 20000 }));
  } catch (error) {
    throw normalisasiGalat(error, teks('Perubahan produk gagal disimpan.', 'Failed to save product changes.'));
  }
}

export async function deleteProduct(id) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(600);
      const daftar = bacaProduk();
      if (!daftar.some((p) => p.id === id)) {
        throw new AppError(
          teks('Produk tidak ditemukan. Mungkin sudah dihapus.', 'Product not found. It may have been deleted.'),
          { status: 404 },
        );
      }
      simpanProduk(daftar.filter((p) => p.id !== id));
      return id;
    }
    await api.delete(`/products/${id}`);
    return id;
  } catch (error) {
    throw normalisasiGalat(error, teks('Produk gagal dihapus.', 'Failed to delete product.'));
  }
}