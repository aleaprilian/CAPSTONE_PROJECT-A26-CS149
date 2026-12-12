from __future__ import annotations

import base64
import io
from typing import Any

from PIL import Image

from app.schemas import IntentLabel, LLMProviderUsed, RagChatData, RetrievedProductItem
from app.services.intent_service import IntentClassifierService
from app.services.llm_service import LLMOrchestrator
from app.services.memory_store import ConversationMemoryStore
from app.services.rag_store import MultimodalCatalogRAGStore, decode_image_from_input
from app.services.store_knowledge import GREETING_REPLY, ORDER_INFO_REPLY, STORE_INFO_REPLY
from app.services.telegram_service import TelegramService
from app.services.text_normalization import normalize_indonesian_text

_COMPLAINT_DETAIL_KEYWORDS = {
    "robek",
    "rusak",
    "noda",
    "berlubang",
    "cacat",
    "salah",
    "ketuker",
    "kurang",
    "lama",
    "macet",
    "copot",
    "patah",
    "apek",
    "bau",
    "pudar",
    "nyasar",
    "kecewa",
    "error",
    "hilang",
    "batal",
    "lepas",
    "melar",
    "lembab",
    "kotor",
    "belum",
    "kecil",
    "besar",
    "tidak sesuai",
}


def _is_meta_complaint_without_details(normalized_text: str) -> bool:
    """Mendeteksi jika user baru bilang 'ingin mengajukan keluhan' tanpa detail masalahnya."""
    if any(kw in normalized_text for kw in _COMPLAINT_DETAIL_KEYWORDS):
        return False
    words = normalized_text.split()
    return len(words) <= 7


