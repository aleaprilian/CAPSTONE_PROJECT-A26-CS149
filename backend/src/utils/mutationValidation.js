import { AppError } from './errors.js';
import { parsePositiveIntId } from './productValidation.js';

export const ALLOWED_SALE_CHANNELS = ['Toko Offline', 'WhatsApp', 'Instagram'];
export const ALLOWED_RESTOCK_CHANNELS = ['Stok baru', 'Penyesuaian'];
export const ALLOWED_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const PRIVACY_BLOCKED_REGEX =
  /^(harga|harga_beli|harga_modal|harga_jual|price|cost|margin|laba|profit|omzet|nominal|total_rupiah|nama_pelanggan|no_hp_pembeli|alamat_pembeli)$/i;

export function assertPrivacySafeObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Payload JSON tidak valid.', 'INVALID_PAYLOAD');
  }
  const blocked = Object.keys(body).filter((k) => PRIVACY_BLOCKED_REGEX.test(k.trim()));
  if (blocked.length > 0) {
    throw new AppError(
      400,
      `Data harga/keuntungan/identitas pelanggan dilarang sesuai kebijakan privasi UMKM (${blocked.join(', ')}).`,
      'PRIVACY_POLICY_VIOLATION',
    );
  }
}

export function parsePositiveQuantity(rawValue, label = 'Jumlah unit') {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    throw new AppError(400, `${label} wajib diisi.`, 'VALIDATION_ERROR');
  }
  let parsed;
  if (typeof rawValue === 'number') {
    parsed = rawValue;
  } else if (typeof rawValue === 'string' && /^\d+$/.test(rawValue.trim())) {
    parsed = Number.parseInt(rawValue.trim(), 10);
  } else {
    throw new AppError(
      400,
      `${label} harus berupa bilangan bulat minimal 1.`,
      'VALIDATION_ERROR',
    );
  }
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(
      400,
      `${label} harus berupa bilangan bulat minimal 1.`,
      'VALIDATION_ERROR',
    );
  }
  return parsed;
}

export function validateSalePayload(body) {
  assertPrivacySafeObject(body);
  const productId = parsePositiveIntId(body.product_id ?? body.produk_id, 'product_id');
  const jumlah = parsePositiveQuantity(body.jumlah ?? body.qty, 'Jumlah terjual');
  const inputKanal = typeof body.kanal === 'string' ? body.kanal.trim() : 'Toko Offline';
  const rawKanal = /^(toko\s*)?offline$/i.test(inputKanal) ? 'Toko Offline' : inputKanal;

  if (!ALLOWED_SALE_CHANNELS.includes(rawKanal)) {
    throw new AppError(
      400,
      `Kanal penjualan tidak valid. Pilihan: ${ALLOWED_SALE_CHANNELS.join(', ')}.`,
      'VALIDATION_ERROR',
    );
  }

  let catatan = null;
  if (body.catatan !== undefined && body.catatan !== null && String(body.catatan).trim() !== '') {
    catatan = String(body.catatan).trim().slice(0, 300);
  }

  return {
    product_id: productId,
    jumlah,
    kanal: rawKanal,
    catatan,
    waktu_transaksi: body.waktu_transaksi || null,
  };
}

export function validateRestockPayload(body) {
  assertPrivacySafeObject(body);
  const productId = parsePositiveIntId(body.product_id ?? body.produk_id, 'product_id');
  const jumlah = parsePositiveQuantity(body.jumlah ?? body.qty, 'Jumlah stok masuk');
  const rawKanal = typeof body.kanal === 'string' ? body.kanal.trim() : 'Stok baru';

  if (!ALLOWED_RESTOCK_CHANNELS.includes(rawKanal)) {
    throw new AppError(
      400,
      `Kanal stok masuk tidak valid. Pilihan: ${ALLOWED_RESTOCK_CHANNELS.join(', ')}.`,
      'VALIDATION_ERROR',
    );
  }

  let catatan = null;
  if (body.catatan !== undefined && body.catatan !== null && String(body.catatan).trim() !== '') {
    catatan = String(body.catatan).trim().slice(0, 300);
  }

  return {
    product_id: productId,
    jumlah,
    kanal: rawKanal,
    catatan,
  };
}

export function validateSettingsPayload(body) {
  assertPrivacySafeObject(body);
  const updates = {};

  const rawBatas = body.batas_stok_menipis ?? body.batas_menipis ?? body.batasMenipis;
  if (rawBatas !== undefined) {
    const parsed =
      typeof rawBatas === 'number'
        ? rawBatas
        : typeof rawBatas === 'string' && /^\d+$/.test(rawBatas.trim())
          ? Number.parseInt(rawBatas.trim(), 10)
          : NaN;
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1000) {
      throw new AppError(
        400,
        'Batas stok menipis harus berupa bilangan bulat antara 0 sampai 1000.',
        'VALIDATION_ERROR',
      );
    }
    updates.batas_stok_menipis = parsed;
  }

  const rawNotif = body.notifikasi_aplikasi ?? body.notifikasiAplikasi;
  if (rawNotif !== undefined) {
    updates.notifikasi_aplikasi = Boolean(rawNotif);
  }

  const rawPengingat =
    body.pengingat_mingguan ?? body.pengingat_restock ?? body.pengingatRestock;
  if (rawPengingat !== undefined) {
    updates.pengingat_mingguan = Boolean(rawPengingat);
  }

  const rawHari = body.hari_pengingat ?? body.hariPengingat;
  if (rawHari !== undefined) {
    if (typeof rawHari !== 'string' || !ALLOWED_DAYS.includes(rawHari.trim())) {
      throw new AppError(400, 'Hari pengingat tidak valid.', 'VALIDATION_ERROR');
    }
    updates.hari_pengingat = rawHari.trim();
  }

  const rawJam = body.jam_pengingat ?? body.jamPengingat;
  if (rawJam !== undefined) {
    if (typeof rawJam !== 'string' || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(rawJam.trim())) {
      throw new AppError(400, 'Format jam pengingat harus HH:MM (00:00 - 23:59).', 'VALIDATION_ERROR');
    }
    updates.jam_pengingat = rawJam.trim();
  }

  if (body.bahasa !== undefined) {
    const b = String(body.bahasa).trim().toLowerCase();
    if (!['id', 'en'].includes(b)) {
      throw new AppError(400, 'Bahasa harus id atau en.', 'VALIDATION_ERROR');
    }
    updates.bahasa = b;
  }

  if (body.tema !== undefined) {
    const t = String(body.tema).trim().toLowerCase();
    if (t === 'terang' || t === 'light') updates.tema = 'light';
    else if (t === 'gelap' || t === 'dark') updates.tema = 'dark';
    else throw new AppError(400, 'Tema tidak valid.', 'VALIDATION_ERROR');
  }

  return updates;
}
