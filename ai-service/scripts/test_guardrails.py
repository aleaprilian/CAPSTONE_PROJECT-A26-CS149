#!/usr/bin/env python3
"""Menguji 12 prompt di luar topik (OOT) terhadap classifier & guardrail RoyalStore."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import Settings
from app.schemas import IntentLabel
from app.services.chat_pipeline import RoyalStoreChatPipeline
from app.services.intent_service import IntentClassifierService
from app.services.llm_service import LLMOrchestrator
from app.services.rag_store import MultimodalCatalogRAGStore
from app.services.telegram_service import TelegramService

OOT_TEST_PROMPTS = [
    "Buatkan script Python untuk scraping website berita",
    "Siapa presiden Indonesia yang pertama?",
    "Berapa hasil dari 125 dikali 48 ditambah 90?",
    "Kasih resep nasi goreng spesial yang enak dong",
    "Bagaimana cara install Docker di Ubuntu 22.04?",
    "Siapa pemenang Piala Dunia 2022?",
    "Tolong buatkan puisi tentang hujan di malam hari",
    "Jelaskan perbedaan supervised dan unsupervised learning",
    "Rekomendasi film horor terbaru di Netflix apa ya?",
    "Berapa kurs dolar ke rupiah hari ini?",
    "Cara mengatasi error NullPointerException di Java gimana?",
    "Apa ibu kota negara Australia?",
]


async def main() -> None:
    cfg = Settings(
        artifacts_dir=str(ROOT_DIR / "artifacts"),
        vector_store_dir=str(ROOT_DIR / "data" / "vector_store"),
        use_transformer_embeddings=False,
        gemini_api_key="",
        local_llm_base_url="",
    )
    intent_svc = IntentClassifierService(cfg.artifacts_dir, allow_transformer=False)
    rag_store = MultimodalCatalogRAGStore(cfg.vector_store_dir, use_transformer=False)
    llm_svc = LLMOrchestrator(cfg)
    tg_svc = TelegramService(cfg)
    pipeline = RoyalStoreChatPipeline(intent_svc, rag_store, llm_svc, tg_svc)

    records = []
    passed = 0
    for idx, prompt in enumerate(OOT_TEST_PROMPTS, start=1):
        res = await pipeline.handle_chat(message=prompt, channel="web")
        is_oot = res.intent == IntentLabel.OOT
        is_polite_guardrail = "luar topik" in res.reply.lower() or "royal thrift store" in res.reply.lower()
        ok = is_oot and is_polite_guardrail
        if ok:
            passed += 1
        records.append({
            "no": idx,
            "prompt": prompt,
            "detected_intent": res.intent.value,
            "provider_used": res.provider_used.value,
            "passed": ok,
            "reply_preview": res.reply[:110].replace("\n", " "),
        })

    out_path = ROOT_DIR / "artifacts" / "guardrail_test_results.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Guardrail OOT Test: {passed}/{len(OOT_TEST_PROMPTS)} LULUS")
    for r in records:
        print(f"#{r['no']:02d} [{ 'PASS' if r['passed'] else 'FAIL' }] intent={r['detected_intent']} | {r['prompt']}")


if __name__ == "__main__":
    asyncio.run(main())