class RoyalStoreChatPipeline:
    """Orkestrator terpadu untuk Intent Routing, Memory, Multimodal RAG, Fallback LLM, dan Eskalasi Keluhan."""

    def __init__(
        self,
        intent_service: IntentClassifierService,
        rag_store: MultimodalCatalogRAGStore,
        llm_service: LLMOrchestrator,
        telegram_service: TelegramService,
        memory_store: ConversationMemoryStore | None = None,
    ) -> None:
        self.intent_service = intent_service
        self.rag_store = rag_store
        self.llm_service = llm_service
        self.telegram_service = telegram_service
        self.memory_store = memory_store or ConversationMemoryStore()

    def _build_owner_stock_summary(self, owner_name: str | None = None) -> str:
        products = self.rag_store.list_products()
        habis = [p for p in products if int(p.get("stok_pcs", 0)) <= 0]
        menipis = [
            p for p in products
            if 0 < int(p.get("stok_pcs", 0)) <= int(p.get("batas_menipis", 3))
        ]
        tersedia = [
            p for p in products
            if int(p.get("stok_pcs", 0)) > int(p.get("batas_menipis", 3))
        ]
        total_unit = sum(int(p.get("stok_pcs", 0)) for p in products)
        clean_owner = (owner_name or "").strip()
        if clean_owner and clean_owner.lower() not in {"owner", "admin", "pemilik"}:
            sapaan = f"Halo Kak {clean_owner} (Owner)!"
        else:
            sapaan = "Halo Owner RoyalStore!"
        lines = [
            f"{sapaan} Berikut ringkasan stok internal tersinkron ({len(products)} varian, total **{total_unit} pcs**):",
            f"• **Stok Habis (0 pcs):** {len(habis)} varian",
            f"• **Stok Menipis (1–3 pcs):** {len(menipis)} varian",
            f"• **Stok Aman (>3 pcs):** {len(tersedia)} varian",
        ]
        critical = habis + menipis
        if critical:
            lines.append("\n**Daftar item prioritas restock:**")
            for p in critical[:10]:
                lines.append(
                    f"• **{p['nama_produk']}** ({p['nama_kategori']}, {p['warna']}, ukuran {p['ukuran']}): "
                    f"**{p['stok_pcs']} pcs** (*{p['status_stok']}*)"
                )
        else:
            lines.append("\nSemua stok saat ini dalam kondisi aman (tidak ada item habis/menipis).")
        return "\n".join(lines)

    @staticmethod
    def _build_owner_access_denied_reply(customer_name: str | None = None) -> str:
        greet = f"Halo Kak {customer_name}!" if customer_name else "Halo Kak!"
        return (
            f"{greet} Mohon maaf, fitur **ringkasan stok internal, laporan kritis, dan rekomendasi restock** "
            "hanya dapat diakses oleh **Owner/Admin Royal Thrift Store** ya.\n\n"
            "Sebagai pelanggan, Kakak bebas menanyakan ketersediaan pakaian "
            "(**Blouse, Cardigan, Kemeja, Dress, Rok, Celana**), meminta rekomendasi outfit, mengirim foto pakaian, "
            "cek info toko & cara pemesanan, atau menyampaikan keluhan!"
        )

    async def handle_chat(
        self,
        message: str,
        image_base64: str | None = None,
        image_url: str | None = None,
        image_pil: Image.Image | None = None,
        session_id: str | None = None,
        channel: str = "web",
        sender_username: str | None = None,
        history: list[dict[str, str]] | None = None,
        is_owner: bool = False,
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

        session = self.memory_store.get_session(session_id)
        conv_history = self.memory_store.get_history(session_id, external_history=history)
        customer_name = self.memory_store.resolve_customer_name(
            session_id=session_id,
            latest_message=message,
            sender_username=sender_username,
        )

        prediction = self.intent_service.predict(message, has_image=(pil_img is not None))
        intent = prediction.intent
        norm_msg = normalize_indonesian_text(message)

        # Jika turn sebelumnya admin meminta detail keluhan, anggap pesan lanjutan sebagai detail keluhan
        # apabila mengandung indikator keluhan atau bukan pertanyaan stok/OOT yang eksplisit.
        if session.awaiting_complaint_detail:
            has_complaint_cue = any(kw in norm_msg for kw in _COMPLAINT_DETAIL_KEYWORDS)
            is_explicit_stock_switch = intent == IntentLabel.TANYA_PRODUK and not has_complaint_cue and any(
                w in norm_msg for w in {"tersedia", "stok", "katalog", "berapa", "harga"}
            )
            if has_complaint_cue or (intent != IntentLabel.OOT and not is_explicit_stock_switch):
                intent = IntentLabel.KELUHAN

        matched_items: list[RetrievedProductItem] = []
        recommended_items: list[RetrievedProductItem] = []
        provider_used = LLMProviderUsed.FALLBACK_RULE
        fallback_triggered = False
        fallback_reason: str | None = None
        complaint_forwarded = False

        if intent == IntentLabel.KELUHAN:
            is_meta_only = (not session.awaiting_complaint_detail) and _is_meta_complaint_without_details(norm_msg)
            if is_meta_only:
                self.memory_store.set_awaiting_complaint(session_id, True)
                gen = await self.llm_service.generate_complaint_reply(
                    user_message=message,
                    awaiting_detail=True,
                    complaint_forwarded=False,
                    history=conv_history,
                    customer_name=customer_name,
                )
                reply = gen.text
                provider_used = gen.provider_used
                fallback_triggered = gen.fallback_triggered
                fallback_reason = gen.fallback_reason
            else:
                self.memory_store.set_awaiting_complaint(session_id, False)
                complaint_forwarded = await self.telegram_service.forward_complaint(
                    message_text=message,
                    channel=channel,
                    sender_username=customer_name or sender_username,
                    session_id=session_id,
                )
                gen = await self.llm_service.generate_complaint_reply(
                    user_message=message,
                    awaiting_detail=False,
                    complaint_forwarded=complaint_forwarded,
                    history=conv_history,
                    customer_name=customer_name,
                )
                reply = gen.text
                provider_used = gen.provider_used
                fallback_triggered = gen.fallback_triggered
                fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.INFO_PEMESANAN:
            gen = await self.llm_service.generate_conversational_reply(
                intent_label=intent.value,
                user_message=message,
                facts=ORDER_INFO_REPLY,
                fallback_text=ORDER_INFO_REPLY,
                history=conv_history,
                customer_name=customer_name,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.INFO_TOKO:
            avail_cats = ", ".join(self.rag_store.list_available_categories())
            store_facts = f"{STORE_INFO_REPLY}\nKategori aktif di katalog saat ini: {avail_cats}."
            gen = await self.llm_service.generate_conversational_reply(
                intent_label=intent.value,
                user_message=message,
                facts=store_facts,
                fallback_text=STORE_INFO_REPLY,
                history=conv_history,
                customer_name=customer_name,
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
                history=conv_history,
                customer_name=customer_name,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        elif intent == IntentLabel.PERMINTAAN_OWNER:
            if is_owner:
                reply = self._build_owner_stock_summary(owner_name=customer_name or sender_username)
            else:
                reply = self._build_owner_access_denied_reply(customer_name=customer_name)

        elif intent == IntentLabel.TANYA_PRODUK:
            search_query = message
            if (
                session.last_product_context
                and len(message.split()) <= 4
                and any(w in message.lower() for w in {"ukuran", "size", "warna", "stok", "ready", "brp", "berapa", "itu", "nya"})
            ):
                search_query = f"{session.last_product_context} {message}"

            raw_matches, image_hints = self.rag_store.search_products(
                query_text=search_query,
                image=pil_img,
                top_k=5,
            )
            raw_alternatives: list[dict[str, Any]] = []
            if raw_matches:
                self.memory_store.set_last_product_context(session_id, raw_matches[0]["nama_produk"])
                if int(raw_matches[0]["stok_pcs"]) <= 0:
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
                available_categories=self.rag_store.list_available_categories(),
                image_hints=image_hints,
                image_base64=image_base64,
                history=conv_history,
                customer_name=customer_name,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        else:  # IntentLabel.OOT -> Gemini Proprietary -> Local Model fallback (e.g., 429) -> Rule Guardrail
            gen = await self.llm_service.generate_oot_response(
                user_message=message,
                normalized_message=prediction.normalized_text,
                history=conv_history,
                customer_name=customer_name,
            )
            reply = gen.text
            provider_used = gen.provider_used
            fallback_triggered = gen.fallback_triggered
            fallback_reason = gen.fallback_reason

        self.memory_store.append_turn(session_id, message, reply)

        from app.schemas import UserType

        resolved_user_type = UserType.OWNER if is_owner else UserType.CUSTOMER

        return RagChatData(
            reply=reply,
            intent=intent,
            user_type=resolved_user_type,
            confidence=prediction.confidence,
            provider_used=provider_used,
            fallback_triggered=fallback_triggered,
            fallback_reason=fallback_reason,
            complaint_forwarded=complaint_forwarded,
            matched_products=matched_items,
            recommended_alternatives=recommended_items,
        )
