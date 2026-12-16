import api, { AppError, normalisasiGalat } from './api.js';
import { KATEGORI_MASTER } from '../constants/produk.js';
import { teks } from '../i18n/store.js';
import { rataRataWarna, validasiFoto } from '../utils/gambar.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// Kontrak API yang diusulkan untuk layanan Computer Vision (tim AI Engineer):
//   POST /ai/classify  (multipart/form-data, field "foto")
//   -> {
//        kategori: "Dress",
//        warna: "Putih",
//        skor: 0.46,                                   // opsional, 0 sampai 1
//        need_review: true,                            // opsional, dihitung dari ambang jika tidak ada
//        top_kategori: [                               // opsional, maksimal 3 teratas
//          { kategori: "Dress", skor: 0.46 },
//          { kategori: "Blouse", skor: 0.33 },
//          { kategori: "Kemeja", skor: 0.12 }
//        ]
//      }
// Pemindaian simulasi di bawah ini hanya pengganti sementara:
//   - warna: dihitung dari piksel foto (nama warna terdekat),
//   - kategori + skor: disimulasikan dari kata kunci pada nama file (lihat simulasiKlasifikasi).

/** Skor minimal agar hasil pindai dianggap yakin. Di bawah ini hasil berstatus "Perlu Review". */
export const AMBANG_YAKIN = 0.6;
const JUMLAH_TOP = 3;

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

// Kategori yang paling sering tertukar (dipakai untuk simulasi skor urutan ke-2 dan ke-3).
const KATEGORI_MIRIP = {
  Blouse: ['Kemeja', 'Cardigan'],
  Cardigan: ['Blouse', 'Kemeja'],
  Kemeja: ['Blouse', 'Cardigan'],
  Dress: ['Blouse', 'Rok'],
  Rok: ['Celana', 'Dress'],
  Celana: ['Rok', 'Kemeja'],
};

// Potongan tanpa lengan sering ragu antara Dress, Blouse, dan Kemeja.
const KATA_TANPA_LENGAN = ['tanpa lengan', 'tanpalengan', 'sleeveless'];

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

/**
 * Simulasi klasifikasi kategori dari nama file. Mengembalikan daftar { kategori, skor }.
 * - nama file memuat kata kunci kategori   -> yakin (skor teratas 0,93)
 * - nama file memuat "tanpa lengan"        -> ragu (Dress 0,46 / Blouse 0,33 / Kemeja 0,12)
 * - nama file lain (mis. IMG_001.jpg)      -> ragu, tiga kategori diambil dari nama file
 */
function simulasiKlasifikasi(namaFile) {
  const nama = namaFile.toLowerCase().replace(/[_-]+/g, ' ');

  if (KATA_TANPA_LENGAN.some((k) => nama.includes(k))) {
    return [
      { kategori: 'Dress', skor: 0.46 },
      { kategori: 'Blouse', skor: 0.33 },
      { kategori: 'Kemeja', skor: 0.12 },
    ];
  }

  for (const [kategori, kata] of Object.entries(KATA_KUNCI_KATEGORI)) {
    if (kata.some((k) => nama.includes(k))) {
      const [kedua, ketiga] = KATEGORI_MIRIP[kategori];
      return [
        { kategori, skor: 0.93 },
        { kategori: kedua, skor: 0.05 },
        { kategori: ketiga, skor: 0.02 },
      ];
    }
  }

  const awal = [...nama].reduce((jumlah, huruf) => jumlah + huruf.charCodeAt(0), 0) % KATEGORI_MASTER.length;
  const skorRagu = [0.41, 0.27, 0.19];
  return skorRagu.map((skor, i) => ({
    kategori: KATEGORI_MASTER[(awal + i) % KATEGORI_MASTER.length].nama_kategori,
    skor,
  }));
}

function normalisasiSkor(skor) {
  if (typeof skor !== 'number' || Number.isNaN(skor) || skor < 0) return null;
  return skor > 1 ? Math.min(skor / 100, 1) : skor;
}

/**
 * Mengubah daftar mentah menjadi Top 3 yang hanya berisi kategori aktif (kategori
 * di luar 6 kategori aktif otomatis dibuang), terurut dari skor tertinggi.
 */
function bangunTopKategori(daftar) {
  const dipakai = new Set();
  return (daftar ?? [])
    .map((item) => {
      const kategori = item?.kategori ?? item?.category;
      const skor = normalisasiSkor(item?.skor ?? item?.confidence);
      return {
        kategori,
        skor,
        master: KATEGORI_MASTER.find((k) => k.nama_kategori === kategori),
      };
    })
    .filter((item) => item.master && !dipakai.has(item.master.id) && dipakai.add(item.master.id))
    .sort((a, b) => (b.skor ?? -1) - (a.skor ?? -1))
    .slice(0, JUMLAH_TOP)
    .map(({ kategori, skor, master }) => ({ kategori, category_id: master.id, skor }));
}

function susunHasil(warna, daftarMentah, perluReviewDariServer) {
  const top = bangunTopKategori(daftarMentah);
  const teratas = top[0] ?? null;
  const perluReview =
    typeof perluReviewDariServer === 'boolean'
      ? perluReviewDariServer || !teratas
      : !teratas || (teratas.skor !== null && teratas.skor < AMBANG_YAKIN);

  return {
    kategori: teratas?.kategori ?? null,
    category_id: teratas?.category_id ?? null,
    warna: warna ?? null,
    skor: teratas?.skor ?? null,
    top_kategori: top,
    perlu_review: perluReview,
  };
}

/**
 * Memindai foto pakaian. Mengembalikan:
 * { kategori, category_id, warna, skor, top_kategori: [{ kategori, category_id, skor }], perlu_review }
 * `kategori` adalah kategori peringkat 1 (bisa null), `skor` bernilai 0 sampai 1 (bisa null).
 */
export async function pindaiFoto(file) {
  const galatFoto = validasiFoto(file);
  if (galatFoto) throw new AppError(galatFoto);

  try {
    if (PAKAI_MOCK) {
      await tunggu(1100);
      const warna = namaWarnaTerdekat(await rataRataWarna(file));
      return susunHasil(warna, simulasiKlasifikasi(file.name));
    }
    const form = new FormData();
    form.append('foto', file);
    const { data } = await api.post('/ai/classify', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    const hasil = data?.data ?? data;
    const rawTop =
      Array.isArray(hasil.top_kategori) && hasil.top_kategori.length > 0
        ? hasil.top_kategori
        : Array.isArray(hasil.top3) && hasil.top3.length > 0
          ? hasil.top3
          : [];
    const daftar =
      rawTop.length > 0
        ? rawTop
        : hasil.kategori
          ? [{ kategori: hasil.kategori, skor: hasil.skor ?? hasil.confidence }]
          : [];
    const perluReviewServer =
      typeof hasil.need_review === 'boolean'
        ? hasil.need_review
        : typeof hasil.needs_review === 'boolean'
          ? hasil.needs_review
          : hasil.low_confidence_fallback;
    return susunHasil(hasil.warna, daftar, perluReviewServer);
  } catch (error) {
    throw normalisasiGalat(
      error,
      teks('Pemindaian foto gagal. Isi kategori dan warna secara manual.', 'Photo scan failed. Please enter category and color manually.'),
    );
  }
}