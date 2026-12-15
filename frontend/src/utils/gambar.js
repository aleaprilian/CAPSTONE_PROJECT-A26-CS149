import { teks } from '../i18n/store.js';

const TIPE_DIIZINKAN = ['image/jpeg', 'image/png'];
const UKURAN_MAKS_BYTE = 5 * 1024 * 1024;

/** Mengembalikan pesan galat untuk file foto, atau '' jika valid. */
export function validasiFoto(file) {
  if (!file) return teks('Pilih foto pakaian terlebih dahulu.', 'Please select a clothing photo first.');
  if (!TIPE_DIIZINKAN.includes(file.type)) return teks('Format foto harus JPG atau PNG.', 'Photo format must be JPG or PNG.');
  if (file.size > UKURAN_MAKS_BYTE) return teks('Ukuran foto maksimal 5 MB.', 'Maximum photo size is 5 MB.');
  return '';
}

function muatGambar(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(teks('Foto tidak dapat dibaca. Coba pilih foto lain.', 'Photo could not be read. Please choose another image.')));
    };
    img.src = url;
  });
}

/** Memperkecil foto agar ringan disimpan (data URL JPEG, sisi terpanjang maks 640 px). */
export async function perkecilFoto(file, sisiMaks = 640) {
  const img = await muatGambar(file);
  const skala = Math.min(1, sisiMaks / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * skala);
  canvas.height = Math.round(img.height * skala);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

/** Mengambil rata-rata warna bagian tengah foto (area 40%) sebagai [r, g, b]. */
export async function rataRataWarna(file) {
  const img = await muatGambar(file);
  const ukuran = 32;
  const canvas = document.createElement('canvas');
  canvas.width = ukuran;
  canvas.height = ukuran;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const sx = img.width * 0.3;
  const sy = img.height * 0.3;
  ctx.drawImage(img, sx, sy, img.width * 0.4, img.height * 0.4, 0, 0, ukuran, ukuran);
  const { data } = ctx.getImageData(0, 0, ukuran, ukuran);
  let r = 0;
  let g = 0;
  let b = 0;
  const jumlah = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return [r / jumlah, g / jumlah, b / jumlah];
}