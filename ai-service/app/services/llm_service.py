from __future__ import annotations

import base64
import json
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import Settings
from app.schemas import LLMProviderUsed, NarrativePoint, RestockForecastInput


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
    "Kamu adalah asisten virtual resmi **Royal Thrift Store**, toko pakaian thrift fashion (Blouse, Cardigan, Kemeja, Dress, Jaket, Rok, Celana). "
    "Jawab SELALU dalam Bahasa Indonesia yang ramah, sopan, dan ringkas. "
    "ATURAN KETAT:\n"
    "1. JANGAN pernah membahas atau mengarang informasi harga, modal, diskon, atau margin keuntungan.\n"
    "2. Untuk pertanyaan di luar konteks toko pakaian/thrift (seperti pemrograman, matematika, resep, politik, berita umum, tugas kuliah), "
    "TOLAK dengan sangat sopan bahwa kamu hanya dapat membantu seputar katalog produk, ketersediaan stok, ukuran, pemesanan, info toko, dan keluhan Royal Thrift Store."
)

CATALOG_CHAT_SYSTEM_PROMPT = (
    "Kamu adalah asisten katalog **Royal Thrift Store**. Jawab dalam Bahasa Indonesia yang ramah dan ringkas (maksimal 5 baris/poin). "
    "Gunakan HANYA data produk dan jumlah `stok_pcs` yang diberikan pada konteks. "
    "Jangan pernah mengarang produk, jangan mengubah angka stok, dan jangan menyebutkan harga atau keuntungan."
)

