from __future__ import annotations

import threading
from dataclasses import dataclass, field


@dataclass
class SessionState:
    history: list[dict[str, str]] = field(default_factory=list)
    awaiting_complaint_detail: bool = False
    last_product_context: str | None = None


class ConversationMemoryStore:
    """Menyimpan riwayat percakapan multi-turn dan status alur per session_id."""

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

