import Joi from 'joi';
import { AppError } from './errors.js';

export const ALLOWED_SIZES = ['S', 'M', 'L', 'XL', 'Semua Ukuran'];
export const DEFAULT_LOW_STOCK_THRESHOLD = 3;

const PRIVACY_BLOCKED_FIELDS = new Set([
  'harga',
  'harga_beli',
  'harga_modal',
  'harga_jual',
  'price',
  'cost',
  'margin',
  'laba',
  'profit',
  'omzet',
]);

/**
 * Menghitung label status stok berdasarkan ambang batas pengaturan toko.
 */
export function computeStockStatus(stokPcs, batasMenipis = DEFAULT_LOW_STOCK_THRESHOLD) {
  if (stokPcs <= 0) return 'Habis';
  if (stokPcs <= batasMenipis) return 'Menipis';
  return 'Tersedia';
}

function assertNoPrivacyFields(body) {
  const blockedFound = Object.keys(body).filter((key) =>
    PRIVACY_BLOCKED_FIELDS.has(key.trim().toLowerCase()),
  );
  if (blockedFound.length > 0) {
    throw new AppError(
      400,
      `Data harga/keuntungan tidak diperbolehkan sesuai privasi UMKM (${blockedFound.join(', ')}).`,
      'PRIVACY_POLICY_VIOLATION',
    );
  }
}

/**
 * Skema Joi untuk bilangan bulat positif (ID). Menerima integer >= 1 atau string digit murni.
 */
export const positiveIntIdSchema = Joi.alternatives().try(
  Joi.number().strict().integer().min(1),
  Joi.string()
    .strict()
    .trim()
    .pattern(/^[1-9]\d*$/)
    .custom((val) => Number.parseInt(val, 10)),
);

/**
 * Skema Joi untuk jumlah stok non-negatif (bilangan bulat >= 0, menolak huruf, desimal, & negatif).
 */
const nonNegativeStockSchema = Joi.alternatives().try(
  Joi.number().strict().integer().min(0),
  Joi.string()
    .strict()
    .trim()
    .pattern(/^\d+$/)
    .custom((val) => Number.parseInt(val, 10)),
);

const MAX_FOTO_URL_LENGTH = 2048;
const MAX_FOTO_DATA_URI_LENGTH = 1_500_000;
const IMAGE_DATA_URI_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

/**
 * Mengurai string data URI gambar (JPEG/PNG/WebP) menjadi Buffer untuk diunggah ke Storage.
 * Mengembalikan null bila nilai bukan data URI gambar.
 */
export function parseImageDataUri(fotoUrl) {
  if (typeof fotoUrl !== 'string') return null;
  const trimmed = fotoUrl.trim();
  const match = trimmed.match(IMAGE_DATA_URI_REGEX);
  if (!match) return null;
  const subtype = match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) return null;
  const mimetype = subtype === 'jpg' ? 'image/jpeg' : `image/${subtype}`;
  const ext = subtype === 'jpeg' ? 'jpg' : subtype;
  return { buffer, mimetype, ext };
}

function buildFotoUrlSchema() {
  return Joi.string()
    .strict()
    .trim()
    .allow('', null)
    .custom((val, helpers) => {
      if (val === '' || val === null) return null;
      if (/^data:/i.test(val)) {
        if (!IMAGE_DATA_URI_REGEX.test(val)) {
          return helpers.error('foto.invalidDataUri');
        }
        if (val.length > MAX_FOTO_DATA_URI_LENGTH) {
          return helpers.error('foto.dataUriTooLarge');
        }
        return val;
      }
      if (val.length > MAX_FOTO_URL_LENGTH) {
        return helpers.error('string.max', { limit: MAX_FOTO_URL_LENGTH });
      }
      return val;
    })
    .messages({
      'string.base': 'foto_url harus berupa teks.',
      'string.max': `foto_url maksimal ${MAX_FOTO_URL_LENGTH} karakter.`,
      'foto.invalidDataUri': 'Format foto produk tidak valid. Gunakan gambar JPG, PNG, atau WebP.',
      'foto.dataUriTooLarge': 'Ukuran foto produk terlalu besar. Perkecil ukuran foto lalu coba lagi.',
    });
}

