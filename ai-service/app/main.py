import re
from fastapi import FastAPI, Header, HTTPException, Request, UploadFile, File
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.schemas import (
    HealthData,
    HealthResponse,
    IntentClassifyData,
    IntentClassifyRequest,
    IntentClassifyResponse,
    IntentLabel,
    LLMProviderUsed,
    NarrativePoint,
    RagChatData,
    RagChatRequest,
    RagChatResponse,
    RestockNarrativeData,
    RestockNarrativeRequest,
    RestockNarrativeResponse,
    StockSyncData,
    StockSyncEventType,
    StockSyncRequest,
    StockSyncResponse,
    UserType,
    VisionClassifyData,
    VisionClassifyResponse,
)

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "REST API Layanan AI RoyalStore (Royal Thrift Store) — "
        "Multimodal RAG, Klasifikasi Intent Bahasa Indonesia + Slang, "
        "Smart Restock Narrative, Telegram Webhook, dan Sinkronisasi Stok."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory catalog mirror for skeleton/local contract testing
# Nantinya disinkronkan ke Vector DB (ChromaDB/FAISS) + metadata store.
_CATALOG_STORE: dict[int, dict] = {}

_SLANG_MAP = {
    "min": "admin",
    "mimin": "admin",
    "kak": "kakak",
    "sist": "kakak",
    "gan": "kakak",
    "msh": "masih",
    "msih": "masih",
    "gk": "tidak",
    "ga": "tidak",
    "gak": "tidak",
    "nggak": "tidak",
    "kagak": "tidak",
    "yg": "yang",
    "brg": "barang",
    "uk": "ukuran",
    "sz": "ukuran",
    "ready": "tersedia",
    "ori": "asli",
    "bgt": "banget",
    "klo": "kalau",
    "kl": "kalau",
    "dgn": "dengan",
    "utk": "untuk",
    "gmn": "bagaimana",
    "gimana": "bagaimana",
    "dmna": "dimana",
    "dmn": "dimana",
    "ongkir": "ongkos kirim",
    "cod": "bayar di tempat",
}


def normalize_indonesian_slang(text: str) -> str:
    tokens = re.findall(r"\w+|[^\w\s]", text.lower())
    normalized = [_SLANG_MAP.get(tok, tok) for tok in tokens]
    return re.sub(r"\s+([?.!,])", r"\1", " ".join(normalized)).strip()


def _heuristic_intent_stub(normalized_text: str) -> tuple[IntentLabel, float, str]:
    """Skeleton rule-based router sampai model klasifikasi terlatih dimuat."""
    if any(k in normalized_text for k in ["komplain", "keluhan", "rusak", "robek", "kecewa", "salah kirim", "bolong"]):
        return IntentLabel.KELUHAN, 0.85, "complaint_escalation"
    if any(k in normalized_text for k in ["pesan", "order", "beli", "checkout", "bayar", "whatsapp", "ongkos kirim"]):
        return IntentLabel.INFO_PEMESANAN, 0.82, "order_info"
    if any(k in normalized_text for k in ["jam buka", "alamat", "lokasi", "dimana", "toko", "buka"]):
        return IntentLabel.INFO_TOKO, 0.82, "store_info"
    if any(k in normalized_text for k in ["stok", "tersedia", "ukuran", "baju", "kemeja", "jaket", "blouse", "dress", "rok", "celana", "cardigan", "warna", "katalog"]):
        return IntentLabel.TANYA_PRODUK, 0.85, "multimodal_rag"
    return IntentLabel.OOT, 0.70, "oot_fallback"


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Payload request tidak valid.",
                "details": exc.errors(),
            },
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": "HTTP_ERROR",
                "message": str(exc.detail),
            },
        },
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
@app.get("/api/v1/health", response_model=HealthResponse, tags=["Health"])
async def health_check():
    return HealthResponse(
        message="RoyalStore AI Service berjalan normal.",
        data=HealthData(
            version=settings.app_version,
            gemini_configured=bool(settings.gemini_api_key.strip()),
            telegram_configured=bool(settings.telegram_bot_token.strip()),
        ),
    )


@app.post("/api/v1/intent/classify", response_model=IntentClassifyResponse, tags=["Intent Classification"])
async def classify_intent(payload: IntentClassifyRequest):
    normalized = normalize_indonesian_slang(payload.text)
    intent, confidence, route_target = _heuristic_intent_stub(normalized)
    user_type = payload.user_hint or (
        UserType.OWNER
        if any(w in normalized for w in ["restock", "laporan", "ringkasan", "stok menipis"])
        else UserType.CUSTOMER
    )
    return IntentClassifyResponse(
        message="Klasifikasi intent berhasil (skeleton stub).",
        data=IntentClassifyData(
            original_text=payload.text,
            normalized_text=normalized,
            user_type=user_type,
            intent=intent,
            confidence=confidence,
            model_used="skeleton-slang-rule-v0",
            route_target=route_target,
        ),
    )


