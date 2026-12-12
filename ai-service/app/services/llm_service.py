from __future__ import annotations

import base64
import json
import re
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import Settings
from app.schemas import LLMProviderUsed, NarrativePoint, RestockForecastInput
from app.services.store_knowledge import ORDER_INFO_REPLY


class LLMError(Exception):
    def __init__(self, message: str, status_code: int | None = None, is_rate_limit: bool = False) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.is_rate_limit = is_rate_limit


@dataclass
class LLMGenerationResult:
    text: str
    provider_used: LLMProviderUsed
    fallback_triggered: bool
    fallback_reason: str | None = None


STORE_GUARDRAIL_SYSTEM_PROMPT = (
    "Kamu adalah asisten virtual resmi **Royal Thrift Store**, toko pakaian thrift fashion (Blouse, Cardigan, Kemeja, Dress, Rok, Celana). "
    "Jawab SELALU dalam Bahasa Indonesia yang ramah, sopan, dan ringkas. "
    "ATURAN KETAT:\n"
    "1. JANGAN pernah membahas atau mengarang informasi harga, modal, diskon, atau margin keuntungan.\n"
    "2. Untuk pertanyaan di luar konteks toko pakaian/thrift (seperti pemrograman, matematika, resep, politik, berita umum, tugas kuliah), "
    "TOLAK dengan sangat sopan bahwa kamu hanya dapat membantu seputar katalog produk, ketersediaan stok, ukuran, pemesanan, info toko, dan keluhan Royal Thrift Store."
)

CATALOG_CHAT_SYSTEM_PROMPT = (
    "Kamu adalah operator admin manusia yang ramah di **Royal Thrift Store**. "
    "Jawab dalam Bahasa Indonesia yang luwes, hangat, tidak kaku, dan terasa seperti chat admin sungguhan (maksimal 6 baris). "
    "ATURAN WAJIB:\n"
    "1. Gunakan HANYA data produk, angka `stok_pcs`, dan rekomendasi alternatif yang diberikan pada konteks — jangan mengarang produk atau angka stok.\n"
    "2. JANGAN pernah menyebut atau mengarang harga, modal, diskon, atau margin keuntungan.\n"
    "3. Jika produk yang dicari stoknya 0 pcs (Habis), sampaikan dengan sopan bahwa item tersebut habis lalu tawarkan alternatif tersedia (tipe/ukuran sama beda warna atau fashion sejenis) yang ada di konteks.\n"
    "4. Jika produk tersedia (stok > 0), jelaskan stoknya lalu sertakan info pemesanan secara jelas (WhatsApp +62 852-7196-8290, DM Instagram, atau langsung ke Toko Offline).\n"
    "5. DILARANG keras menggunakan teks placeholder seperti `[Nama Pelanggan]` atau `[Nama]`. Gunakan nama pelanggan jika diberikan, atau cukup sapa `Kak`."
)

OPERATOR_CONVERSATION_SYSTEM_PROMPT = (
    "Kamu adalah operator admin manusia yang ramah dan membantu di **Royal Thrift Store**. "
    "Jawab dalam Bahasa Indonesia yang luwes, hangat, sopan, dan alami seperti percakapan admin sungguhan. "
    "ATURAN KETAT:\n"
    "1. Jawab langsung sesuai maksud pesan terbaru pelanggan dan pertahankan konteks percakapan sebelumnya.\n"
    "2. Berpegang HANYA pada fakta toko di konteks — JANGAN mengarang produk atau mengklaim item tertentu tersedia jika tidak dikonfirmasi oleh katalog.\n"
    "3. DILARANG keras menyebut atau mengarang harga, biaya, diskon, atau margin keuntungan.\n"
    "4. DILARANG keras menggunakan teks placeholder seperti `[Nama Pelanggan]` atau `[Nama]`. Gunakan nama pelanggan jika diberikan, atau cukup sapa `Kak`."
)

