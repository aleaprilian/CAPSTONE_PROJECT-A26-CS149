import Joi from 'joi';
import { AppError } from './errors.js';
import { ALLOWED_SIZES, positiveIntIdSchema } from './productValidation.js';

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

const positiveQtySchema = Joi.alternatives().try(
  Joi.number().strict().integer().min(1),
  Joi.string()
    .strict()
    .trim()
    .pattern(/^[1-9]\d*$/)
    .custom((v) => Number.parseInt(v, 10)),
);

const boundedThresholdSchema = Joi.alternatives().try(
  Joi.number().strict().integer().min(0).max(1000),
  Joi.string()
    .strict()
    .trim()
    .pattern(/^\d+$/)
    .custom((v, helpers) => {
      const n = Number.parseInt(v, 10);
      if (n < 0 || n > 1000) return helpers.error('number.max');
      return n;
    }),
);

export const salePayloadSchema = Joi.object({
  product_id: positiveIntIdSchema.required().messages({
    'any.required': 'product_id harus berupa bilangan bulat positif.',
    'alternatives.match': 'product_id harus berupa bilangan bulat positif.',
    'alternatives.types': 'product_id harus berupa bilangan bulat positif.',
  }),
  jumlah: positiveQtySchema.required().messages({
    'any.required': 'Jumlah terjual wajib diisi.',
    'alternatives.match': 'Jumlah terjual harus berupa bilangan bulat minimal 1.',
    'alternatives.types': 'Jumlah terjual harus berupa bilangan bulat minimal 1.',
  }),
  kanal: Joi.string()
    .trim()
    .min(1)
    .max(40)
    .custom((val, helpers) => {
      if (/^stok\s*baru$/i.test(val)) return helpers.error('any.invalid');
      return val;
    })
    .default('Toko Offline')
    .messages({
      'any.invalid': 'Kanal "Stok baru" hanya untuk mutasi stok masuk.',
      'string.empty': 'Kanal penjualan wajib diisi.',
      'string.max': 'Nama kanal penjualan maksimal 40 karakter.',
      'string.base': 'Kanal penjualan harus berupa teks.',
    }),
  catatan: Joi.string()
    .trim()
    .allow('', null)
    .optional()
    .custom((val) => {
      if (val === undefined || val === null || val === '') return null;
      return val.slice(0, 300);
    }),
  waktu_transaksi: Joi.string().trim().allow('', null).optional().default(null),
});

export const restockPayloadSchema = Joi.object({
  product_id: positiveIntIdSchema.required().messages({
    'any.required': 'product_id harus berupa bilangan bulat positif.',
    'alternatives.match': 'product_id harus berupa bilangan bulat positif.',
    'alternatives.types': 'product_id harus berupa bilangan bulat positif.',
  }),
  jumlah: positiveQtySchema.required().messages({
    'any.required': 'Jumlah stok masuk wajib diisi.',
    'alternatives.match': 'Jumlah stok masuk harus berupa bilangan bulat minimal 1.',
    'alternatives.types': 'Jumlah stok masuk harus berupa bilangan bulat minimal 1.',
  }),
  kanal: Joi.string()
    .trim()
    .valid(...ALLOWED_RESTOCK_CHANNELS)
    .default('Stok baru')
    .messages({
      'any.only': `Kanal stok masuk tidak valid. Pilihan: ${ALLOWED_RESTOCK_CHANNELS.join(', ')}.`,
      'string.base': `Kanal stok masuk tidak valid. Pilihan: ${ALLOWED_RESTOCK_CHANNELS.join(', ')}.`,
    }),
  catatan: Joi.string()
    .trim()
    .allow('', null)
    .optional()
    .custom((val) => {
      if (val === undefined || val === null || val === '') return null;
      return val.slice(0, 300);
    }),
});