@app.post("/api/v1/rag/chat", response_model=RagChatResponse, tags=["Multimodal RAG"])
async def rag_chat(payload: RagChatRequest):
    normalized = normalize_indonesian_slang(payload.message)
    intent, confidence, _ = _heuristic_intent_stub(normalized)
    user_type = UserType.CUSTOMER

    if intent == IntentLabel.KELUHAN:
        reply = (
            "Mohon maaf atas ketidaknyamanannya, Kak. Keluhan kakak sudah kami teruskan "
            "ke tim pemilik Royal Thrift Store agar segera ditindaklanjuti ya."
        )
        complaint_forwarded = False  # Akan mengirim ke Telegram group/channel di implementasi penuh
    elif intent == IntentLabel.OOT:
        reply = (
            "Halo Kak! Aku asisten Royal Thrift Store. Saat ini skeleton OOT fallback "
            "siap dihubungkan ke Gemini (dengan fallback model lokal jika kena batas kuota 429)."
        )
        complaint_forwarded = False
    else:
        reply = (
            f"Halo Kak! Pesan kamu terdeteksi sebagai `{intent.value}` "
            f"(normalisasi: \"{normalized}\"). Katalog tersinkron saat ini: {len(_CATALOG_STORE)} produk."
        )
        complaint_forwarded = False

    return RagChatResponse(
        message="Respons chat berhasil dibuat (skeleton stub).",
        data=RagChatData(
            reply=reply,
            intent=intent,
            user_type=user_type,
            confidence=confidence,
            provider_used=LLMProviderUsed.FALLBACK_RULE,
            fallback_triggered=False,
            complaint_forwarded=complaint_forwarded,
            matched_products=[],
        ),
    )


@app.post("/api/v1/rag/sync-stock", response_model=StockSyncResponse, tags=["Catalog & Stock Sync"])
async def sync_stock(
    payload: StockSyncRequest,
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
):
    if settings.ai_sync_api_key and x_api_key != settings.ai_sync_api_key:
        raise HTTPException(status_code=401, detail="API key sinkronisasi tidak valid.")

    synced_count = 0
    if payload.event == StockSyncEventType.STOCK_UPDATED:
        item = _CATALOG_STORE.get(payload.product_id)
        if item is not None:
            item["stok_pcs"] = payload.stok_pcs
            synced_count = 1
    elif payload.event in {StockSyncEventType.PRODUCT_CREATED, StockSyncEventType.PRODUCT_UPDATED}:
        prod = payload.product.model_dump()
        _CATALOG_STORE[prod["id"]] = prod
        synced_count = 1
    elif payload.event == StockSyncEventType.PRODUCT_DELETED:
        if payload.product_id in _CATALOG_STORE:
            del _CATALOG_STORE[payload.product_id]
            synced_count = 1
    elif payload.event == StockSyncEventType.FULL_RESYNC:
        _CATALOG_STORE.clear()
        for prod in payload.products or []:
            d = prod.model_dump()
            _CATALOG_STORE[d["id"]] = d
        synced_count = len(_CATALOG_STORE)

    return StockSyncResponse(
        message="Sinkronisasi stok ke layanan RAG berhasil diproses.",
        data=StockSyncData(
            event=payload.event,
            synced_count=synced_count,
            product_id=payload.product_id or (payload.product.id if payload.product else None),
            stok_pcs=payload.stok_pcs if payload.stok_pcs is not None else (payload.product.stok_pcs if payload.product else None),
        ),
    )


@app.post("/api/v1/restock/narrative", response_model=RestockNarrativeResponse, tags=["Smart Restock"])
async def generate_restock_narrative(payload: RestockNarrativeRequest):
    critical = [i for i in payload.items if i.prioritas == "Kritis" or i.stok_pcs == 0]
    points = [
        NarrativePoint(
            judul="Ringkasan Stok Kritis",
            isi=(
                f"Terdapat {len(critical)} item berstatus kritis/habis pada periode {payload.periode_label}. "
                "Prioritaskan penambahan stok sesuai saran unit terbanyak."
            ),
        )
    ]
    return RestockNarrativeResponse(
        message="Narasi restock berhasil dibuat (fallback rule skeleton).",
        data=RestockNarrativeData(
            periode_label=payload.periode_label,
            narasi_poin=points,
            sumber="FALLBACK_RULE",
            fallback_reason="Skeleton mode: belum terhubung ke LLM API.",
        ),
    )


@app.post("/api/v1/vision/classify-clothing", response_model=VisionClassifyResponse, tags=["Vision Auto-Fill"])
async def classify_clothing(image: UploadFile = File(...)):
    _ = await image.read()
    return VisionClassifyResponse(
        message="Klasifikasi gambar berhasil (skeleton stub).",
        data=VisionClassifyData(
            ai_detected_category="Blouse",
            ai_detected_color="Putih",
            confidence=0.5,
        ),
    )


@app.post("/api/v1/telegram/webhook", tags=["Telegram Bot"])
async def telegram_webhook(
    request: Request,
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
):
    if (
        settings.telegram_webhook_secret
        and x_telegram_bot_api_secret_token != settings.telegram_webhook_secret
    ):
        raise HTTPException(status_code=401, detail="Telegram webhook secret tidak valid.")

    update = await request.json()
    return {
        "success": True,
        "message": "Webhook Telegram diterima (skeleton stub).",
        "data": {"update_id": update.get("update_id")},
    }