RESTOCK_NARRATIVE_SYSTEM_PROMPT = (
    "Kamu adalah asisten analis stok untuk pemilik **Royal Thrift Store** (Egi). "
    "Ubah data stok dan prediksi permintaan 7 hari menjadi poin-poin rekomendasi restock mingguan dalam Bahasa Indonesia. "
    "DILARANG menyebut nominal harga, biaya, omzet, atau margin keuntungan. "
    "Kembalikan JSON array valid berisi 2 sampai 4 objek dengan format tepat: "
    '[{"judul": "...", "isi": "..."}].\n\n'
    "Contoh output:\n"
    '[{"judul": "Prioritas Restock Kritis", "isi": "Segera tambah stok Jaket Denim Vintage (L) dan Blouse Lengan Balon (L) karena sisa stok menipis sedangkan prediksi permintaan 7 hari cukup tinggi."}, '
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
    ) -> str:
        api_key = self.settings.gemini_api_key.strip()
        if not api_key:
            raise LLMError("GEMINI_API_KEY belum dikonfigurasi.", status_code=None, is_rate_limit=False)

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.settings.gemini_model}:generateContent"
        )
        parts: list[dict[str, Any]] = [{"text": prompt}]
        if image_base64:
            raw_b64 = image_base64.split(",", 1)[1] if "," in image_base64 and image_base64.startswith("data:") else image_base64
            parts.append({"inline_data": {"mime_type": "image/jpeg", "data": raw_b64.strip()}})

        body = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": [{"role": "user", "parts": parts}],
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

    async def call_local_llm(self, prompt: str, system_instruction: str) -> str:
        base_url = self.settings.local_llm_base_url.strip().rstrip("/")
        if not base_url:
            raise LLMError("LOCAL_LLM_BASE_URL belum dikonfigurasi.")

        local_timeout = httpx.Timeout(
            timeout=self.settings.local_llm_timeout_seconds,
            connect=5.0,
        )
        client, should_close = await self._get_client()
        try:
            # Coba format Ollama (/api/chat), lalu OpenAI-compatible (/v1/chat/completions)
            ollama_url = f"{base_url}/api/chat"
            payload = {
                "model": self.settings.local_llm_model,
                "messages": [
                    {"role": "system", "content": system_instruction},
                    {"role": "user", "content": prompt},
                ],
                "stream": False,
                "options": {"num_predict": 256, "temperature": 0.3},
            }
            resp = await client.post(
                ollama_url,
                json=payload,
                timeout=local_timeout,
            )
            if resp.status_code == 404:
                openai_url = f"{base_url}/v1/chat/completions"
                resp = await client.post(
                    openai_url,
                    json={
                        "model": self.settings.local_llm_model,
                        "messages": payload["messages"],
                        "temperature": 0.3,
                        "max_tokens": 256,
                    },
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
                return str(data["message"]["content"]).strip()
            # Parse OpenAI-compatible response
            choices = data.get("choices") or []
            if choices:
                msg = choices[0].get("message", {}).get("content", "")
                if msg:
                    return str(msg).strip()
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

    async def generate_oot_response(self, user_message: str, normalized_message: str) -> LLMGenerationResult:
        """OOT routing: coba Gemini proprietary -> jika 429/limit/gagal fallback ke local model -> rule guardrail."""
        prompt = (
            f"Pesan pengguna: \"{user_message}\"\n"
            f"(Normalisasi: \"{normalized_message}\")\n"
            "Pesan ini terdeteksi di luar topik Royal Thrift Store. "
            "Sampaikan penolakan dengan sopan dan ramah dalam Bahasa Indonesia, lalu arahkan kembali ke topik "
            "katalog pakaian thrift, ukuran, stok, pemesanan, atau info toko."
        )
        fallback_reason: str | None = None
        try:
            text = await self.call_gemini(prompt, STORE_GUARDRAIL_SYSTEM_PROMPT)
            return LLMGenerationResult(
                text=text,
                provider_used=LLMProviderUsed.GEMINI_PROPRIETARY,
                fallback_triggered=False,
            )
        except LLMError as gem_err:
            fallback_reason = str(gem_err)

        try:
            text = await self.call_local_llm(prompt, STORE_GUARDRAIL_SYSTEM_PROMPT)
            return LLMGenerationResult(
                text=text,
                provider_used=LLMProviderUsed.LOCAL_MODEL,
                fallback_triggered=True,
                fallback_reason=fallback_reason,
            )
        except LLMError as local_err:
            combined_reason = f"{fallback_reason}; Local LLM: {local_err}"
            rule_reply = (
                "Maaf Kak, pertanyaan tersebut di luar topik layanan **Royal Thrift Store** ya. "
                "Saya khusus membantu informasi katalog pakaian thrift (Blouse, Cardigan, Kemeja, Dress, Jaket, Rok, Celana), "
                "ketersediaan stok & ukuran, cara pemesanan, info toko, dan penerusan keluhan. "
                "Ada pakaian atau ukuran tertentu yang ingin Kakak cek hari ini?"
            )
            return LLMGenerationResult(
                text=rule_reply,
                provider_used=LLMProviderUsed.FALLBACK_RULE,
                fallback_triggered=True,
                fallback_reason=combined_reason,
            )

    async def generate_catalog_reply(
        self,
        user_message: str,
        products: list[dict[str, Any]],
        image_hints: dict[str, str] | None = None,
        image_base64: str | None = None,
    ) -> LLMGenerationResult:
        if not products:
            return LLMGenerationResult(
                text=(
                    "Maaf Kak, saat ini belum ada produk yang cocok di katalog kami. "
                    "Boleh sebutkan kategori (Blouse, Cardigan, Kemeja, Dress, Jaket, Rok, Celana) "
                    "atau ukuran (`S`, `M`, `L`, `XL`, `Semua Ukuran`) yang Kakak cari?"
                ),
                provider_used=LLMProviderUsed.FALLBACK_RULE,
                fallback_triggered=False,
            )

        lines = []
        for p in products:
            lines.append(
                f"- {p['nama_produk']} | Kategori: {p['nama_kategori']} | Warna: {p['warna']} "
                f"| Ukuran: {p['ukuran']} | Stok: {p['stok_pcs']} pcs ({p['status_stok']})"
            )
        catalog_context = "\n".join(lines)
        hint_note = ""
        if image_hints:
            hint_note = (
                f"\nPetunjuk gambar unggahan pengguna: perkiraan kategori={image_hints['detected_category']}, "
                f"warna dominan={image_hints['detected_color']}."
            )

        prompt = (
            f"Pertanyaan pelanggan: \"{user_message}\"{hint_note}\n\n"
            f"Data stok katalog tersinkron saat ini:\n{catalog_context}\n\n"
            "Berikan jawaban ramah dalam Bahasa Indonesia dengan mencantumkan produk paling relevan dan jumlah stok tepatnya."
        )

        fallback_reason: str | None = None
        if self.settings.gemini_api_key.strip():
            try:
                text = await self.call_gemini(prompt, CATALOG_CHAT_SYSTEM_PROMPT, image_base64=image_base64)
                return LLMGenerationResult(
                    text=text,
                    provider_used=LLMProviderUsed.GEMINI_PROPRIETARY,
                    fallback_triggered=False,
                )
            except LLMError as exc:
                fallback_reason = str(exc)

            try:
                text = await self.call_local_llm(prompt, CATALOG_CHAT_SYSTEM_PROMPT)
                return LLMGenerationResult(
                    text=text,
                    provider_used=LLMProviderUsed.LOCAL_MODEL,
                    fallback_triggered=True,
                    fallback_reason=fallback_reason,
                )
            except LLMError as local_exc:
                fallback_reason = f"{fallback_reason}; Local LLM: {local_exc}"

        # Deterministic Bahasa Indonesia formatter berbasis data sinkron
        formatted_items = []
        for p in products[:3]:
            formatted_items.append(
                f"• **{p['nama_produk']}** ({p['nama_kategori']}, warna {p['warna']}, ukuran {p['ukuran']}) — "
                f"stok **{p['stok_pcs']} pcs** (*{p['status_stok']}*)"
            )
        prefix = (
            f"Dari gambar yang Kakak kirim (perkiraan {image_hints['detected_category']} warna {image_hints['detected_color']}), "
            if image_hints
            else "Halo Kak! "
        )
        reply = (
            f"{prefix}berikut produk yang paling cocok dari katalog **Royal Thrift Store**:\n"
            + "\n".join(formatted_items)
            + "\nJika ingin memesan, Kakak bisa sebutkan nama produk, warna, dan ukurannya ya!"
        )
        return LLMGenerationResult(
            text=reply,
            provider_used=LLMProviderUsed.FALLBACK_RULE,
            fallback_triggered=bool(fallback_reason),
            fallback_reason=fallback_reason,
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