export const settingsPayloadSchema = Joi.object({
  batas_stok_menipis: boundedThresholdSchema.messages({
    'alternatives.match': 'Batas stok menipis harus berupa bilangan bulat antara 0 sampai 1000.',
    'alternatives.types': 'Batas stok menipis harus berupa bilangan bulat antara 0 sampai 1000.',
    'number.max': 'Batas stok menipis harus berupa bilangan bulat antara 0 sampai 1000.',
  }),
  notifikasi_aplikasi: Joi.boolean(),
  pengingat_mingguan: Joi.boolean(),
  hari_pengingat: Joi.string()
    .strict()
    .trim()
    .valid(...ALLOWED_DAYS)
    .messages({
      'any.only': 'Hari pengingat tidak valid.',
      'string.base': 'Hari pengingat tidak valid.',
    }),
  jam_pengingat: Joi.string()
    .strict()
    .trim()
    .pattern(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
    .messages({
      'string.pattern.base': 'Format jam pengingat harus HH:MM (00:00 - 23:59).',
      'string.base': 'Format jam pengingat harus HH:MM (00:00 - 23:59).',
    }),
  bahasa: Joi.string().trim().lowercase().valid('id', 'en').messages({
    'any.only': 'Bahasa harus id atau en.',
  }),
  tema: Joi.string()
    .trim()
    .lowercase()
    .valid('terang', 'light', 'gelap', 'dark')
    .messages({
      'any.only': 'Tema tidak valid.',
    }),
});

export const analyticsQuerySchema = Joi.object({
  kategori: Joi.string().trim().max(80).allow('', null).optional(),
  kanal: Joi.string()
    .trim()
    .valid(...ALLOWED_SALE_CHANNELS, 'Semua', '')
    .allow(null)
    .optional(),
  ukuran: Joi.string()
    .trim()
    .valid(...ALLOWED_SIZES, 'Semua', '')
    .allow(null)
    .optional(),
});

export function parsePositiveQuantity(rawValue, label = 'Jumlah unit') {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    throw new AppError(400, `${label} wajib diisi.`, 'VALIDATION_ERROR');
  }
  const { error, value } = positiveQtySchema.required().validate(rawValue);
  if (error) {
    throw new AppError(400, `${label} harus berupa bilangan bulat minimal 1.`, 'VALIDATION_ERROR');
  }
  return value;
}

export function validateSalePayload(body) {
  assertPrivacySafeObject(body);
  const rawJumlah = body.jumlah ?? body.qty;
  if (rawJumlah === undefined || rawJumlah === null || rawJumlah === '') {
    throw new AppError(400, 'Jumlah terjual wajib diisi.', 'VALIDATION_ERROR');
  }

  const inputKanal = typeof body.kanal === 'string' ? body.kanal.trim() : 'Toko Offline';
  const normalizedKanal = /^(toko\s*)?offline$/i.test(inputKanal) ? 'Toko Offline' : inputKanal;

  const candidate = {
    product_id: body.product_id ?? body.produk_id,
    jumlah: rawJumlah,
    kanal: normalizedKanal,
    catatan: body.catatan !== undefined && body.catatan !== null ? String(body.catatan) : null,
    waktu_transaksi: body.waktu_transaksi || null,
  };

  const { error, value } = salePayloadSchema.validate(candidate, {
    abortEarly: true,
    stripUnknown: true,
  });
  if (error) {
    const detail = error.details?.[0];
    const code = detail?.path?.[0] === 'product_id' ? 'INVALID_ID' : 'VALIDATION_ERROR';
    throw new AppError(400, detail?.message || 'Payload penjualan tidak valid.', code);
  }

  return {
    product_id: value.product_id,
    jumlah: value.jumlah,
    kanal: value.kanal,
    catatan: value.catatan ? String(value.catatan).trim().slice(0, 300) || null : null,
    waktu_transaksi: value.waktu_transaksi || null,
  };
}

