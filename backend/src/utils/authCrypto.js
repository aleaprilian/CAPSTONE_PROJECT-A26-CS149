import crypto from 'node:crypto';
import { AppError } from './errors.js';

const SCRYPT_PREFIX = 'scrypt$';

export function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(email, code, secret = 'royalstore-otp-secret') {
  const payload = `${String(email || '').trim().toLowerCase()}:${String(code || '').trim()}`;
  return crypto.createHmac('sha256', String(secret)).update(payload).digest('hex');
}

export function verifyOtpHash(email, code, storedHash, secret = 'royalstore-otp-secret') {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const expected = hashOtpCode(email, code, secret);
  const actualBuf = Buffer.from(expected, 'utf-8');
  const storedBuf = Buffer.from(storedHash, 'utf-8');
  return actualBuf.length === storedBuf.length && crypto.timingSafeEqual(actualBuf, storedBuf);
}

export function verifyPassword(plainPassword, storedHash, fallbackDefaultPassword = null) {
  if (!storedHash || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.slice(SCRYPT_PREFIX.length).split('$');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    const actual = crypto.scryptSync(String(plainPassword), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  }

  // Mendukung placeholder seed awal pada database/supabase_schema.sql
  if (storedHash.includes('placeholderHash') && fallbackDefaultPassword !== null) {
    return String(plainPassword) === String(fallbackDefaultPassword);
  }

  return false;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
}

export function signAuthToken(payload, secret, expiresInSeconds = 60 * 60 * 24 * 7) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: nowSec,
      exp: nowSec + expiresInSeconds,
    }),
  );
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${signature}`;
}

export function verifyAuthToken(token, secret) {
  if (!token || typeof token !== 'string') {
    throw new AppError(401, 'Token autentikasi tidak ditemukan.', 'UNAUTHORIZED');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError(401, 'Format token tidak valid.', 'UNAUTHORIZED');
  }
  const [header, body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError(401, 'Tanda tangan token tidak valid.', 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = JSON.parse(base64UrlDecode(body));
  } catch {
    throw new AppError(401, 'Isi token rusak.', 'UNAUTHORIZED');
  }

  if (decoded.exp && Math.floor(Date.now() / 1000) > decoded.exp) {
    throw new AppError(401, 'Sesi berakhir. Silakan masuk kembali.', 'TOKEN_EXPIRED');
  }
  return decoded;
}
