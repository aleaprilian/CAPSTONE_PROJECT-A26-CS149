from datetime import datetime, timezone
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


PRIVACY_BLOCKED_KEYS = {
    "harga",
    "harga_beli",
    "harga_modal",
    "harga_jual",
    "price",
    "cost",
    "margin",
    "laba",
    "profit",
    "omzet",
}


class ProductSize(str, Enum):
    S = "S"
    M = "M"
    L = "L"
    XL = "XL"
    ALL = "Semua Ukuran"


class UserType(str, Enum):
    OWNER = "Owner"
    CUSTOMER = "Customer"


class IntentLabel(str, Enum):
    TANYA_PRODUK = "tanya_produk"
    INFO_PEMESANAN = "info_pemesanan"
    INFO_TOKO = "info_toko"
    KELUHAN = "keluhan"
    OOT = "oot"
    SAPAAN_UMUM = "sapaan_umum"
    PERMINTAAN_OWNER = "permintaan_owner"


class LLMProviderUsed(str, Enum):
    GEMINI_PROPRIETARY = "gemini_proprietary"
    LOCAL_MODEL = "local_model"
    FALLBACK_RULE = "fallback_rule"


def _reject_privacy_fields(payload: dict[str, Any]) -> None:
    found = [k for k in payload.keys() if k.strip().lower() in PRIVACY_BLOCKED_KEYS]
    if found:
        raise ValueError(
            f"Data harga/keuntungan tidak diperbolehkan sesuai privasi UMKM ({', '.join(found)})."
        )


# ---------------------------------------------------------------------------
# Generic Response Envelope (selaras dengan backend Express)
# ---------------------------------------------------------------------------
class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Any | None = None


class ErrorResponse(BaseModel):
    success: Literal[False] = False
    error: ErrorDetail


class HealthData(BaseModel):
    service: str = "royalstore-ai-service"
    version: str
    status: str = "ok"
    gemini_configured: bool
    telegram_configured: bool
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class HealthResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: HealthData


# ---------------------------------------------------------------------------
# 1. Intent Classification
# ---------------------------------------------------------------------------
class IntentClassifyRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000, examples=["min, hoodie item size L msh ready ga?"])
    user_hint: UserType | None = None
    chat_id: str | int | None = Field(
        default=None,
        description="Opsional: Chat ID Telegram pengirim untuk validasi akses Owner via TELEGRAM_ADMIN_CHAT_ID.",
    )


class IntentClassifyData(BaseModel):
    original_text: str
    normalized_text: str
    user_type: UserType
    intent: IntentLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    model_used: str
    route_target: Literal[
        "multimodal_rag",
        "order_info",
        "store_info",
        "complaint_escalation",
        "oot_fallback",
        "greeting",
        "owner_insight",
    ]


class IntentClassifyResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: IntentClassifyData


# ---------------------------------------------------------------------------
# 2. Multimodal RAG Chat (Bahasa Indonesia + Slang + Fallback + Complaint)
# ---------------------------------------------------------------------------
class ChatMessageItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class RagChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000, examples=["kak ada celana jeans yg L ga?"])
    image_base64: str | None = Field(
        default=None,
        description="Opsional: gambar pakaian base64 (tanpa prefix data URI atau dengan prefix) untuk pencarian multimodal.",
    )
    image_url: str | None = Field(default=None, max_length=2048)
    session_id: str | None = Field(default=None, max_length=120)
    channel: Literal["web", "streamlit", "telegram"] = "web"
    sender_username: str | None = Field(default=None, max_length=100)
    chat_id: str | int | None = Field(
        default=None,
        description="Opsional: Chat ID Telegram pengirim untuk validasi akses Owner via TELEGRAM_ADMIN_CHAT_ID.",
    )
    history: list[ChatMessageItem] = Field(default_factory=list, max_length=10)


class RetrievedProductItem(BaseModel):
    product_id: int
    nama_produk: str
    nama_kategori: str
    warna: str
    ukuran: ProductSize
    stok_pcs: int = Field(..., ge=0)
    status_stok: Literal["Habis", "Menipis", "Tersedia"]
    foto_url: str | None = None
    score: float = Field(..., ge=0.0, le=1.0)
    recommendation_reason: str | None = None


class RagChatData(BaseModel):
    reply: str
    intent: IntentLabel
    user_type: UserType
    confidence: float = Field(..., ge=0.0, le=1.0)
    provider_used: LLMProviderUsed
    fallback_triggered: bool = False
    fallback_reason: str | None = None
    complaint_forwarded: bool = False
    matched_products: list[RetrievedProductItem] = Field(default_factory=list)
    recommended_alternatives: list[RetrievedProductItem] = Field(default_factory=list)


class RagChatResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: RagChatData


