from __future__ import annotations

import io
import logging
import os
import time
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image

from app.config import Settings, get_settings
from app.schemas import (
    HealthData,
    HealthResponse,
    IntentClassifyData,
    IntentClassifyRequest,
    IntentClassifyResponse,
    RagChatRequest,
    RagChatResponse,
    RestockNarrativeData,
    RestockNarrativeRequest,
    RestockNarrativeResponse,
    StockSyncData,
    StockSyncRequest,
    StockSyncResponse,
    VisionClassifyData,
    VisionClassifyResponse,
)
from app.services.chat_pipeline import RoyalStoreChatPipeline
from app.services.intent_service import IntentClassifierService
from app.services.llm_service import LLMOrchestrator
from app.services.rag_store import MultimodalCatalogRAGStore
from app.services.telegram_service import TelegramService

logger = logging.getLogger("royalstore-ai")


async def _bootstrap_catalog_from_backend(settings: Settings, rag_store: MultimodalCatalogRAGStore) -> bool:
    """Opsional mengambil katalog awal dari backend Express saat startup/cold-start tanpa mengubah kode backend."""
    if not settings.seed_catalog_on_startup or not settings.backend_api_url.strip():
        return False
    url = f"{settings.backend_api_url.rstrip('/')}/products"
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                items = payload.get("data", [])
                if isinstance(items, list) and items:
                    rag_store.sync_stock(event="FULL_RESYNC", products=items)
                    logger.info("Katalog awal berhasil disinkronkan dari backend (%d produk).", len(items))
                    return True
    except Exception:
        logger.debug("Backend belum aktif saat startup; menggunakan katalog seed/persisten lokal.")
    return False