function buildOptionalStringSchema(fieldLabel, maxLength) {
  return Joi.string()
    .strict()
    .trim()
    .allow('', null)
    .max(maxLength)
    .custom((val) => (val === '' || val === null ? null : val))
    .messages({
      'string.base': `${fieldLabel} harus berupa teks.`,
      'string.max': `${fieldLabel} maksimal ${maxLength} karakter.`,
    });
}

function buildRequiredStringSchema(fieldLabel, maxLength) {
  return Joi.string()
    .strict()
    .trim()
    .min(1)
    .max(maxLength)
    .required()
    .messages({
      'any.required': `${fieldLabel} wajib diisi dan tidak boleh kosong.`,
      'string.base': `${fieldLabel} wajib diisi dan tidak boleh kosong.`,
      'string.empty': `${fieldLabel} wajib diisi dan tidak boleh kosong.`,
      'string.min': `${fieldLabel} wajib diisi dan tidak boleh kosong.`,
      'string.max': `${fieldLabel} maksimal ${maxLength} karakter.`,
    });
}

const sizeSchema = Joi.string()
  .strict()
  .trim()
  .valid(...ALLOWED_SIZES)
  .messages({
    'any.required': `Ukuran tidak valid. Pilihan yang tersedia: ${ALLOWED_SIZES.join(', ')}.`,
    'any.only': `Ukuran tidak valid. Pilihan yang tersedia: ${ALLOWED_SIZES.join(', ')}.`,
    'string.base': `Ukuran tidak valid. Pilihan yang tersedia: ${ALLOWED_SIZES.join(', ')}.`,
  });

export const createProductSchema = Joi.object({
  category_id: positiveIntIdSchema.required().messages({
    'any.required': 'category_id harus berupa bilangan bulat positif.',
    'alternatives.match': 'category_id harus berupa bilangan bulat positif.',
    'alternatives.types': 'category_id harus berupa bilangan bulat positif.',
  }),
  nama_produk: buildRequiredStringSchema('Nama produk', 150),
  warna: buildRequiredStringSchema('Warna produk', 60),
  ukuran: sizeSchema.required(),
  stok_pcs: nonNegativeStockSchema.required().messages({
    'any.required': 'Jumlah stok (stok_pcs) wajib diisi.',
    'alternatives.match':
      'Jumlah stok (stok_pcs) harus berupa bilangan bulat minimal 0 (tidak boleh huruf, desimal, atau negatif).',
    'alternatives.types':
      'Jumlah stok (stok_pcs) harus berupa bilangan bulat minimal 0 (tidak boleh huruf, desimal, atau negatif).',
  }),
  foto_url: buildFotoUrlSchema().default(null),
  ai_detected_category: buildOptionalStringSchema('ai_detected_category', 80).default(null),
  ai_detected_color: buildOptionalStringSchema('ai_detected_color', 60).default(null),
});