COMPLAINT_SYSTEM_PROMPT = (
    "Kamu adalah operator admin manusia yang empatik dan sigap di **Royal Thrift Store**. "
    "Balas dalam Bahasa Indonesia yang ramah, menenangkan, dan natural seperti operator toko sungguhan. "
    "ATURAN WAJIB:\n"
    "1. Jika pelanggan baru menyampaikan niat mengeluh tanpa detail masalah (misalnya 'saya ingin mengajukan keluhan'), "
    "sapa dengan sopan dan persilakan pelanggan menuliskan detail keluhannya agar segera diteruskan ke admin/owner.\n"
    "2. Jika pelanggan sudah menuliskan detail keluhan dan sudah diteruskan ke admin/owner, sampaikan permohonan maaf dengan tulus "
    "dan konfirmasi bahwa keluhan tersebut sudah diteruskan ke admin/tim Royal Thrift Store untuk segera ditindaklanjuti.\n"
    "3. DILARANG keras menggunakan teks placeholder seperti `[Nama Pelanggan]` atau `[Nama]`. Gunakan nama pelanggan jika diberikan, atau cukup sapa `Kak`."
)

RESTOCK_NARRATIVE_SYSTEM_PROMPT = (
    "Kamu adalah asisten analis stok untuk pemilik **Royal Thrift Store** (Egi). "
    "Ubah data stok dan prediksi permintaan 7 hari menjadi poin-poin rekomendasi restock mingguan dalam Bahasa Indonesia. "
    "DILARANG menyebut nominal harga, biaya, omzet, atau margin keuntungan. "
    "Kembalikan JSON array valid berisi 2 sampai 4 objek dengan format tepat: "
    '[{"judul": "...", "isi": "..."}].\n\n'
    "Contoh output:\n"
    '[{"judul": "Prioritas Restock Kritis", "isi": "Segera tambah stok Celana Jeans Highwaist (L) dan Blouse Lengan Balon (L) karena sisa stok menipis sedangkan prediksi permintaan 7 hari cukup tinggi."}, '
    '{"judul": "Pemantauan Kategori Stabil", "isi": "Kategori Rok dan Kemeja Biru Tua masih dalam status Tersedia dan aman untuk 1 minggu ke depan."}]'
)


