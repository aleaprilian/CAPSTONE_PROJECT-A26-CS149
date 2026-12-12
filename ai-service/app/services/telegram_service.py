from __future__ import annotations

from datetime import datetime, timezone
import html
import logging
import re
from typing import Any

import httpx

from app.config import Settings

logger = logging.getLogger("royalstore-ai")


def _markdown_to_telegram_html(text: str) -> str:
    """Konversi aman Markdown sederhana (**bold**, *italic*, `code`) ke Telegram HTML agar rapi tanpa tanda bintang mentah."""
    escaped = html.escape(text, quote=False)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", escaped, flags=re.DOTALL)
    escaped = re.sub(r"`([^`\n]+)`", r"<code>\1</code>", escaped)
    escaped = re.sub(r"(?<!\*)\*([^\s*][^*]*?)\*(?!\*)", r"<i>\1</i>", escaped)
    return escaped


class TelegramService:
    """Integrasi Telegram Bot API untuk membalas pelanggan & meneruskan keluhan ke grup privat."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self.settings = settings
        self._external_client = http_client

    async def _get_client(self) -> tuple[httpx.AsyncClient, bool]:
        if self._external_client is not None:
            return self._external_client, False
        return httpx.AsyncClient(timeout=10.0), True

    async def send_message(self, chat_id: str | int, text: str) -> bool:
        token = self.settings.telegram_bot_token.strip()
        if not token or not str(chat_id).strip():
            logger.warning("Telegram send_message dilewati: TELEGRAM_BOT_TOKEN atau chat_id kosong.")
            return False

        safe_text = text[:4080] + "..." if len(text) > 4096 else text
        url = f"https://api.telegram.org/bot{token}/sendMessage"
        client, should_close = await self._get_client()
        try:
            formatted = _markdown_to_telegram_html(safe_text)
            if len(formatted) <= 4096:
                resp = await client.post(
                    url,
                    json={"chat_id": chat_id, "text": formatted, "parse_mode": "HTML"},
                    timeout=10.0,
                )
                if resp.status_code == 200:
                    return True
                logger.warning(
                    "Telegram sendMessage HTML gagal (HTTP %s) untuk chat_id=%s, fallback ke plain text: %s",
                    resp.status_code,
                    chat_id,
                    resp.text[:300],
                )
            # Fallback otomatis ke plain text jika HTML ditolak atau melampaui batas 4096 karakter
            fallback_plain = re.sub(r"\*\*(.+?)\*\*", r"\1", safe_text)
            fallback_plain = fallback_plain[:4090] + "..." if len(fallback_plain) > 4096 else fallback_plain
            resp_plain = await client.post(
                url,
                json={"chat_id": chat_id, "text": fallback_plain},
                timeout=10.0,
            )
            if resp_plain.status_code != 200:
                logger.warning(
                    "Telegram sendMessage gagal (HTTP %s) untuk chat_id=%s: %s",
                    resp_plain.status_code,
                    chat_id,
                    resp_plain.text[:300],
                )
                return False
            return True
        except httpx.HTTPError as exc:
            logger.warning("Telegram sendMessage network error untuk chat_id=%s: %s", chat_id, exc)
            return False
        finally:
            if should_close:
                await client.aclose()

    async def forward_complaint(
        self,
        message_text: str,
        channel: str,
        sender_username: str | None = None,
        session_id: str | None = None,
    ) -> bool:
        target_chat_id = self.settings.telegram_complaint_chat_id.strip()
        token = self.settings.telegram_bot_token.strip()
        if not token or not target_chat_id:
            return False

        timestamp = datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S %Z")
        sender_display = sender_username or session_id or "Pelanggan Anonim"
        alert_text = (
            "[LAPORAN KELUHAN PELANGGAN - ROYAL THRIFT STORE]\n"
            f"Waktu: {timestamp}\n"
            f"Kanal: {channel}\n"
            f"Pengirim: {sender_display}\n"
            f"Isi Keluhan:\n\"{message_text}\"\n\n"
            "Mohon segera ditindaklanjuti oleh tim admin/owner."
        )
        return await self.send_message(target_chat_id, alert_text)

    async def download_photo_bytes(self, file_id: str) -> bytes | None:
        token = self.settings.telegram_bot_token.strip()
        if not token or not file_id:
            return None

        client, should_close = await self._get_client()
        try:
            info_resp = await client.get(
                f"https://api.telegram.org/bot{token}/getFile",
                params={"file_id": file_id},
                timeout=10.0,
            )
            if info_resp.status_code != 200:
                return None
            file_path = info_resp.json().get("result", {}).get("file_path")
            if not file_path:
                return None
            dl_resp = await client.get(
                f"https://api.telegram.org/file/bot{token}/{file_path}",
                timeout=15.0,
            )
            if dl_resp.status_code != 200:
                return None
            return dl_resp.content
        except httpx.HTTPError:
            return None
        finally:
            if should_close:
                await client.aclose()