export const updateProductSchema = Joi.object({
  category_id: positiveIntIdSchema.messages({
    'alternatives.match': 'category_id harus berupa bilangan bulat positif.',
    'alternatives.types': 'category_id harus berupa bilangan bulat positif.',
  }),
  nama_produk: Joi.string().strict().trim().min(1).max(150).messages({
    'string.base': 'Nama produk wajib diisi dan tidak boleh kosong.',
    'string.empty': 'Nama produk wajib diisi dan tidak boleh kosong.',
    'string.min': 'Nama produk wajib diisi dan tidak boleh kosong.',
    'string.max': 'Nama produk maksimal 150 karakter.',
  }),
  warna: Joi.string().strict().trim().min(1).max(60).messages({
    'string.base': 'Warna produk wajib diisi dan tidak boleh kosong.',
    'string.empty': 'Warna produk wajib diisi dan tidak boleh kosong.',
    'string.min': 'Warna produk wajib diisi dan tidak boleh kosong.',
    'string.max': 'Warna produk maksimal 60 karakter.',
  }),
  ukuran: sizeSchema,
  stok_pcs: nonNegativeStockSchema.messages({
    'alternatives.match':
      'Jumlah stok (stok_pcs) harus berupa bilangan bulat minimal 0 (tidak boleh huruf, desimal, atau negatif).',
    'alternatives.types':
      'Jumlah stok (stok_pcs) harus berupa bilangan bulat minimal 0 (tidak boleh huruf, desimal, atau negatif).',
  }),
  foto_url: buildFotoUrlSchema(),
  ai_detected_category: buildOptionalStringSchema('ai_detected_category', 80),
  ai_detected_color: buildOptionalStringSchema('ai_detected_color', 60),
})
  .min(1)
  .messages({
    'object.min': 'Minimal satu field produk harus dikirim untuk diperbarui.',
  });

export function parsePositiveIntId(rawId, fieldName = 'id') {
  const { error, value } = positiveIntIdSchema.required().validate(rawId);
  if (error) {
    throw new AppError(400, `${fieldName} harus berupa bilangan bulat positif.`, 'INVALID_ID');
  }
  return value;
}

function mapJoiError(error, defaultCode = 'VALIDATION_ERROR') {
  const detail = error.details?.[0];
  if (!detail) {
    return new AppError(400, 'Input tidak valid.', defaultCode);
  }
  if (detail.type === 'object.min') {
    return new AppError(400, detail.message, 'EMPTY_UPDATE');
  }
  if (detail.path?.[0] === 'category_id') {
    return new AppError(400, detail.message, 'INVALID_ID');
  }
  return new AppError(400, detail.message, defaultCode);
}

/**
 * Memvalidasi payload pembuatan produk baru (POST /api/products) menggunakan Joi Schema Validation.
 */
export function validateCreateProductPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Payload JSON tidak valid.', 'INVALID_PAYLOAD');
  }

  assertNoPrivacyFields(body);

  if (body.stok_pcs === undefined || body.stok_pcs === null || body.stok_pcs === '') {
    throw new AppError(400, 'Jumlah stok (stok_pcs) wajib diisi.', 'VALIDATION_ERROR');
  }

  const { error, value } = createProductSchema.validate(body, {
    abortEarly: true,
    stripUnknown: true,
  });
  if (error) {
    throw mapJoiError(error);
  }

  return {
    category_id: value.category_id,
    nama_produk: value.nama_produk,
    warna: value.warna,
    ukuran: value.ukuran,
    stok_pcs: value.stok_pcs,
    foto_url: value.foto_url || null,
    ai_detected_category: value.ai_detected_category || null,
    ai_detected_color: value.ai_detected_color || null,
  };
}

/**
 * Memvalidasi payload pembaruan produk (PUT/PATCH /api/products/:id) menggunakan Joi Schema Validation.
 */
export function validateUpdateProductPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Payload JSON tidak valid.', 'INVALID_PAYLOAD');
  }

  assertNoPrivacyFields(body);

  if (body.stok_pcs === null || body.stok_pcs === '') {
    throw new AppError(400, 'Jumlah stok (stok_pcs) wajib diisi.', 'VALIDATION_ERROR');
  }

  const { error, value } = updateProductSchema.validate(body, {
    abortEarly: true,
    stripUnknown: true,
  });
  if (error) {
    throw mapJoiError(error);
  }

  if (value.foto_url === '') value.foto_url = null;
  if (value.ai_detected_category === '') value.ai_detected_category = null;
  if (value.ai_detected_color === '') value.ai_detected_color = null;

  return value;
}
