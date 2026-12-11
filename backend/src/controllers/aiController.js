import { verifyAuthToken } from '../utils/authCrypto.js';
import { AppError } from '../utils/errors.js';
import { assertPrivacySafeObject } from '../utils/mutationValidation.js';

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function resolveOptionalOwnerFromHeader(authHeader, jwtSecret) {
  if (!authHeader || typeof authHeader !== 'string' || !jwtSecret) {
    return { userRole: 'customer', senderUsername: null };
  }
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return { userRole: 'customer', senderUsername: null };
  try {
    const decoded = verifyAuthToken(match[1].trim(), jwtSecret);
    const peran = String(decoded?.peran || '').toLowerCase();
    const isAdminOrOwner = !peran || peran.includes('pemilik') || peran.includes('owner') || peran.includes('admin');
    if (isAdminOrOwner) {
      return {
        userRole: 'owner',
        senderUsername: decoded.nama_lengkap || decoded.nama_pengguna || 'Owner',
      };
    }
  } catch {
    // Token tidak valid/kedaluwarsa -> jatuhkan secara aman sebagai customer publik
  }
  return { userRole: 'customer', senderUsername: null };
}

export function createAiController(repo, aiBridge, { jwtSecret = '' } = {}) {
  return {
    async classifyClothing(req, res) {
      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        throw new AppError(
          400,
          'File foto pakaian wajib diunggah (multipart/form-data dengan field "foto" atau "image").',
          'MISSING_IMAGE',
        );
      }

      if (file.mimetype && !ALLOWED_IMAGE_MIME.has(file.mimetype.toLowerCase())) {
        throw new AppError(
          400,
          'Format foto tidak didukung. Gunakan file JPEG, PNG, atau WebP.',
          'INVALID_IMAGE_TYPE',
        );
      }

      const categories = await repo.listCategories();
      const shouldUpload = req.query.upload === 'true' || req.body?.upload === 'true';

      const [prediction, uploadedUrl] = await Promise.all([
        aiBridge.classifyClothingImage({
          buffer: file.buffer,
          filename: file.originalname,
          mimetype: file.mimetype,
          categories,
        }),
        shouldUpload
          ? repo.uploadProductImage({
              buffer: file.buffer,
              filename: file.originalname,
              mimetype: file.mimetype,
            })
          : Promise.resolve(null),
      ]);

      res.status(200).json({
        success: true,
        message: prediction.low_confidence_fallback
          ? 'Tingkat keyakinan deteksi rendah; silakan pilih kategori secara manual.'
          : 'Pemindaian kategori dan warna pakaian berhasil.',
        data: {
          ...prediction,
          ...(uploadedUrl ? { foto_url: uploadedUrl } : {}),
        },
      });
    },

    async chatAssistant(req, res) {
      const body = req.body || {};
      assertPrivacySafeObject(body);

      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        throw new AppError(400, 'Pesan pertanyaan (message) wajib diisi.', 'VALIDATION_ERROR');
      }
      if (message.length > 2000) {
        throw new AppError(400, 'Pesan maksimal 2000 karakter.', 'VALIDATION_ERROR');
      }

      const { userRole, senderUsername } = resolveOptionalOwnerFromHeader(
        req.headers?.authorization,
        jwtSecret,
      );

      const prodResult = await repo.listProducts({});
      const replyData = await aiBridge.chatWithAssistant({
        message,
        sessionId: body.session_id || 'web-default',
        history: body.history || [],
        imageBase64: body.image_base64 || null,
        products: prodResult.items,
        userRole,
        senderUsername,
      });

      res.status(200).json({
        success: true,
        message: 'Respons asisten berhasil dibuat.',
        data: replyData,
      });
    },
  };
}
