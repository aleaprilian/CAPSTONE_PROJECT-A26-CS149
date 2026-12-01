# Kontrak API — RoyalStore AI Service (`A26-CS149`)

- **Base URL Lokal / Compose:** `http://localhost:8000` (atau `http://ai-service:8000` antar container Docker)
- **Web UI Interaktif (Gradio):** `GET /` (Bahasa Indonesia + upload gambar + simulasi sync stok)
- **Swagger UI Interaktif:** `GET /docs`
- **OpenAPI JSON:** `GET /openapi.json`
- **Aturan Privasi UMKM:** Seluruh endpoint **menolak** field harga/keuntungan (`harga`, `harga_beli`, `harga_modal`, `harga_jual`, `price`, `cost`, `margin`, `laba`, `profit`, `omzet`) dengan HTTP `422`.

---

## Format Respons Standar

### Sukses
```json
{
  "success": true,
  "message": "...",
  "data": {}
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "...",
    "details": []
  }
}
```

---

## Daftar Endpoint

### 1. Health Check
- `GET /health` atau `GET /api/v1/health`
- Mengecek status layanan, konfigurasi Gemini API, dan konfigurasi Telegram Bot.

### 2. Klasifikasi Tipe Pengguna & Multi-Intent
- `POST /api/v1/intent/classify`
- Request:
```json
{
  "text": "min, hoodie item size L msh ready ga?",
  "user_hint": null
}
```
- Intent yang didukung: `tanya_produk`, `info_pemesanan`, `info_toko`, `keluhan`, `oot`, `sapaan_umum`, `permintaan_owner`.

### 3. Multimodal RAG Chat (Bahasa Indonesia + Slang)
- `POST /api/v1/rag/chat`
- Request:
```json
{
  "message": "kak ada jaket denim yg L ga?",
  "image_base64": null,
  "image_url": null,
  "session_id": "tg-12345",
  "channel": "telegram",
  "sender_username": "pelanggan01",
  "history": []
}
```
- Perilaku routing:
  - `tanya_produk` $\rightarrow$ Multimodal RAG katalog stok aktif.
  - `keluhan` $\rightarrow$ Respons empatik + meneruskan laporan ke grup/channel Telegram privat pemilik toko (`complaint_forwarded: true`).
  - `oot` $\rightarrow$ Fallback ke Gemini proprietary model; jika kena rate limit (`429`) / timeout, fallback ke model lokal (`provider_used: "local_model"`, `fallback_triggered: true`).

### 4. Sinkronisasi Stok & Katalog (Dipanggil Backend saat ada aksi stok)
- `GET /api/v1/rag/products` — Melihat daftar katalog & `stok_pcs` yang tersinkron di RAG.
- `POST /api/v1/rag/sync-stock`
- Header opsional (wajib jika `AI_SYNC_API_KEY` diisi): `X-API-Key: <AI_SYNC_API_KEY>`
- Event yang didukung:
  - `STOCK_UPDATED`: `{ "event": "STOCK_UPDATED", "product_id": 10, "stok_pcs": 2 }`
  - `PRODUCT_CREATED` / `PRODUCT_UPDATED`: `{ "event": "PRODUCT_CREATED", "product": { ... } }`
  - `PRODUCT_DELETED`: `{ "event": "PRODUCT_DELETED", "product_id": 10 }`
  - `FULL_RESYNC`: `{ "event": "FULL_RESYNC", "products": [ ... ] }`

### 5. Smart Restock Narrative & Insight Bisnis
- `POST /api/v1/restock/narrative`
- Mengubah daftar produk + prediksi permintaan 7 hari (`prediksi_7_hari`, `saran_tambah_pcs`, `prioritas`) menjadi poin narasi mingguan (`narasi_poin`) yang siap disimpan ke tabel `ai_weekly_narratives`.

### 6. Auto-Fill Computer Vision
- `POST /api/v1/vision/classify-clothing` (`multipart/form-data`, field `image`)
- Mengembalikan `ai_detected_category`, `ai_detected_color`, dan `confidence`.

### 7. Telegram Bot Webhook
- `POST /api/v1/telegram/webhook`
- Header opsional: `X-Telegram-Bot-Api-Secret-Token`
- Menerima update Telegram Bot, memanggil pipeline RAG + klasifikasi intent, dan meneruskan pesan `keluhan` ke `TELEGRAM_COMPLAINT_CHAT_ID`.

