# Kontrak API — RoyalStore AI Service (`A26-CS149`)


- **Base URL Lokal:** `http://127.0.0.1:8000` (atau `http://localhost:8000`)
- **Base URL Antar-Container (Docker Compose):** `http://ai-service:8000`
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
  "chat_id": null,
  "user_hint": null
}
```
- Intent yang didukung: `tanya_produk`, `info_pemesanan`, `info_toko`, `keluhan`, `oot`, `sapaan_umum`, `permintaan_owner`.
- Catatan validasi Owner/Admin (`user_type: "Owner"` vs `"Customer"`): ditentukan berdasarkan kecocokan `chat_id` (atau prefix `session_id: "tg-<chat_id>"`) terhadap `TELEGRAM_ADMIN_CHAT_ID`, bukan dari klasifikasi teks.

### 3. Multimodal RAG Chat (Bahasa Indonesia + Slang + Memori Sesi)
- `POST /api/v1/rag/chat`
- Request:
```json
{
  "message": "kak ada celana jeans yg L ga?",
  "image_base64": null,
  "image_url": null,
  "session_id": "tg-12345",
  "channel": "telegram",
  "sender_username": "pelanggan01",
  "chat_id": 12345,
  "history": []
}
```
- Contoh Response (`200 OK`):
```json
{
  "success": true,
  "message": "Respons chat berhasil dibuat.",
  "data": {
    "reply": "Halo Kak pelanggan01! ...",
    "intent": "tanya_produk",
    "user_type": "Customer",
    "confidence": 0.91,
    "provider_used": "gemini_proprietary",
    "fallback_triggered": false,
    "fallback_reason": null,
    "complaint_forwarded": false,
    "matched_products": [
      {
        "product_id": 10,
        "nama_produk": "Celana Jeans Highwaist",
        "nama_kategori": "Celana",
        "warna": "Biru Denim",
        "ukuran": "L",
        "stok_pcs": 2,
        "status_stok": "Menipis",
        "foto_url": null,
        "score": 0.87,
        "recommendation_reason": null
      }
    ],
    "recommended_alternatives": []
  }
}
```
- Reset memori percakapan per sesi:
  - `POST /api/v1/rag/reset-session?session_id=tg-12345`
- Perilaku routing:
  - `tanya_produk` $\rightarrow$ Cek stok katalog terlebih dahulu. Jika stok `0 pcs`, `recommended_alternatives` terisi alternatif tersedia (tipe & ukuran sama beda warna atau fashion sejenis). Jika item tidak dijual di katalog (mis. `"cd"`, `"cawat"`, `"sepatu"`), `matched_products: []` dan bot menolak dengan jujur.
  - `permintaan_owner` $\rightarrow$ Hanya menampilkan ringkasan stok internal jika `chat_id` (atau `tg-<chat_id>`) cocok dengan `TELEGRAM_ADMIN_CHAT_ID` (`user_type: "Owner"`). Selain itu ditolak dengan sopan.
  - `keluhan` $\rightarrow$ Jika baru niat mengeluh tanpa detail, bot meminta detail terlebih dahulu; setelah detail diterima, keluhan diteruskan ke `TELEGRAM_COMPLAINT_CHAT_ID` (`complaint_forwarded: true`).
  - `oot` $\rightarrow$ Fallback ke Gemini proprietary model; jika kena rate limit (`429`) / timeout, fallback ke model lokal (`provider_used: "local_model"`, `fallback_triggered: true`), lalu `fallback_rule`.

### 4. Sinkronisasi Stok & Katalog (Dipanggil Backend saat ada aksi stok)
- `GET /api/v1/rag/products` — Melihat daftar katalog & `stok_pcs` yang tersinkron di RAG.
- `POST /api/v1/rag/sync-stock`
- Header opsional (wajib jika `AI_SYNC_API_KEY` diisi): `X-API-Key: <AI_SYNC_API_KEY>`
- Nilai `ukuran` valid: `"S"`, `"M"`, `"L"`, `"XL"`, `"Semua Ukuran"`.
- Event yang didukung:
  1. `STOCK_UPDATED`:
     ```json
     {
       "event": "STOCK_UPDATED",
       "product_id": 10,
       "stok_pcs": 2
     }
     ```
  2. `PRODUCT_CREATED` / `PRODUCT_UPDATED`:
     ```json
     {
       "event": "PRODUCT_CREATED",
       "product": {
         "id": 12,
         "category_id": 7,
         "nama_kategori": "Celana",
         "nama_produk": "Celana Kulot Linen",
         "warna": "Hitam",
         "ukuran": "M",
         "stok_pcs": 4,
         "batas_menipis": 3,
         "foto_url": null
       }
     }
     ```
  3. `PRODUCT_DELETED`:
     ```json
     {
       "event": "PRODUCT_DELETED",
       "product_id": 12
     }
     ```
  4. `FULL_RESYNC`:
     ```json
     {
       "event": "FULL_RESYNC",
       "products": [
         {
           "id": 1,
           "category_id": 1,
           "nama_kategori": "Blouse",
           "nama_produk": "Blouse Peplum Kerah",
           "warna": "Krem",
           "ukuran": "M",
           "stok_pcs": 2,
           "batas_menipis": 3,
           "foto_url": null
         }
       ]
     }
     ```

### 5. Smart Restock Narrative & Insight Bisnis
- `POST /api/v1/restock/narrative`
- Request:
```json
{
  "periode_label": "2026-W49",
  "prefer_local_llm": false,
  "items": [
    {
      "product_id": 10,
      "nama_produk": "Celana Jeans Highwaist",
      "nama_kategori": "Celana",
      "warna": "Biru Denim",
      "ukuran": "L",
      "stok_pcs": 2,
      "prediksi_7_hari": 7,
      "saran_tambah_pcs": 5,
      "prioritas": "Kritis"
    }
  ]
}
```
- Response (`200 OK`, selaras tabel `ai_weekly_narratives`):
```json
{
  "success": true,
  "message": "Narasi restock mingguan berhasil dibuat.",
  "data": {
    "periode_label": "2026-W49",
    "narasi_poin": [
      {
        "judul": "Prioritas Restock Segera",
        "isi": "..."
      }
    ],
    "sumber": "LLM_PROPRIETARY",
    "fallback_reason": null
  }
}
```

### 6. Auto-Fill Computer Vision
- `POST /api/v1/vision/classify-clothing` (`multipart/form-data`, field `image`) dan alias `POST /api/v1/ai/classify` (field `foto`)
- Mengembalikan `ai_detected_category`, `ai_detected_color`, `confidence`, `needs_review` (true bila confidence < `0.7` atau model belum terpasang), `top3`, `source` (`model` / `heuristic`), dan `model_version`.
- Contoh `data`:
```json
{
  "ai_detected_category": "Dress",
  "ai_detected_color": "Hitam",
  "confidence": 0.9132,
  "needs_review": false,
  "top3": [{"category": "Dress", "confidence": 0.9132}, {"category": "Rok", "confidence": 0.0551}, {"category": "Blouse", "confidence": 0.0102}],
  "source": "model",
  "model_version": "mobilenetv3small-onnx-v1"
}
```

### 7. Telegram Bot Webhook
- `POST /api/v1/telegram/webhook`
- Header opsional: `X-Telegram-Bot-Api-Secret-Token`
- Menerima update Telegram Bot (teks & foto), otomatis memakai `from.username` / `from.first_name` sebagai `sender_username`, memvalidasi `chat.id` terhadap `TELEGRAM_ADMIN_CHAT_ID` untuk akses `Owner`, membalas dalam Bahasa Indonesia, dan meneruskan `keluhan` ke `TELEGRAM_COMPLAINT_CHAT_ID`.
