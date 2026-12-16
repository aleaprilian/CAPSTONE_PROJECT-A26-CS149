import { Router } from 'express';

const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'RoyalStore Backend REST API',
    version: '1.0.0',
    description:
      'REST API Manajemen Stok & Integrasi AI Royal Thrift Store (Tim A26-CS149). Bebas dari variabel harga, omzet, maupun identitas pelanggan.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  paths: {
    '/health': { get: { tags: ['System'], summary: 'Cek kesehatan server & database' } },
    '/auth/login': { post: { tags: ['Auth'], summary: 'Login pemilik toko (mengembalikan JWT token)' } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Profil sesi pengguna aktif' } },
    '/categories': { get: { tags: ['Catalog'], summary: 'Daftar 6 kategori resmi pakaian' } },
    '/products': {
      get: { tags: ['Catalog'], summary: 'Daftar & filter cepat produk (<3 detik)' },
      post: { tags: ['Catalog'], summary: 'Tambah produk pakaian baru' },
    },
    '/products/{id}': {
      get: { tags: ['Catalog'], summary: 'Detail produk per ID' },
      put: { tags: ['Catalog'], summary: 'Perbarui produk pakaian' },
      delete: { tags: ['Catalog'], summary: 'Hapus produk pakaian' },
    },
    '/mutations': {
      get: { tags: ['Stock Mutations'], summary: 'Riwayat transaksi penjualan & mutasi stok' },
      post: { tags: ['Stock Mutations'], summary: 'Catat penjualan atomik (potong stok anti-minus)' },
    },
    '/mutations/{id}': {
      get: { tags: ['Stock Mutations'], summary: 'Detail transaksi berdasarkan ID' },
      put: { tags: ['Stock Mutations'], summary: 'Perbarui transaksi penjualan dan sesuaikan stok produk' },
      delete: { tags: ['Stock Mutations'], summary: 'Hapus transaksi dan kembalikan stok produk' },
    },
    '/mutations/sale': {
      post: { tags: ['Stock Mutations'], summary: 'Catat penjualan barang keluar (Toko Offline/WA/IG)' },
    },
    '/mutations/restock': {
      post: { tags: ['Stock Mutations'], summary: 'Catat penambahan stok barang masuk' },
    },
    '/notifications': {
      get: { tags: ['Notifications'], summary: 'Daftar peringatan stok Habis & Menipis' },
    },
    '/notifications/read-all': {
      patch: { tags: ['Notifications'], summary: 'Tandai semua notifikasi sudah dibaca' },
    },
    '/analytics/summary': {
      get: { tags: ['Analytics'], summary: 'Ringkasan KPI stok, tren 7 hari, & ranking produk/kategori terlaris' },
    },
    '/restock': {
      get: { tags: ['AI Restock'], summary: 'Prediksi kebutuhan 7 hari + narasi AI mingguan (ter-cache)' },
    },
    '/restock/narrative': {
      post: { tags: ['AI Restock'], summary: 'Perbarui narasi bisnis mingguan via FastAPI LLM + Fallback' },
    },
    '/ai/classify': {
      post: { tags: ['AI Vision & Chat'], summary: 'Auto-Fill kategori & warna pakaian dari foto (multipart/form-data)' },
    },
    '/ai/chat': {
      post: { tags: ['AI Vision & Chat'], summary: 'Tanya asisten katalog pakaian dengan guardrails & fallback' },
    },
    '/settings': {
      get: { tags: ['Settings'], summary: 'Ambil pengaturan ambang batas stok, profil, & kanal toko' },
      put: { tags: ['Settings'], summary: 'Perbarui pengaturan ambang batas stok & pengingat' },
    },
  },
};

export function createDocsRouter() {
  const router = Router();

  router.get('/openapi.json', (_req, res) => {
    res.status(200).json(OPENAPI_SPEC);
  });

  router.get('/docs', (_req, res) => {
    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>RoyalStore Backend API — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body style="margin:0">
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({ url: '/api/v1/openapi.json', dom_id: '#swagger-ui' });
    };
  </script>
</body>
</html>`);
  });

  return router;
}
