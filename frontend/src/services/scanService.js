import api, { AppError, normalisasiGalat } from './api.js';
import { KATEGORI_MASTER } from '../constants/produk.js';
import { rataRataWarna, validasiFoto } from '../utils/gambar.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// Kontrak API yang diusulkan untuk layanan Computer Vision (tim AI Engineer):
//   POST /ai/classify  (multipart/form-data, field "foto")
//   -> { kategori: "Blouse", warna: "Putih" }
// Pemindaian simulasi di bawah ini hanya pengganti sementara:
//   - warna: dihitung dari piksel foto (nama warna terdekat),
//   - kategori: ditebak dari kata kunci pada nama file, jika tidak ada maka dikosongkan.

const PALET = [
  ['Putih', [245, 245, 245]],
  ['Hitam', [30, 30, 30]],
  ['Abu-abu', [128, 128, 128]],
  ['Krem', [232, 220, 190]],
  ['Cokelat Muda', [196, 164, 132]],
  ['Cokelat', [110, 72, 44]],
  ['Merah', [200, 40, 40]],
  ['Maroon', [110, 20, 40]],
  ['Pink Muda', [240, 180, 195]],
  ['Oranye', [235, 130, 40]],
  ['Kuning', [240, 210, 70]],
  ['Hijau', [60, 150, 80]],
  ['Hijau Zaitun', [110, 120, 60]],
  ['Biru Muda', [150, 190, 235]],
  ['Biru Denim', [70, 100, 150]],
  ['Navy', [25, 40, 90]],
  ['Ungu', [120, 70, 150]],
];

const KATA_KUNCI_KATEGORI = {
  Blouse: ['blouse', 'blus'],
  Cardigan: ['cardigan', 'kardigan'],
  Kemeja: ['kemeja', 'shirt', 'flanel'],
  Dress: ['dress', 'gaun'],
  Rok: ['rok', 'skirt'],
  Celana: ['celana', 'pants', 'kulot', 'jeans'],
};

function namaWarnaTerdekat([r, g, b]) {
  let terbaik = PALET[0][0];
  let jarakTerbaik = Infinity;
  for (const [nama, [pr, pg, pb]] of PALET) {
    const jarak = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (jarak < jarakTerbaik) {
      jarakTerbaik = jarak;
      terbaik = nama;
    }
  }
  return terbaik;
}

function tebakKategori(namaFile) {
  const nama = namaFile.toLowerCase();
  for (const [kategori, kata] of Object.entries(KATA_KUNCI_KATEGORI)) {
    if (kata.some((k) => nama.includes(k))) return kategori;
  }
  return null;
}

/** Memindai foto pakaian. Mengembalikan { kategori, category_id, warna } (kategori bisa null). */
export async function pindaiFoto(file) {
  const galatFoto = validasiFoto(file);
  if (galatFoto) throw new AppError(galatFoto);

  try {
    if (PAKAI_MOCK) {
      await tunggu(1100);
      const warna = namaWarnaTerdekat(await rataRataWarna(file));
      const kategori = tebakKategori(file.name);
      const idKategori = KATEGORI_MASTER.find((k) => k.nama_kategori === kategori)?.id ?? null;
      return { kategori, category_id: idKategori, warna };
    }
    const form = new FormData();
    form.append('foto', file);
    const { data } = await api.post('/ai/classify', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    const hasil = data?.data ?? data;
    const idKategori = KATEGORI_MASTER.find((k) => k.nama_kategori === hasil.kategori)?.id ?? null;
    return { kategori: idKategori ? hasil.kategori : null, category_id: idKategori, warna: hasil.warna ?? null };
  } catch (error) {
    throw normalisasiGalat(error, 'Pemindaian foto gagal. Isi kategori dan warna secara manual.');
  }
}