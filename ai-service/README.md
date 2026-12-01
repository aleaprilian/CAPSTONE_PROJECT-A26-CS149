---
title: RoyalStore AI Service
emoji: 👕
colorFrom: indigo
colorTo: slate
sdk: docker
app_port: 7860
---

# RoyalStore AI Service (`A26-CS149`)

Layanan **FastAPI** untuk kebutuhan Gen AI & Computer Vision pada sistem manajemen stok **Royal Thrift Store**.

## Menjalankan Secara Lokal

```bash
cd ai-service
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Buka dokumentasi Swagger UI interaktif di `http://localhost:8000/docs`.

## Kontrak API

Lihat [`API_CONTRACT.md`](./API_CONTRACT.md) untuk detail endpoint, payload, aturan privasi UMKM, dan kontrak sinkronisasi stok.

