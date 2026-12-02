from __future__ import annotations

import base64
import io
from typing import Any

from PIL import Image

from app.schemas import IntentLabel, LLMProviderUsed, RagChatData, RetrievedProductItem
from app.services.intent_service import IntentClassifierService
from app.services.llm_service import LLMOrchestrator
from app.services.rag_store import MultimodalCatalogRAGStore, decode_image_from_input
from app.services.store_knowledge import GREETING_REPLY, ORDER_INFO_REPLY, STORE_INFO_REPLY
from app.services.telegram_service import TelegramService


class RoyalStoreChatPipeline:
    """Orkestrator terpadu untuk Intent Routing, Multimodal RAG, Fallback LLM, dan Eskalasi Keluhan."""

    def __init__(
        self,
        intent_service: IntentClassifierService,
        rag_store: MultimodalCatalogRAGStore,
        llm_service: LLMOrchestrator,
        telegram_service: TelegramService,
    ) -> None:
        self.intent_service = intent_service
        self.rag_store = rag_store
        self.llm_service = llm_service
        self.telegram_service = telegram_service

    def _build_owner_stock_summary(self) -> str:
        products = self.rag_store.list_products()
        habis = [p for p in products if p["stok_pcs"] == 0]
        menipis = [p for p in products if 0 < p["stok_pcs"] <= int(p.get("batas_menipis", 3))]
        lines = [
            f"Halo Kak Egi (Owner)! Berikut ringkasan stok tersinkron ({len(products)} produk total):",
            f"- **Stok Habis (0 pcs):** {len(habis)} produk",
            f"- **Stok Menipis (1–3 pcs):** {len(menipis)} produk",
        ]
        critical = habis + menipis
        if critical:
            lines.append("\nDaftar item kritis yang perlu diprioritaskan:")
            for p in critical[:8]:
                lines.append(
                    f"• {p['nama_produk']} ({p['warna']}, ukuran {p['ukuran']}): **{p['stok_pcs']} pcs** ({p['status_stok']})"
                )
        return "\n".join(lines)

    async def handle_chat(
        self,
        message: str,
        image_base64: str | None = None,
        image_url: str | None = None,
        image_pil: Image.Image | None = None,
        session_id: str | None = None,
        channel: str = "web",
        sender_username: str | None = None,
    ) -> RagChatData:
        pil_img = image_pil
        if pil_img is None and (image_base64 or image_url):
            try:
                pil_img = decode_image_from_input(image_base64=image_base64, image_url=image_url)
            except Exception:
                pil_img = None

        if image_base64 is None and pil_img is not None:
            buf = io.BytesIO()
            pil_img.convert("RGB").save(buf, format="JPEG")
            image_base64 = base64.b64encode(buf.getvalue()).decode("ascii")

        prediction = self.intent_service.predict(message, has_image=(pil_img is not None))
        intent = prediction.intent

        matched_items: list[RetrievedProductItem] = []
        recommended_items: list[RetrievedProductItem] = []
        provider_used = LLMProviderUsed.FALLBACK_RULE
        fallback_triggered = False
        fallback_reason: str | None = None
        complaint_forwarded = False

        if intent == IntentLabel.KELUHAN:
            complaint_forwarded = await self.telegram_service.forward_complaint(
                message_text=message,
                channel=channel,
                sender_username=sender_username,
                session_id=session_id,
            )
            status_note = (
                "Keluhan Kakak sudah kami teruskan langsung ke grup admin/pemilik Royal Thrift Store."
                if complaint_forwarded
                else "Keluhan Kakak sudah kami catat untuk segera diteruskan ke tim pemilik Royal Thrift Store."
            )
            reply = (
                "Mohon maaf atas ketidaknyamanannya ya Kak. "
                f"{status_note} Tim kami akan segera menghubungi Kakak untuk solusi terbaik (pengecekan/retur)."
            )

        elif intent == IntentLabel.INFO_PEMESANAN:
            gen = await self.llm_service.generate_conversational_reply(
                intent_label=intent.value,
                user_message=message,
                facts=ORDER_INFO_REPLY,
                fallback_text=ORDER_INFO_REPLY,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.INFO_TOKO:
            gen = await self.llm_service.generate_conversational_reply(
                intent_label=intent.value,
                user_message=message,
                facts=STORE_INFO_REPLY,
                fallback_text=STORE_INFO_REPLY,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.SAPAAN_UMUM:
            gen = await self.llm_service.generate_conversational_reply(
                intent_label=intent.value,
                user_message=message,
                facts=GREETING_REPLY,
                fallback_text=GREETING_REPLY,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.PERMINTAAN_OWNER:
            reply = self._build_owner_stock_summary()

        elif intent == IntentLabel.TANYA_PRODUK:
            raw_matches, image_hints = self.rag_store.search_products(
                query_text=message,
                image=pil_img,
                top_k=5,
            )
            raw_alternatives: list[dict[str, Any]] = []
            if raw_matches and int(raw_matches[0]["stok_pcs"]) <= 0:
                raw_alternatives = self.rag_store.find_stock_alternatives(raw_matches[0], max_alternatives=3)

            matched_items = [
                RetrievedProductItem(
                    product_id=p["id"],
                    nama_produk=p["nama_produk"],
                    nama_kategori=p["nama_kategori"],
                    warna=p["warna"],
                    ukuran=p["ukuran"],
                    stok_pcs=p["stok_pcs"],
                    status_stok=p["status_stok"],
                    foto_url=p.get("foto_url"),
                    score=p["score"],
                )
                for p in raw_matches
            ]
            recommended_items = [
                RetrievedProductItem(
                    product_id=a["id"],
                    nama_produk=a["nama_produk"],
                    nama_kategori=a["nama_kategori"],
                    warna=a["warna"],
                    ukuran=a["ukuran"],
                    stok_pcs=a["stok_pcs"],
                    status_stok=a["status_stok"],
                    foto_url=a.get("foto_url"),
                    score=a["score"],
                    recommendation_reason=a.get("recommendation_reason"),
                )
                for a in raw_alternatives
            ]
            gen = await self.llm_service.generate_catalog_reply(
                user_message=message,
                products=raw_matches,
                alternatives=raw_alternatives,
                image_hints=image_hints,
                image_base64=image_base64,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        else:  # IntentLabel.OOT -> Gemini Proprietary -> Local Model fallback (e.g., 429) -> Rule Guardrail
            gen = await self.llm_service.generate_oot_response(
                user_message=message,
                normalized_message=prediction.normalized_text,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        return RagChatData(
            reply=reply,
            intent=intent,
            user_type=prediction.user_type,
            confidence=prediction.confidence,
            provider_used=provider_used,
            fallback_triggered=fallback_triggered,
            fallback_reason=fallback_reason,
            complaint_forwarded=complaint_forwarded,
            matched_products=matched_items,
            recommended_alternatives=recommended_items,
        )

