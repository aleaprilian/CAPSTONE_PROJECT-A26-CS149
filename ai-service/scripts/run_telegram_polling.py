#!/usr/bin/env python3
"""Helper polling Telegram untuk pengujian lokal tanpa URL webhook HTTPS publik."""

from __future__ import annotations

import asyncio
import io
import sys
from pathlib import Path

import httpx
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import get_settings
from app.services.chat_pipeline import RoyalStoreChatPipeline
from app.services.intent_service import IntentClassifierService
from app.services.llm_service import LLMOrchestrator
from app.services.rag_store import MultimodalCatalogRAGStore
from app.services.telegram_service import TelegramService


async def main() -> None:
    cfg = get_settings()
    if not cfg.telegram_bot_token.strip():
        raise SystemExit("TELEGRAM_BOT_TOKEN wajib diisi di .env sebelum menjalankan polling.")

    intent_service = IntentClassifierService(
        cfg.artifacts_dir,
        allow_transformer=cfg.use_transformer_embeddings,
        intent_finetuned_dir=cfg.intent_finetuned_dir,
        intent_hf_repo_id=cfg.intent_hf_repo_id,
        intent_apply_slang_norm=cfg.intent_apply_slang_norm,
        admin_chat_ids=cfg.telegram_admin_chat_ids,
    )
    rag_store = MultimodalCatalogRAGStore(
        cfg.vector_store_dir,
        embedding_model=cfg.embedding_model,
        use_transformer=cfg.use_transformer_embeddings,
    )
    llm_service = LLMOrchestrator(cfg)
    telegram_service = TelegramService(cfg)
    pipeline = RoyalStoreChatPipeline(intent_service, rag_store, llm_service, telegram_service)

    token = cfg.telegram_bot_token.strip()
    offset = 0
    print("RoyalStore Telegram Polling aktif. Tekan Ctrl+C untuk berhenti.")

    async with httpx.AsyncClient(timeout=35.0) as client:
        while True:
            try:
                resp = await client.get(
                    f"https://api.telegram.org/bot{token}/getUpdates",
                    params={"offset": offset, "timeout": 25},
                )
                if resp.status_code != 200:
                    await asyncio.sleep(3)
                    continue
                for upd in resp.json().get("result", []):
                    offset = upd["update_id"] + 1
                    msg = upd.get("message") or {}
                    chat_id = msg.get("chat", {}).get("id")
                    if not chat_id:
                        continue
                    sender = msg.get("from", {})
                    username = sender.get("username") or sender.get("first_name") or str(chat_id)
                    text = (msg.get("text") or msg.get("caption") or "").strip()

                    pil_img = None
                    if msg.get("photo"):
                        photo_bytes = await telegram_service.download_photo_bytes(msg["photo"][-1]["file_id"])
                        if photo_bytes:
                            pil_img = Image.open(io.BytesIO(photo_bytes))
                        if not text:
                            text = "min ada baju mirip foto ini gak?"

                    res = await pipeline.handle_chat(
                        message=text or "halo min",
                        image_pil=pil_img,
                        session_id=f"tg-{chat_id}",
                        channel="telegram",
                        sender_username=username,
                        chat_id=chat_id,
                    )
                    await telegram_service.send_message(chat_id, res.reply)
                    print(
                        f"[{username} | chat_id={chat_id} | user_type={res.user_type.value}] "
                        f"intent={res.intent.value} complaint_fwd={res.complaint_forwarded}"
                    )
            except asyncio.CancelledError:
                break
            except Exception as exc:
                print(f"Polling error: {exc}")
                await asyncio.sleep(3)


if __name__ == "__main__":
    asyncio.run(main())