def create_app(
    settings_override: Settings | None = None,
    http_client_override: httpx.AsyncClient | None = None,
    mount_ui: bool | None = None,
) -> FastAPI:
    cfg = settings_override or get_settings()
    if mount_ui is None:
        mount_ui = not bool(os.environ.get("VERCEL"))

    intent_service = IntentClassifierService(
        artifacts_dir=cfg.artifacts_dir,
        allow_transformer=cfg.use_transformer_embeddings,
        intent_finetuned_dir=cfg.intent_finetuned_dir,
        intent_hf_repo_id=cfg.intent_hf_repo_id,
        intent_apply_slang_norm=cfg.intent_apply_slang_norm,
    )
    rag_store = MultimodalCatalogRAGStore(
        vector_store_dir=cfg.vector_store_dir,
        embedding_model=cfg.embedding_model,
        use_transformer=cfg.use_transformer_embeddings,
        seed_on_empty=True,
    )
    llm_service = LLMOrchestrator(settings=cfg, http_client=http_client_override)
    telegram_service = TelegramService(settings=cfg, http_client=http_client_override)
    pipeline = RoyalStoreChatPipeline(
        intent_service=intent_service,
        rag_store=rag_store,
        llm_service=llm_service,
        telegram_service=telegram_service,
    )

    sync_state = {"last_sync_at": 0.0}
    catalog_sync_ttl_seconds = 60.0

    async def _ensure_catalog_synced() -> None:
        if not cfg.seed_catalog_on_startup or not cfg.backend_api_url.strip():
            return
        now = time.monotonic()
        if sync_state["last_sync_at"] > 0.0 and (now - sync_state["last_sync_at"]) < catalog_sync_ttl_seconds:
            return
        sync_state["last_sync_at"] = now
        await _bootstrap_catalog_from_backend(cfg, rag_store)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        await _ensure_catalog_synced()
        yield

    application = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "REST API Layanan AI RoyalStore (Royal Thrift Store) — "
            "Multimodal RAG, Klasifikasi Intent Bahasa Indonesia + Slang, "
            "Smart Restock Narrative, Telegram Webhook, dan Sinkronisasi Stok."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    application.state.settings = cfg
    application.state.intent_service = intent_service
    application.state.rag_store = rag_store
    application.state.llm_service = llm_service
    application.state.telegram_service = telegram_service
    application.state.pipeline = pipeline

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list or ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "success": False,
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Payload request tidak valid.",
                    "details": jsonable_encoder(exc.errors()),
                },
            },
        )

    @application.exception_handler(HTTPException)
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

    @application.get("/health", response_model=HealthResponse, tags=["Health"])
    @application.get("/api/v1/health", response_model=HealthResponse, tags=["Health"])
    async def health_check():
        return HealthResponse(
            message="RoyalStore AI Service berjalan normal.",
            data=HealthData(
                version=cfg.app_version,
                gemini_configured=bool(cfg.gemini_api_key.strip()),
                telegram_configured=bool(cfg.telegram_bot_token.strip()),
            ),
        )

    @application.post("/api/v1/intent/classify", response_model=IntentClassifyResponse, tags=["Intent Classification"])
    async def classify_intent(payload: IntentClassifyRequest):
        pred = intent_service.predict(payload.text, user_hint=payload.user_hint)
        return IntentClassifyResponse(
            message="Klasifikasi intent berhasil.",
            data=IntentClassifyData(
                original_text=pred.original_text,
                normalized_text=pred.normalized_text,
                user_type=pred.user_type,
                intent=pred.intent,
                confidence=pred.confidence,
                model_used=pred.model_used,
                route_target=pred.route_target,
            ),
        )

    @application.post("/api/v1/rag/chat", response_model=RagChatResponse, tags=["Multimodal RAG"])
    async def rag_chat(
        payload: RagChatRequest,
        x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    ):
        await _ensure_catalog_synced()
        # Hanya izinkan peran 'owner' jika dipanggil dari layanan terpercaya (Backend/Admin JWT) dengan X-API-Key valid
        trusted_owner = (
            payload.user_role == "owner"
            and (not cfg.ai_sync_api_key or x_api_key == cfg.ai_sync_api_key)
        )
        data = await pipeline.handle_chat(
            message=payload.message,
            image_base64=payload.image_base64,
            image_url=payload.image_url,
            session_id=payload.session_id,
            channel=payload.channel,
            sender_username=payload.sender_username,
            history=[h.model_dump() for h in payload.history] if payload.history else None,
            is_owner=trusted_owner,
        )
        return RagChatResponse(
            message="Respons chat berhasil dibuat.",
            data=data,
        )

    @application.post("/api/v1/rag/reset-session", tags=["Multimodal RAG"])
    async def reset_chat_session(session_id: str = "default"):
        pipeline.memory_store.reset_session(session_id)
        return {
            "success": True,
            "message": f"Memori percakapan untuk session '{session_id}' berhasil direset.",
            "data": {"session_id": session_id},
        }

    @application.get("/api/v1/rag/products", tags=["Catalog & Stock Sync"])
    async def list_synced_products():
        await _ensure_catalog_synced()
        items = rag_store.list_products()
        return {
            "success": True,
            "message": "Daftar produk tersinkron pada layanan RAG.",
            "data": items,
        }

    @application.post("/api/v1/rag/sync-stock", response_model=StockSyncResponse, tags=["Catalog & Stock Sync"])
    async def sync_stock(
        payload: StockSyncRequest,
        x_api_key: str | None = Header(default=None, alias="X-API-Key"),
    ):
        if cfg.ai_sync_api_key and x_api_key != cfg.ai_sync_api_key:
            raise HTTPException(status_code=401, detail="API key sinkronisasi tidak valid.")

        synced_count = rag_store.sync_stock(
            event=payload.event.value,
            product_id=payload.product_id,
            stok_pcs=payload.stok_pcs,
            product=payload.product.model_dump() if payload.product else None,
            products=[p.model_dump() for p in payload.products] if payload.products else None,
        )
        sync_state["last_sync_at"] = time.monotonic()
        return StockSyncResponse(
            message="Sinkronisasi stok ke layanan RAG berhasil diproses.",
            data=StockSyncData(
                event=payload.event,
                synced_count=synced_count,
                product_id=payload.product_id or (payload.product.id if payload.product else None),
                stok_pcs=(
                    payload.stok_pcs
                    if payload.stok_pcs is not None
                    else (payload.product.stok_pcs if payload.product else None)
                ),
            ),
        )

    @application.post("/api/v1/restock/narrative", response_model=RestockNarrativeResponse, tags=["Smart Restock"])
    async def generate_restock_narrative(payload: RestockNarrativeRequest):
        points, sumber, reason = await llm_service.generate_restock_narrative(
            periode_label=payload.periode_label,
            items=payload.items,
            prefer_local_llm=payload.prefer_local_llm,
        )
        return RestockNarrativeResponse(
            message="Narasi restock mingguan berhasil dibuat.",
            data=RestockNarrativeData(
                periode_label=payload.periode_label,
                narasi_poin=points,
                sumber=sumber,
                fallback_reason=reason,
            ),
        )

    @application.post("/api/v1/vision/classify-clothing", response_model=VisionClassifyResponse, tags=["Vision Auto-Fill"])
    async def classify_clothing(image: UploadFile = File(...)):
        raw_bytes = await image.read()
        try:
            pil_img = Image.open(io.BytesIO(raw_bytes))
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"File gambar tidak valid: {exc}") from exc

        det = rag_store.classify_clothing_detail(pil_img)
        return VisionClassifyResponse(
            message="Klasifikasi gambar pakaian berhasil.",
            data=VisionClassifyData(
                ai_detected_category=det["category"],
                ai_detected_color=det["color"],
                confidence=det["confidence"],
                needs_review=det["needs_review"],
                top3=det["top3"],
                source=det["source"],
                model_version=det["model_version"],
            ),
        )

    @application.post("/api/v1/ai/classify", tags=["Vision Auto-Fill"])
    async def classify_clothing_frontend_compat(foto: UploadFile = File(...)):
        """Alias endpoint yang kompatibel langsung dengan Frontend src/services/scanService.js."""
        raw_bytes = await foto.read()
        try:
            pil_img = Image.open(io.BytesIO(raw_bytes))
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"File gambar tidak valid: {exc}") from exc

        det = rag_store.classify_clothing_detail(pil_img)
        cat_map = {"Blouse": 1, "Cardigan": 2, "Kemeja": 3, "Dress": 4, "Rok": 5, "Celana": 6}
        det_cat = det["category"]
        low_conf = bool(det["needs_review"])
        return {
            "success": True,
            "message": "Klasifikasi gambar pakaian berhasil.",
            "data": {
                "kategori": None if low_conf else det_cat,
                "category_id": None if low_conf else cat_map.get(det_cat),
                "warna": det["color"],
                "confidence": det["confidence"],
                "low_confidence_fallback": low_conf,
                "needs_review": low_conf,
                "top3": det["top3"],
                "source": det["source"],
                "model_version": det["model_version"],
            },
        }

    @application.post("/api/v1/telegram/webhook", tags=["Telegram Bot"])
    async def telegram_webhook(
        request: Request,
        x_telegram_bot_api_secret_token: str | None = Header(default=None),
    ):
        if (
            cfg.telegram_webhook_secret
            and x_telegram_bot_api_secret_token != cfg.telegram_webhook_secret
        ):
            raise HTTPException(status_code=401, detail="Telegram webhook secret tidak valid.")

        update = await request.json()
        msg = update.get("message") or update.get("edited_message") or {}
        chat_id = msg.get("chat", {}).get("id")
        if not chat_id:
            return {"success": True, "message": "Update Telegram tanpa message diabaikan.", "data": None}

        sender = msg.get("from", {})
        raw_tg_username = str(sender.get("username") or "").strip().lstrip("@")
        username = raw_tg_username or sender.get("first_name") or str(chat_id)
        text = (msg.get("text") or msg.get("caption") or "").strip()

        owners = cfg.telegram_owner_set
        is_owner = bool(
            owners
            and (
                str(chat_id).strip().lower() in owners
                or (raw_tg_username and raw_tg_username.lower() in owners)
            )
        )

        pil_img = None
        photos = msg.get("photo") or []
        if photos:
            best_photo_id = photos[-1].get("file_id")
            photo_bytes = await telegram_service.download_photo_bytes(best_photo_id)
            if photo_bytes:
                try:
                    pil_img = Image.open(io.BytesIO(photo_bytes))
                except Exception:
                    pil_img = None
            if not text:
                text = "min ada baju mirip foto ini gak?"

        if not text or text.lower() == "/start":
            text = "halo min"

        await _ensure_catalog_synced()
        chat_res = await pipeline.handle_chat(
            message=text,
            image_pil=pil_img,
            session_id=f"tg-{chat_id}",
            channel="telegram",
            sender_username=username,
            is_owner=is_owner,
        )
        sent_ok = await telegram_service.send_message(chat_id=chat_id, text=chat_res.reply)
        return {
            "success": True,
            "message": "Webhook Telegram diproses.",
            "data": {
                "update_id": update.get("update_id"),
                "chat_id": chat_id,
                "user_type": chat_res.user_type.value,
                "is_owner": is_owner,
                "intent": chat_res.intent.value,
                "reply_sent": sent_ok,
                "complaint_forwarded": chat_res.complaint_forwarded,
            },
        }

    ui_mounted = False
    if mount_ui:
        try:
            import gradio as gr
            from app.ui import create_gradio_interface

            demo = create_gradio_interface(pipeline=pipeline, rag_store=rag_store, llm_service=llm_service)
            gr.mount_gradio_app(application, demo, path="/")
            ui_mounted = True
        except ImportError:
            logger.info("Gradio tidak terpasang; menjalankan mode FastAPI serverless tanpa Gradio UI.")

    if not ui_mounted:
        @application.get("/", tags=["Health"])
        async def root_info():
            return {
                "success": True,
                "message": "RoyalStore AI Service aktif (FastAPI Serverless Mode).",
                "data": {
                    "service": cfg.app_name,
                    "version": cfg.app_version,
                    "vision_model_ready": rag_store.vision.ready,
                    "gemini_configured": bool(cfg.gemini_api_key.strip()),
                    "telegram_configured": bool(cfg.telegram_bot_token.strip()),
                    "docs": "/docs",
                    "health": "/api/v1/health",
                    "endpoints": [
                        "/api/v1/health",
                        "/api/v1/ai/classify",
                        "/api/v1/vision/classify-clothing",
                        "/api/v1/intent/classify",
                        "/api/v1/rag/chat",
                        "/api/v1/rag/products",
                        "/api/v1/rag/sync-stock",
                        "/api/v1/restock/narrative",
                        "/api/v1/telegram/webhook",
                    ],
                },
            }

    return application


app = create_app()