# ---------------------------------------------------------------------------
# 3. Stock Sync API (Dipanggil Backend saat ada aksi stok / produk)
# ---------------------------------------------------------------------------
class StockSyncEventType(str, Enum):
    STOCK_UPDATED = "STOCK_UPDATED"
    PRODUCT_CREATED = "PRODUCT_CREATED"
    PRODUCT_UPDATED = "PRODUCT_UPDATED"
    PRODUCT_DELETED = "PRODUCT_DELETED"
    FULL_RESYNC = "FULL_RESYNC"


class StockSyncProductPayload(BaseModel):
    id: int = Field(..., gt=0)
    category_id: int = Field(..., gt=0)
    nama_kategori: str = Field(..., min_length=1, max_length=80)
    nama_produk: str = Field(..., min_length=1, max_length=150)
    warna: str = Field(..., min_length=1, max_length=60)
    ukuran: ProductSize
    stok_pcs: int = Field(..., ge=0)
    batas_menipis: int = Field(default=3, ge=0, le=1000)
    foto_url: str | None = Field(default=None, max_length=2048)

    @model_validator(mode="before")
    @classmethod
    def check_no_privacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            _reject_privacy_fields(data)
        return data


class StockSyncRequest(BaseModel):
    event: StockSyncEventType
    product_id: int | None = Field(default=None, gt=0)
    stok_pcs: int | None = Field(default=None, ge=0)
    product: StockSyncProductPayload | None = None
    products: list[StockSyncProductPayload] | None = None

    @model_validator(mode="after")
    def validate_event_payload(self) -> "StockSyncRequest":
        if self.event == StockSyncEventType.STOCK_UPDATED:
            if self.product_id is None or self.stok_pcs is None:
                raise ValueError("Event STOCK_UPDATED wajib menyertakan product_id dan stok_pcs.")
        elif self.event in {StockSyncEventType.PRODUCT_CREATED, StockSyncEventType.PRODUCT_UPDATED}:
            if self.product is None:
                raise ValueError(f"Event {self.event.value} wajib menyertakan object product.")
        elif self.event == StockSyncEventType.PRODUCT_DELETED:
            if self.product_id is None:
                raise ValueError("Event PRODUCT_DELETED wajib menyertakan product_id.")
        elif self.event == StockSyncEventType.FULL_RESYNC:
            if not self.products:
                raise ValueError("Event FULL_RESYNC wajib menyertakan list products.")
        return self


class StockSyncData(BaseModel):
    event: StockSyncEventType
    synced_count: int = Field(..., ge=0)
    product_id: int | None = None
    stok_pcs: int | None = None
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class StockSyncResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: StockSyncData


# ---------------------------------------------------------------------------
# 4. Smart Restock Narrative (Main Quest Wajib)
# ---------------------------------------------------------------------------
class RestockForecastInput(BaseModel):
    product_id: int = Field(..., gt=0)
    nama_produk: str = Field(..., min_length=1, max_length=150)
    nama_kategori: str = Field(..., min_length=1, max_length=80)
    warna: str = Field(..., min_length=1, max_length=60)
    ukuran: ProductSize
    stok_pcs: int = Field(..., ge=0)
    prediksi_7_hari: int = Field(..., ge=0)
    saran_tambah_pcs: int = Field(..., ge=0)
    prioritas: Literal["Kritis", "Tinggi", "Sedang"]

    @model_validator(mode="before")
    @classmethod
    def check_no_privacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            _reject_privacy_fields(data)
        return data


class RestockNarrativeRequest(BaseModel):
    periode_label: str = Field(..., min_length=1, max_length=80, examples=["2026-W49"])
    items: list[RestockForecastInput] = Field(..., min_length=1, max_length=50)
    prefer_local_llm: bool = False


class NarrativePoint(BaseModel):
    judul: str
    isi: str


class RestockNarrativeData(BaseModel):
    periode_label: str
    narasi_poin: list[NarrativePoint]
    sumber: Literal["LLM_PROPRIETARY", "LOCAL_LLM", "FALLBACK_RULE"]
    fallback_reason: str | None = None


class RestockNarrativeResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: RestockNarrativeData


# ---------------------------------------------------------------------------
# 5. Computer Vision Auto-Fill Contract
# ---------------------------------------------------------------------------
class VisionClassifyData(BaseModel):
    ai_detected_category: str
    ai_detected_color: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    needs_review: bool = False  # True: confidence rendah / model belum terpasang, pemilik toko harus memeriksa
    top3: list[dict] = Field(default_factory=list)
    source: str = "heuristic"  # "model" (ONNX) atau "heuristic" (cadangan)
    model_version: str | None = None


class VisionClassifyResponse(BaseModel):
    success: Literal[True] = True
    message: str
    data: VisionClassifyData

