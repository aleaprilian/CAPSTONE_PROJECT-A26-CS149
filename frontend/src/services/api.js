import axios from 'axios';
import { ambilToken, hapusSesi } from './authStorage.js';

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
    if (error.response?.status === 401) hapusSesi();
    return Promise.reject(error);
  },
);

/** Galat aplikasi dengan pesan berbahasa Indonesia yang aman ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(message, { status = 0, fieldErrors = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** Mengubah galat Axios/Error apa pun menjadi AppError berbahasa Indonesia. */
export function normalisasiGalat(error, pesanCadangan = 'Terjadi kesalahan. Coba lagi.') {
  if (error instanceof AppError) return error;
  if (error?.code === 'ECONNABORTED') {
    return new AppError('Server terlalu lama merespons. Periksa koneksi internet lalu coba lagi.');
  }
  if (error?.response) {
    const { status, data } = error.response;
    const pesan = data?.message || data?.error;
    if (status === 401) return new AppError('Sesi berakhir. Silakan masuk kembali.', { status });
    if (status >= 500) return new AppError('Server sedang bermasalah. Coba lagi beberapa saat lagi.', { status });
    return new AppError(pesan || pesanCadangan, { status, fieldErrors: data?.errors ?? null });
  }
  if (error?.request) {
    return new AppError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  return new AppError(error?.message || pesanCadangan);
}

export default api;