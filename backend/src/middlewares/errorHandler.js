import { AppError } from '../utils/errors.js';

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res, next) {
  next(new AppError(404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Format JSON pada request body tidak valid.',
      error: {
        code: 'INVALID_JSON',
        message: 'Format JSON pada request body tidak valid.',
      },
    });
  }

  if (err?.name === 'MulterError') {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran foto melebihi batas maksimal 10 MB.'
        : `Gagal membaca unggahan foto (${err.message}).`;
    return res.status(400).json({
      success: false,
      message: msg,
      error: {
        code: 'INVALID_UPLOAD',
        message: msg,
      },
    });
  }

  const SAFE_PUBLIC_5XX_CODES = new Set([
    'EMAIL_NOT_CONFIGURED',
    'EMAIL_SEND_FAILED',
    'SCHEMA_MIGRATION_REQUIRED',
  ]);
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR');
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production' && !SAFE_PUBLIC_5XX_CODES.has(code)
      ? 'Terjadi kesalahan pada server.'
      : err.message || 'Terjadi kesalahan.';

  return res.status(statusCode).json({
    success: false,
    message,
    ...(err.fieldErrors ? { errors: err.fieldErrors } : {}),
    error: {
      code,
      message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}