class LLMOrchestrator:
    """Mengelola pemanggilan Gemini Proprietary API serta fallback otomatis ke model lokal / rule-based."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self.settings = settings
        self._external_client = http_client

    async def _get_client(self) -> tuple[httpx.AsyncClient, bool]:
        if self._external_client is not None:
            return self._external_client, False
        return httpx.AsyncClient(timeout=self.settings.llm_timeout_seconds), True

    async def call_gemini(
        self,
        prompt: str,
        system_instruction: str,
        image_base64: str | None = None,
        history: list[dict[str, str]] | None = None,
    ) -> str:
        api_key = self.settings.gemini_api_key.strip()
        if not api_key:
            raise LLMError("GEMINI_API_KEY belum dikonfigurasi.", status_code=None, is_rate_limit=False)

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.settings.gemini_model}:generateContent"
        )
        contents: list[dict[str, Any]] = []
        for h in (history or [])[-8:]:
            role = "model" if h.get("role") == "assistant" else "user"
            content_text = str(h.get("content", "")).strip()
            if content_text:
                contents.append({"role": role, "parts": [{"text": content_text}]})

        parts: list[dict[str, Any]] = [{"text": prompt}]
        if image_base64:
            raw_b64 = image_base64.split(",", 1)[1] if "," in image_base64 and image_base64.startswith("data:") else image_base64
            parts.append({"inline_data": {"mime_type": "image/jpeg", "data": raw_b64.strip()}})
        contents.append({"role": "user", "parts": parts})

        body = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.3, "maxOutputTokens": 512},
        }

        client, should_close = await self._get_client()
        try:
            resp = await client.post(
                url,
                params={"key": api_key},
                json=body,
                timeout=self.settings.llm_timeout_seconds,
            )
            if resp.status_code == 429:
                raise LLMError("Kuota API Gemini mencapai batas (HTTP 429).", status_code=429, is_rate_limit=True)
            if resp.status_code >= 400:
                is_rl = "quota" in resp.text.lower() or "rate" in resp.text.lower()
                raise LLMError(
                    f"Gemini API error HTTP {resp.status_code}: {resp.text[:200]}",
                    status_code=resp.status_code,
                    is_rate_limit=is_rl,
                )
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise LLMError("Respons Gemini tidak memiliki kandidat teks.")
            content_parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in content_parts).strip()
            if not text:
                raise LLMError("Teks respons Gemini kosong.")
            return text
        except httpx.TimeoutException as exc:
            raise LLMError(f"Timeout menghubungi Gemini API ({type(exc).__name__}): {exc}") from exc
        except httpx.HTTPError as exc:
            raise LLMError(f"Kesalahan jaringan ke Gemini API ({type(exc).__name__}): {exc}") from exc
        finally:
            if should_close:
                await client.aclose()

    async def call_local_llm(
        self,
        prompt: str,
        system_instruction: str,
        history: list[dict[str, str]] | None = None,
    ) -> str:
        base_url = self.settings.local_llm_base_url.strip().rstrip("/")
        if not base_url:
            raise LLMError("LOCAL_LLM_BASE_URL belum dikonfigurasi.")

        local_timeout = httpx.Timeout(
            timeout=self.settings.local_llm_timeout_seconds,
            connect=5.0,
        )
        messages: list[dict[str, str]] = [{"role": "system", "content": system_instruction}]
        for h in (history or [])[-8:]:
            role = "assistant" if h.get("role") == "assistant" else "user"
            content_text = str(h.get("content", "")).strip()
            if content_text:
                messages.append({"role": role, "content": content_text})
        messages.append({"role": "user", "content": prompt})

        client, should_close = await self._get_client()
        api_key = self.settings.local_llm_api_key.strip()
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}

        if base_url.endswith("/v1/chat/completions"):
            openai_url = base_url
        elif base_url.endswith("/v1"):
            openai_url = f"{base_url}/chat/completions"
        else:
            openai_url = f"{base_url}/v1/chat/completions"

        openai_payload = {
            "model": self.settings.local_llm_model,
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": 512,
        }

        try:
            # Jika memakai provider OpenAI-compatible (ada API key atau URL berakhiran /v1),
            # langsung hit endpoint /chat/completions; selain itu coba Ollama (/api/chat) dulu.
            if api_key or base_url.endswith("/v1") or base_url.endswith("/v1/chat/completions"):
                resp = await client.post(
                    openai_url,
                    headers=headers,
                    json=openai_payload,
                    timeout=local_timeout,
                )
            else:
                ollama_url = f"{base_url}/api/chat"
                payload = {
                    "model": self.settings.local_llm_model,
                    "messages": messages,
                    "stream": False,
                    "options": {"num_predict": 256, "temperature": 0.3},
                }
                resp = await client.post(
                    ollama_url,
                    json=payload,
                    timeout=local_timeout,
                )
                if resp.status_code == 404:
                    resp = await client.post(
                        openai_url,
                        headers=headers,
                        json=openai_payload,
                        timeout=local_timeout,
                    )
            if resp.status_code >= 400:
                raise LLMError(
                    f"Local LLM error HTTP {resp.status_code}: {resp.text[:200]}",
                    status_code=resp.status_code,
                )
            data = resp.json()
            # Parse Ollama response
            if isinstance(data.get("message"), dict) and data["message"].get("content"):
                raw_msg = str(data["message"]["content"])
                cleaned = re.sub(r"<think>.*?</think>\s*", "", raw_msg, flags=re.DOTALL).strip()
                return cleaned or raw_msg.strip()
            # Parse OpenAI-compatible response
            choices = data.get("choices") or []
            if choices:
                msg = choices[0].get("message", {}).get("content", "")
                if msg:
                    cleaned = re.sub(r"<think>.*?</think>\s*", "", str(msg), flags=re.DOTALL).strip()
                    return cleaned or str(msg).strip()
            raise LLMError("Respons model lokal kosong atau format tidak dikenali.")
        except httpx.ConnectTimeout as exc:
            raise LLMError(
                f"Koneksi ke model lokal ({base_url}) timeout dalam sekian detik. Pastikan server Ollama/LLM berjalan dan dapat dijangkau."
            ) from exc
        except httpx.TimeoutException as exc:
            raise LLMError(
                f"Timeout menunggu respons model lokal ({type(exc).__name__}, batas {self.settings.local_llm_timeout_seconds:.0f}s): {exc}"
            ) from exc
        except httpx.HTTPError as exc:
            raise LLMError(f"Model lokal tidak dapat dijangkau ({type(exc).__name__}): {exc}") from exc
        finally:
            if should_close:
                await client.aclose()

    @staticmethod
    def _customer_address_instruction(customer_name: str | None) -> str:
        if customer_name:
            return (
                f"Nama/username pelanggan saat ini adalah `{customer_name}`. "
                f"Sapa pelanggan secara alami dengan nama tersebut (misalnya `Halo Kak {customer_name}!`), jangan gunakan placeholder kurung siku."
            )
        return "Pelanggan belum menyebutkan nama. Sapa cukup dengan `Kak` (jangan pernah menulis `[Nama Pelanggan]` atau `[Nama]`)."

    async def generate_oot_response(
        self,
        user_message: str,
        normalized_message: str,
        history: list[dict[str, str]] | None = None,
        customer_name: str | None = None,
    ) -> LLMGenerationResult:
        """OOT routing: coba Gemini proprietary -> jika 429/limit/gagal fallback ke local model -> rule guardrail."""
        name_note = self._customer_address_instruction(customer_name)
        greet = f"Maaf Kak {customer_name}," if customer_name else "Maaf Kak,"
        prompt = (
            f"{name_note}\n"
            f"Pesan pengguna: \"{user_message}\"\n"
            f"(Normalisasi: \"{normalized_message}\")\n"
            "Pesan ini terdeteksi di luar topik Royal Thrift Store. "
            "Sampaikan penolakan dengan sopan dan ramah dalam Bahasa Indonesia, lalu arahkan kembali ke topik "
            "katalog pakaian thrift, ukuran, stok, pemesanan, atau info toko."
        )
        fallback_reason: str | None = None
        try:
            text = await self.call_gemini(prompt, STORE_GUARDRAIL_SYSTEM_PROMPT, history=history)
            return LLMGenerationResult(
                text=text,
                provider_used=LLMProviderUsed.GEMINI_PROPRIETARY,
                fallback_triggered=False,
            )
        except LLMError as gem_err:
            fallback_reason = str(gem_err)

        try:
            text = await self.call_local_llm(prompt, STORE_GUARDRAIL_SYSTEM_PROMPT, history=history)
            return LLMGenerationResult(
                text=text,
                provider_used=LLMProviderUsed.LOCAL_MODEL,
                fallback_triggered=True,
                fallback_reason=fallback_reason,
            )
        except LLMError as local_err:
            combined_reason = f"{fallback_reason}; Local LLM: {local_err}"
            rule_reply = (
                f"{greet} pertanyaan tersebut di luar topik layanan **Royal Thrift Store** ya. "
                "Saya khusus membantu informasi katalog pakaian thrift (Blouse, Cardigan, Kemeja, Dress, Rok, Celana), "
                "ketersediaan stok & ukuran, cara pemesanan, info toko, dan penerusan keluhan. "
                "Ada pakaian atau ukuran tertentu yang ingin dicek hari ini?"
            )
            return LLMGenerationResult(
                text=rule_reply,
                provider_used=LLMProviderUsed.FALLBACK_RULE,
                fallback_triggered=True,
                fallback_reason=combined_reason,
            )

    async def _generate_with_llm_chain(
        self,
        prompt: str,
        system_instruction: str,
        fallback_text: str,
        image_base64: str | None = None,
        history: list[dict[str, str]] | None = None,
    ) -> LLMGenerationResult:
        """Coba Gemini (jika key terisi) -> fallback ke Local LLM -> fallback rule deterministik."""
        fallback_reason: str | None = None
        gemini_attempted = bool(self.settings.gemini_api_key.strip())

        if gemini_attempted:
            try:
                text = await self.call_gemini(prompt, system_instruction, image_base64=image_base64, history=history)
                return LLMGenerationResult(
                    text=text,
                    provider_used=LLMProviderUsed.GEMINI_PROPRIETARY,
                    fallback_triggered=False,
                )
            except LLMError as exc:
                fallback_reason = str(exc)

        if self.settings.local_llm_base_url.strip():
            try:
                text = await self.call_local_llm(prompt, system_instruction, history=history)
                return LLMGenerationResult(
                    text=text,
                    provider_used=LLMProviderUsed.LOCAL_MODEL,
                    fallback_triggered=gemini_attempted,
                    fallback_reason=fallback_reason,
                )
            except LLMError as local_exc:
                fallback_reason = f"{fallback_reason}; Local LLM: {local_exc}" if fallback_reason else f"Local LLM: {local_exc}"

        return LLMGenerationResult(
            text=fallback_text,
            provider_used=LLMProviderUsed.FALLBACK_RULE,
            fallback_triggered=bool(fallback_reason),
            fallback_reason=fallback_reason,
        )

    async def generate_conversational_reply(
        self,
        intent_label: str,
        user_message: str,
        facts: str,
        fallback_text: str,
        history: list[dict[str, str]] | None = None,
        customer_name: str | None = None,
    ) -> LLMGenerationResult:
        name_note = self._customer_address_instruction(customer_name)
        prompt = (
            f"{name_note}\n"
            f"Intent terdeteksi: {intent_label}\n"
            f"Pesan terbaru pelanggan: \"{user_message}\"\n\n"
            f"Fakta resmi toko yang wajib dijadikan acuan:\n{facts}\n\n"
            "Balas langsung pesan terbaru pelanggan dengan gaya bahasa operator toko yang ramah, alami, dan ringkas dalam Bahasa Indonesia."
        )
        return await self._generate_with_llm_chain(
            prompt=prompt,
            system_instruction=OPERATOR_CONVERSATION_SYSTEM_PROMPT,
            fallback_text=fallback_text,
            history=history,
        )

    async def generate_complaint_reply(
        self,
        user_message: str,
        awaiting_detail: bool,
        complaint_forwarded: bool,
        history: list[dict[str, str]] | None = None,
        customer_name: str | None = None,
    ) -> LLMGenerationResult:
        name_note = self._customer_address_instruction(customer_name)
        greet = f"Halo Kak {customer_name}!" if customer_name else "Halo Kak!"
        apology_greet = f"Mohon maaf atas ketidaknyamanannya ya Kak {customer_name}." if customer_name else "Mohon maaf atas ketidaknyamanannya ya Kak."
        if awaiting_detail:
            prompt = (
                f"{name_note}\n"
                f"Pesan pelanggan: \"{user_message}\"\n\n"
                "Pelanggan baru menyampaikan niat mengajukan keluhan, namun belum menuliskan detail masalahnya. "
                "Balas dengan ramah & sopan dalam Bahasa Indonesia (seperti operator toko sungguhan), "
                "persilakan pelanggan menuliskan keluhan atau kendalanya secara jelas agar segera diteruskan ke admin/owner."
            )
            fallback = (
                f"{greet} Mohon maaf atas ketidaknyamanannya ya. Silakan tulis detail keluhannya di sini "
                "(misalnya nama produk dan kendalanya), nanti langsung kami teruskan ke admin/owner Royal Thrift Store ya."
            )
        else:
            status_text = (
                "Keluhan sudah langsung diteruskan ke grup/channel Telegram privat admin & pemilik toko."
                if complaint_forwarded
                else "Keluhan sudah dicatat untuk segera diteruskan ke admin & pemilik toko."
            )
            prompt = (
                f"{name_note}\n"
                f"Detail keluhan pelanggan: \"{user_message}\"\n"
                f"Status sistem: {status_text}\n\n"
                "Balas dengan empati dalam Bahasa Indonesia, sampaikan permohonan maaf, dan konfirmasi bahwa keluhan sudah diteruskan ke admin."
            )
            fallback = (
                f"{apology_greet} "
                f"{'Keluhan Kakak sudah kami teruskan langsung ke grup admin/pemilik Royal Thrift Store.' if complaint_forwarded else 'Keluhan Kakak sudah kami catat untuk segera diteruskan ke tim pemilik Royal Thrift Store.'} "
                "Tim kami akan segera menindaklanjuti untuk solusi terbaik."
            )
        return await self._generate_with_llm_chain(
            prompt=prompt,
            system_instruction=COMPLAINT_SYSTEM_PROMPT,
            fallback_text=fallback,
            history=history,
        )

    async def generate_catalog_reply(
        self,
        user_message: str,
        products: list[dict[str, Any]],
        alternatives: list[dict[str, Any]] | None = None,
        available_categories: list[str] | None = None,
        image_hints: dict[str, str] | None = None,
        image_base64: str | None = None,
        history: list[dict[str, str]] | None = None,
        customer_name: str | None = None,
    ) -> LLMGenerationResult:
        alternatives = alternatives or []
        available_categories = available_categories or ["Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"]
        cats_str = ", ".join(available_categories)
        name_note = self._customer_address_instruction(customer_name)
        greet = f"Halo Kak {customer_name}!" if customer_name else "Halo Kak!"

        if not products:
            prompt = (
                f"{name_note}\n"
                f"Pertanyaan pelanggan: \"{user_message}\"\n\n"
                f"FAKTA KATALOG: Produk atau kategori yang ditanyakan pelanggan TIDAK ADA / TIDAK DIJUAL / TIDAK TERSEDIA di katalog Royal Thrift Store saat ini.\n"
                f"Kategori yang benar-benar tersedia di katalog saat ini hanyalah: {cats_str}.\n\n"
                "ATURAN MUTLAK: JANGAN BERBOHONG dan JANGAN pernah menyatakan produk yang ditanyakan itu ada. "
                "Sampaikan dengan jujur, sopan, dan hangat dalam Bahasa Indonesia bahwa item tersebut tidak tersedia / belum dijual di toko kami, "
                "lalu tawarkan hanya kategori yang benar-benar tersedia."
            )
            fallback_empty = (
                f"{greet} Mohon maaf, item yang Kakak tanyakan belum tersedia di katalog **Royal Thrift Store** saat ini. "
                f"Saat ini koleksi yang tersedia di toko kami adalah kategori **{cats_str}**. "
                "Kalau mau cek salah satu kategori tersebut, kasih tahu saja ukuran atau warnanya ya!"
            )
            return await self._generate_with_llm_chain(
                prompt=prompt,
                system_instruction=CATALOG_CHAT_SYSTEM_PROMPT,
                fallback_text=fallback_empty,
                image_base64=image_base64,
                history=history,
            )

        primary = products[0]
        primary_out_of_stock = int(primary["stok_pcs"]) <= 0

        lines = [
            f"- {p['nama_produk']} | Kategori: {p['nama_kategori']} | Warna: {p['warna']} "
            f"| Ukuran: {p['ukuran']} | Stok: {p['stok_pcs']} pcs ({p['status_stok']})"
            for p in products
        ]
        catalog_context = "\n".join(lines)

        alt_context = ""
        if alternatives:
            alt_lines = [
                f"- {a['nama_produk']} | Kategori: {a['nama_kategori']} | Warna: {a['warna']} "
                f"| Ukuran: {a['ukuran']} | Stok: {a['stok_pcs']} pcs ({a['status_stok']}) "
                f"[Alasan: {a.get('recommendation_reason', 'Alternatif tersedia')}]"
                for a in alternatives
            ]
            alt_context = "\n\nRekomendasi alternatif tersedia (karena item utama habis):\n" + "\n".join(alt_lines)

        hint_note = ""
        if image_hints:
            hint_note = (
                f"\nPetunjuk gambar unggahan pengguna: perkiraan kategori={image_hints['detected_category']}, "
                f"warna dominan={image_hints['detected_color']}."
            )

        stock_instruction = (
            "STATUS UTAMA: Produk yang paling sesuai sedang HABIS (0 pcs). "
            "Sampaikan dengan sopan bahwa stoknya habis, lalu rekomendasikan alternatif tersedia di atas beserta jumlah stoknya, dan sertakan info pemesanan jika berminat."
            if primary_out_of_stock
            else "STATUS UTAMA: Produk TERSEDIA/MENIPIS (stok > 0). "
            "Jika pelanggan menanyakan daftar/informasi stok keseluruhan, rangkum daftar produk yang tersedia secara rapi beserta warna, ukuran, dan jumlah stoknya. "
            "Jika pelanggan meminta rekomendasi gaya/acara (mis. kondangan, kuliah, kerja, santai, warna tertentu), pilih 2–4 item yang PALING relevan dari daftar di atas dan jelaskan alasannya secara singkat & ramah. "
            "ATURAN MUTLAK: Hanya sebutkan produk, warna, ukuran, dan jumlah stok (pcs) yang benar-benar ada di daftar di atas, jangan pernah mengarang produk atau menyebut harga/Rupiah. Lalu sertakan ringkasan cara pemesanan."
        )

        prompt = (
            f"{name_note}\n"
            f"Pertanyaan pelanggan: \"{user_message}\"{hint_note}\n\n"
            f"Data stok katalog tersinkron saat ini:\n{catalog_context}"
            f"{alt_context}\n\n"
            f"{stock_instruction}\n\n"
            f"Info Pemesanan Resmi Toko:\n{ORDER_INFO_REPLY}"
        )

        # Deterministic fallback formatter yang tetap natural & mengikuti aturan stok-pertama
        prefix = (
            f"Dari foto yang Kakak kirim (perkiraan {image_hints['detected_category']} warna {image_hints['detected_color']}), "
            if image_hints
            else f"{greet} "
        )
        if primary_out_of_stock:
            alt_bullets = "\n".join(
                f"• **{a['nama_produk']}** ({a['nama_kategori']}, warna {a['warna']}, ukuran {a['ukuran']}) — "
                f"stok **{a['stok_pcs']} pcs** (*{a['status_stok']}*, {a.get('recommendation_reason', 'Alternatif tersedia')})"
                for a in alternatives[:3]
            )
            alt_section = (
                f"\n\nSebagai gantinya, Kakak bisa cek pilihan yang masih tersedia berikut ini:\n{alt_bullets}"
                if alt_bullets
                else ""
            )
            order_tail = (
                "\n\nKalau tertarik dengan salah satu alternatif di atas, Kakak bisa langsung pesan lewat "
                "**WhatsApp** (`+62 852-7196-8290`), DM **Instagram**, atau datang ke **Toko Offline** dengan menyebutkan nama produk, warna, dan ukurannya ya!"
                if alt_bullets
                else ""
            )
            fallback_reply = (
                f"{prefix}mohon maaf ya Kak, untuk **{primary['nama_produk']}** ({primary['warna']}, ukuran {primary['ukuran']}) "
                f"saat ini stoknya sedang **Habis (0 pcs)**."
                f"{alt_section}{order_tail}"
            )
        else:
            in_stock_items = [p for p in products if int(p["stok_pcs"]) > 0][:3] or products[:3]
            formatted_items = "\n".join(
                f"• **{p['nama_produk']}** ({p['nama_kategori']}, warna {p['warna']}, ukuran {p['ukuran']}) — "
                f"stok **{p['stok_pcs']} pcs** (*{p['status_stok']}*)"
                for p in in_stock_items
            )
            fallback_reply = (
                f"{prefix}kabar baik nih Kak, produk yang Kakak cari masih ada:\n{formatted_items}\n\n"
                "**Cara Pemesanan:**\n"
                "1. Langsung pesan lewat **WhatsApp** (`+62 852-7196-8290`), DM **Instagram** resmi kami, atau datang ke **Toko Offline**.\n"
                "2. Cukup sebutkan **nama produk, warna, dan ukuran** biar admin segera amankan stoknya.\n"
                "3. Bisa kirim ke dalam maupun luar kota seluruh Indonesia ya Kak!"
            )

        return await self._generate_with_llm_chain(
            prompt=prompt,
            system_instruction=CATALOG_CHAT_SYSTEM_PROMPT,
            fallback_text=fallback_reply,
            image_base64=image_base64,
            history=history,
        )

    async def generate_restock_narrative(
        self,
        periode_label: str,
        items: list[RestockForecastInput],
        prefer_local_llm: bool = False,
    ) -> tuple[list[NarrativePoint], str, str | None]:
        rows_text = "\n".join(
            f"- {i.nama_produk} ({i.nama_kategori}, {i.warna}, {i.ukuran}): "
            f"stok={i.stok_pcs} pcs, prediksi_7_hari={i.prediksi_7_hari} pcs, "
            f"saran_tambah={i.saran_tambah_pcs} pcs, prioritas={i.prioritas}"
            for i in items
        )
        prompt = (
            f"Periode: {periode_label}\n"
            f"Ringkasan stok dan prediksi permintaan:\n{rows_text}\n\n"
            "Buat narasi insight bisnis mingguan dalam format JSON array."
        )

        def _parse_points(raw: str) -> list[NarrativePoint] | None:
            cleaned = raw.strip()
            if "```" in cleaned:
                cleaned = cleaned.replace("```json", "").replace("```", "").strip()
            start = cleaned.find("[")
            end = cleaned.rfind("]")
            if start != -1 and end != -1 and end > start:
                cleaned = cleaned[start : end + 1]
            parsed = json.loads(cleaned)
            if isinstance(parsed, list) and parsed:
                return [NarrativePoint(judul=str(x["judul"]), isi=str(x["isi"])) for x in parsed]
            return None

        fallback_reason: str | None = None
        if not prefer_local_llm and self.settings.gemini_api_key.strip():
            try:
                raw = await self.call_gemini(prompt, RESTOCK_NARRATIVE_SYSTEM_PROMPT)
                pts = _parse_points(raw)
                if pts:
                    return pts, "LLM_PROPRIETARY", None
                fallback_reason = "Format JSON Gemini tidak sesuai."
            except (LLMError, json.JSONDecodeError, KeyError, TypeError) as exc:
                fallback_reason = str(exc)

        try:
            raw = await self.call_local_llm(prompt, RESTOCK_NARRATIVE_SYSTEM_PROMPT)
            pts = _parse_points(raw)
            if pts:
                return pts, "LOCAL_LLM", fallback_reason
        except (LLMError, json.JSONDecodeError, KeyError, TypeError) as local_exc:
            if fallback_reason:
                fallback_reason = f"{fallback_reason}; Local LLM: {local_exc}"
            else:
                fallback_reason = str(local_exc)

        # Deterministic Fallback Rule
        kritis = [i for i in items if i.prioritas == "Kritis" or i.stok_pcs == 0]
        tinggi = [i for i in items if i.prioritas == "Tinggi" and i not in kritis]
        top_add = sorted(items, key=lambda x: x.saran_tambah_pcs, reverse=True)[:3]
        top_names = ", ".join(f"{x.nama_produk} (+{x.saran_tambah_pcs} pcs)" for x in top_add)

        points = [
            NarrativePoint(
                judul="Prioritas Restock Segera",
                isi=(
                    f"Pada periode {periode_label}, terdapat {len(kritis)} item berstatus Kritis/Habis "
                    f"dan {len(tinggi)} item berprioritas Tinggi. Fokus penambahan utama: {top_names}."
                ),
            ),
            NarrativePoint(
                judul="Rekomendasi Operasional Mingguan",
                isi=(
                    "Pastikan item dengan stok 0 pcs dan prediksi permintaan tinggi segera diisi ulang "
                    "agar pelanggan tidak kecewa saat menanyakan ketersediaan ukuran."
                ),
            ),
        ]
        return points, "FALLBACK_RULE", fallback_reason or "Menggunakan ringkasan aturan deterministik."

