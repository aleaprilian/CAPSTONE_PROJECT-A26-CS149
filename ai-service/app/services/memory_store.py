from __future__ import annotations

import re
import threading
from dataclasses import dataclass, field

_NAME_INTRO_PATTERNS = (
    re.compile(r"\b(?:nama\s+(?:saya|aku|ku|gw|gue)|perkenalkan\s+(?:saya|aku)|kenalin\s+(?:saya|aku)|panggil\s+(?:saya|aku))\s+(?:adalah\s+)?([A-Za-z][A-Za-z'\-]{1,24})\b", re.IGNORECASE),
    re.compile(r"^(?:halo|hai|hi|pagi|siang|sore|malam)?[,!\s]*(?:saya|aku)\s+([A-Za-z][A-Za-z'\-]{1,24})(?:\s*[.,!]|$)", re.IGNORECASE),
)

_NON_NAME_WORDS = {
    "mau", "ingin", "butuh", "cari", "lagi", "sudah", "belum", "tidak", "ga", "gak", "nggak",
    "kecewa", "komplain", "keluhan", "tanya", "pesan", "order", "beli", "kirim", "cek",
    "pelanggan", "customer", "admin", "min", "kak", "kakak", "disini", "di", "dari",
}


def extract_introduced_name(text: str) -> str | None:
    """Mengekstrak nama panggilan jika pengguna memperkenalkan dirinya di chat."""
    if not text:
        return None
    for pattern in _NAME_INTRO_PATTERNS:
        m = pattern.search(text.strip())
        if m:
            candidate = m.group(1).strip()
            if candidate.lower() not in _NON_NAME_WORDS and len(candidate) >= 2:
                return candidate.capitalize()
    return None


def clean_sender_username(sender_username: str | None) -> str | None:
    if not sender_username:
        return None
    cleaned = sender_username.strip().lstrip("@").strip()
    if not cleaned or cleaned.lower() in {"anonymous", "anon", "unknown", "user", "gradio-web-ui"}:
        return None
    return cleaned


@dataclass
class SessionState:
    history: list[dict[str, str]] = field(default_factory=list)
    awaiting_complaint_detail: bool = False
    last_product_context: str | None = None
    customer_name: str | None = None


class ConversationMemoryStore:
    """Menyimpan riwayat percakapan multi-turn, nama pelanggan, dan status alur per session_id."""

    def __init__(self, max_turns: int = 10) -> None:
        self.max_turns = max_turns
        self._lock = threading.RLock()
        self._sessions: dict[str, SessionState] = {}

    def get_session(self, session_id: str | None) -> SessionState:
        key = (session_id or "default").strip() or "default"
        with self._lock:
            if key not in self._sessions:
                self._sessions[key] = SessionState()
            return self._sessions[key]

    def resolve_customer_name(
        self,
        session_id: str | None,
        latest_message: str,
        sender_username: str | None = None,
    ) -> str | None:
        """Prioritas: nama yang diperkenalkan user -> sender_username (Telegram/API) -> None."""
        sess = self.get_session(session_id)
        with self._lock:
            intro = extract_introduced_name(latest_message)
            if intro:
                sess.customer_name = intro
            if sess.customer_name:
                return sess.customer_name
            tg_user = clean_sender_username(sender_username)
            if tg_user:
                return tg_user
            return None

    def get_history(self, session_id: str | None, external_history: list[dict[str, str]] | None = None) -> list[dict[str, str]]:
        sess = self.get_session(session_id)
        with self._lock:
            if external_history and not sess.history:
                return list(external_history[-self.max_turns :])
            return list(sess.history[-self.max_turns :])

    def append_turn(self, session_id: str | None, user_msg: str, assistant_msg: str) -> None:
        sess = self.get_session(session_id)
        with self._lock:
            sess.history.append({"role": "user", "content": user_msg})
            sess.history.append({"role": "assistant", "content": assistant_msg})
            if len(sess.history) > self.max_turns * 2:
                sess.history = sess.history[-(self.max_turns * 2) :]

    def set_awaiting_complaint(self, session_id: str | None, value: bool) -> None:
        sess = self.get_session(session_id)
        with self._lock:
            sess.awaiting_complaint_detail = value

    def set_last_product_context(self, session_id: str | None, product_hint: str | None) -> None:
        sess = self.get_session(session_id)
        with self._lock:
            sess.last_product_context = product_hint

    def reset_session(self, session_id: str | None) -> None:
        key = (session_id or "default").strip() or "default"
        with self._lock:
            self._sessions.pop(key, None)
