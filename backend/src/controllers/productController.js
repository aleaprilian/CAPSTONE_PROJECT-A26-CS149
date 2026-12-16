import {
  parseImageDataUri,
  parsePositiveIntId,
  validateCreateProductPayload,
  validateUpdateProductPayload,
} from '../utils/productValidation.js';

/**
 * Jika foto_url berupa data URI base64 dari browser, unggah otomatis ke storage
 * (mis. Supabase Storage) agar database menyimpan URL publik ringkas.
 * Bila upload storage gagal atau tidak tersedia, tetap simpan data URI terkompresi sebagai fallback aman.
 */
async function resolveProductPhotoUrl(repo, fotoUrl) {
  if (!fotoUrl || typeof fotoUrl !== 'string') return fotoUrl;
  const parsed = parseImageDataUri(fotoUrl);
  if (!parsed || typeof repo.uploadProductImage !== 'function') {
    return fotoUrl;
  }
  try {
    const uploadedUrl = await repo.uploadProductImage({
      buffer: parsed.buffer,
      filename: `product.${parsed.ext}`,
      mimetype: parsed.mimetype,
    });
    return uploadedUrl || fotoUrl;
  } catch {
    return fotoUrl;
  }
}

export function createProductController(repo, aiBridge = null) {
  return {
    async listProducts(req, res) {
      const result = await repo.listProducts(req.query);
      res.status(200).json({
        success: true,
        data: result.items,
        meta: result.meta,
      });
    },

    async getProductById(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID produk');
      const product = await repo.getProductById(id);
      res.status(200).json({
        success: true,
        data: product,
      });
    },

    async createProduct(req, res) {
      const payload = validateCreateProductPayload(req.body);
      if (payload.foto_url) {
        payload.foto_url = await resolveProductPhotoUrl(repo, payload.foto_url);
      }
      const created = await repo.createProduct(payload);
      aiBridge?.notifyStockSync({ event: 'PRODUCT_UPSERTED', product: created });
      res.status(201).json({
        success: true,
        message: 'Produk berhasil ditambahkan.',
        data: created,
      });
    },

    async updateProduct(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID produk');
      const updates = validateUpdateProductPayload(req.body);
      if (updates.foto_url) {
        updates.foto_url = await resolveProductPhotoUrl(repo, updates.foto_url);
      }
      const updated = await repo.updateProduct(id, updates);
      aiBridge?.notifyStockSync({ event: 'PRODUCT_UPSERTED', product: updated });
      res.status(200).json({
        success: true,
        message: 'Produk berhasil diperbarui.',
        data: updated,
      });
    },

    async deleteProduct(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID produk');
      const deleted = await repo.deleteProduct(id);
      aiBridge?.notifyStockSync({ event: 'PRODUCT_DELETED', product_id: deleted.id });
      res.status(200).json({
        success: true,
        message: `Produk "${deleted.nama_produk}" berhasil dihapus.`,
        data: deleted,
      });
    },
  };
}
