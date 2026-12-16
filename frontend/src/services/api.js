import axios from 'axios';
import { ambilToken, hapusSesi } from './authStorage.js';
import { teks } from '../i18n/store.js';

// Instance Axios tunggal untuk seluruh pemanggilan REST API.
// Alamat dasar diatur lewat VITE_API_BASE_URL (lihat .env.example).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = ambilToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const reqUrl = String(error.config?.url || '');
    const isCredentialCheck =
      reqUrl.includes('/auth/login') || reqUrl.includes('/profile/password');
    if (error.response?.status === 401 && !isCredentialCheck) hapusSesi();
    return Promise.reject(error);
  },
);

/** Galat aplikasi dengan pesan yang aman ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(message, { status = 0, fieldErrors = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** Mengubah galat Axios/Error apa pun menjadi AppError sesuai bahasa aktif. */
export function normalisasiGalat(error, pesanCadangan) {
  const fallback = pesanCadangan ?? teks('Terjadi kesalahan. Coba lagi.', 'Something went wrong. Please try again.');
  if (error instanceof AppError) return error;
  if (error?.code === 'ECONNABORTED') {
    return new AppError(
      teks(
        'Server terlalu lama merespons. Periksa koneksi internet lalu coba lagi.',
        'Server took too long to respond. Please check your connection and try again.',
      ),
    );
  }
  if (error?.response) {
    const { status, data } = error.response;
    const errorCode = typeof data?.error === 'object' ? data?.error?.code : null;
    const pesan =
      data?.message || (typeof data?.error === 'string' ? data.error : data?.error?.message);
    const reqUrl = String(error.config?.url || '');

    const pesanKode = {
      EMAIL_NOT_FOUND: teks(
        'Email tidak terdaftar sebagai akun admin Royal Thrift Store.',
        'Email is not registered as a Royal Thrift Store admin account.',
      ),
      INVALID_OTP: teks(
        'Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.',
        'Incorrect verification code. Please check your email and try again.',
      ),
      OTP_EXPIRED: teks(
        'Kode verifikasi sudah kedaluwarsa atau sudah digunakan. Silakan kirim ulang kode baru.',
        'Verification code has expired or was already used. Please request a new code.',
      ),
      EMAIL_NOT_CONFIGURED: teks(
        'Layanan email OTP belum dikonfigurasi di server. Atur SMTP_USER dan SMTP_PASS di pengaturan server.',
        'OTP email service is not configured on the server yet. Configure SMTP_USER and SMTP_PASS in server settings.',
      ),
      EMAIL_SEND_FAILED: teks(
        'Gagal mengirim kode verifikasi ke email. Periksa konfigurasi SMTP atau coba lagi beberapa saat.',
        'Failed to send the verification code email. Check SMTP settings or try again shortly.',
      ),
      DUPLICATE_EMAIL: teks(
        'Alamat email tersebut sudah digunakan oleh akun lain.',
        'That email address is already used by another account.',
      ),
      DUPLICATE_USERNAME: teks(
        'Nama pengguna tersebut sudah digunakan oleh akun lain.',
        'That username is already taken by another account.',
      ),
      SAME_PASSWORD: teks(
        'Kata sandi baru harus berbeda dari kata sandi sebelumnya.',
        'New password must differ from the previous password.',
      ),
      WRONG_CURRENT_PASSWORD: teks(
        'Kata sandi saat ini salah. Periksa lalu coba lagi.',
        'Current password is incorrect. Please check and try again.',
      ),
      MUTATION_NOT_FOUND: teks(
        'Transaksi tidak ditemukan. Mungkin sudah dihapus.',
        'Transaction not found. It may have already been deleted.',
      ),
      OUT_OF_STOCK: teks(
        'Stok habis (0 pcs). Penjualan tidak dapat disimpan untuk mencegah stok minus.',
        'Out of stock (0 pcs). Sale cannot be saved to prevent negative stock.',
      ),
    };

    if (errorCode && pesanKode[errorCode]) {
      return new AppError(pesanKode[errorCode], { status, fieldErrors: data?.errors ?? null });
    }
    if (errorCode === 'SCHEMA_MIGRATION_REQUIRED' && pesan) {
      return new AppError(pesan, { status });
    }

    if (status === 401) {
      if (reqUrl.includes('/auth/login')) {
        return new AppError(
          pesan || teks('Nama pengguna atau kata sandi salah. Periksa lalu coba lagi.', 'Incorrect username or password. Please check and try again.'),
          { status },
        );
      }
      if (reqUrl.includes('/profile/password')) {
        return new AppError(
          pesan || teks('Kata sandi saat ini salah. Periksa lalu coba lagi.', 'Current password is incorrect. Please check and try again.'),
          { status },
        );
      }
      return new AppError(teks('Sesi berakhir. Silakan masuk kembali.', 'Session expired. Please sign in again.'), { status });
    }
    if (status >= 500) {
      return new AppError(
        teks('Server sedang bermasalah. Coba lagi beberapa saat lagi.', 'Server is experiencing an issue. Please try again shortly.'),
        { status },
      );
    }
    return new AppError(pesan || fallback, { status, fieldErrors: data?.errors ?? null });
  }
  if (error?.request) {
    return new AppError(
      teks('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'Unable to connect to the server. Please check your internet connection.'),
    );
  }
  return new AppError(error?.message || fallback);
}

export default api;