export function validateRestockPayload(body) {
  assertPrivacySafeObject(body);
  const rawJumlah = body.jumlah ?? body.qty;
  if (rawJumlah === undefined || rawJumlah === null || rawJumlah === '') {
    throw new AppError(400, 'Jumlah stok masuk wajib diisi.', 'VALIDATION_ERROR');
  }

  const candidate = {
    product_id: body.product_id ?? body.produk_id,
    jumlah: rawJumlah,
    kanal: typeof body.kanal === 'string' ? body.kanal.trim() : 'Stok baru',
    catatan: body.catatan !== undefined && body.catatan !== null ? String(body.catatan) : null,
  };

  const { error, value } = restockPayloadSchema.validate(candidate, {
    abortEarly: true,
    stripUnknown: true,
  });
  if (error) {
    const detail = error.details?.[0];
    const code = detail?.path?.[0] === 'product_id' ? 'INVALID_ID' : 'VALIDATION_ERROR';
    throw new AppError(400, detail?.message || 'Payload stok masuk tidak valid.', code);
  }

  return {
    product_id: value.product_id,
    jumlah: value.jumlah,
    kanal: value.kanal,
    catatan: value.catatan ? String(value.catatan).trim().slice(0, 300) || null : null,
  };
}

export function validateSettingsPayload(body) {
  assertPrivacySafeObject(body);
  const candidate = {};

  const rawBatas = body.batas_stok_menipis ?? body.batas_menipis ?? body.batasMenipis;
  if (rawBatas !== undefined) candidate.batas_stok_menipis = rawBatas;

  const rawNotif = body.notifikasi_aplikasi ?? body.notifikasiAplikasi;
  if (rawNotif !== undefined) candidate.notifikasi_aplikasi = Boolean(rawNotif);

  const rawPengingat =
    body.pengingat_mingguan ?? body.pengingat_restock ?? body.pengingatRestock;
  if (rawPengingat !== undefined) candidate.pengingat_mingguan = Boolean(rawPengingat);

  const rawHari = body.hari_pengingat ?? body.hariPengingat;
  if (rawHari !== undefined) candidate.hari_pengingat = rawHari;

  const rawJam = body.jam_pengingat ?? body.jamPengingat;
  if (rawJam !== undefined) candidate.jam_pengingat = rawJam;

  if (body.bahasa !== undefined) candidate.bahasa = String(body.bahasa);
  if (body.tema !== undefined) candidate.tema = String(body.tema);

  const { error, value } = settingsPayloadSchema.validate(candidate, {
    abortEarly: true,
    stripUnknown: true,
  });
  if (error) {
    throw new AppError(400, error.details?.[0]?.message || 'Pengaturan tidak valid.', 'VALIDATION_ERROR');
  }
  if (value.tema !== undefined) {
    value.tema = value.tema === 'terang' || value.tema === 'light' ? 'light' : 'dark';
  }
  return value;
}

export function validateAnalyticsQuery(query = {}, activeChannels = []) {
  const allowedChannels = [
    ...new Set([
      ...ALLOWED_SALE_CHANNELS,
      ...(Array.isArray(activeChannels) ? activeChannels : []),
    ]),
  ];
  const dynamicSchema = analyticsQuerySchema.keys({
    kanal: Joi.string()
      .trim()
      .custom((val, helpers) => {
        if (!val || val.toLowerCase() === 'semua') return val;
        const matched = allowedChannels.find((c) => c.toLowerCase() === val.toLowerCase());
        if (!matched) return helpers.error('any.only');
        return matched;
      })
      .allow(null, '')
      .optional(),
  });

  const { error, value } = dynamicSchema.validate(
    {
      kategori: query.kategori,
      kanal: query.kanal,
      ukuran: query.ukuran,
    },
    { abortEarly: true, stripUnknown: true },
  );
  if (error) {
    throw new AppError(400, 'Filter analitik tidak valid.', 'VALIDATION_ERROR');
  }
  const clean = (v) => (!v || v.toLowerCase() === 'semua' ? null : v);
  return {
    kategori: clean(value.kategori),
    kanal: clean(value.kanal),
    ukuran: clean(value.ukuran),
  };
}
