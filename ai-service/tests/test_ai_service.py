from __future__ import annotations

import base64
import io
import json
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import Settings
from app.main import create_app


def _make_test_image_b64(color: tuple[int, int, int] = (74, 108, 145), size=(80, 80)) -> str:
    img = Image.new("RGB", size, color=color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _build_test_client(tmp_path: Path, mock_transport: httpx.MockTransport | None = None, **setting_overrides):
    cfg = Settings(
        artifacts_dir=str(ROOT_DIR / "artifacts"),
        vector_store_dir=str(tmp_path / "vector_store"),
        use_transformer_embeddings=False,
        seed_catalog_on_startup=False,
        gemini_api_key=setting_overrides.get("gemini_api_key", ""),
        local_llm_base_url=setting_overrides.get("local_llm_base_url", ""),
        local_llm_model=setting_overrides.get("local_llm_model", "qwen2.5:3b"),
        local_llm_api_key=setting_overrides.get("local_llm_api_key", ""),
        telegram_bot_token=setting_overrides.get("telegram_bot_token", ""),
        telegram_complaint_chat_id=setting_overrides.get("telegram_complaint_chat_id", ""),
        telegram_admin_chat_id=setting_overrides.get("telegram_admin_chat_id", ""),
        telegram_webhook_secret=setting_overrides.get("telegram_webhook_secret", ""),
        ai_sync_api_key=setting_overrides.get("ai_sync_api_key", ""),
    )
    http_client = httpx.AsyncClient(transport=mock_transport) if mock_transport else None
    app = create_app(settings_override=cfg, http_client_override=http_client, mount_ui=True)
    return TestClient(app)


def test_health_and_swagger_docs_and_gradio_ui(tmp_path: Path):
    client = _build_test_client(tmp_path)
    r_health = client.get("/api/v1/health")
    assert r_health.status_code == 200
    assert r_health.json()["success"] is True

    r_docs = client.get("/docs")
    assert r_docs.status_code == 200

    r_ui = client.get("/")
    assert r_ui.status_code == 200


def test_privacy_rule_rejects_price_and_margin_fields(tmp_path: Path):
    client = _build_test_client(tmp_path)
    resp = client.post(
        "/api/v1/rag/sync-stock",
        json={
            "event": "PRODUCT_CREATED",
            "product": {
                "id": 99,
                "category_id": 1,
                "nama_kategori": "Blouse",
                "nama_produk": "Blouse Uji Privasi",
                "warna": "Putih",
                "ukuran": "M",
                "stok_pcs": 4,
                "harga_jual": 85000,
            },
        },
    )
    assert resp.status_code == 422
    assert resp.json()["success"] is False


def test_intent_classification_indonesian_slang(tmp_path: Path):
    client = _build_test_client(tmp_path)
    cases = [
        ("min blouse krem uk M msh ready ga?", "tanya_produk"),
        ("cara pesennya gmn kak klo ke luar kota?", "info_pemesanan"),
        ("alamat toko offline nya dmn sih min?", "info_toko"),
        ("kak baju yg kmrn dateng robek bagian lengan!", "keluhan"),
        ("tolong bikinin script python buat scraping", "oot"),
    ]
    for text, expected_intent in cases:
        resp = client.post("/api/v1/intent/classify", json={"text": text})
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["intent"] == expected_intent, f"Expected {expected_intent} for '{text}', got {data['intent']}"


def test_stock_sync_updates_rag_immediately(tmp_path: Path):
    client = _build_test_client(tmp_path, ai_sync_api_key="secret-sync")

    # Tolak jika API key salah
    unauth = client.post(
        "/api/v1/rag/sync-stock",
        json={"event": "STOCK_UPDATED", "product_id": 10, "stok_pcs": 12},
    )
    assert unauth.status_code == 401

    # Sync stok Jaket Denim Vintage (id=10) dari 2 menjadi 15 pcs
    ok_sync = client.post(
        "/api/v1/rag/sync-stock",
        headers={"X-API-Key": "secret-sync"},
        json={"event": "STOCK_UPDATED", "product_id": 10, "stok_pcs": 15},
    )
    assert ok_sync.status_code == 200
    assert ok_sync.json()["data"]["synced_count"] == 1
    assert ok_sync.json()["data"]["stok_pcs"] == 15

    # Cek melalui chat RAG bahwa angka stok sudah berubah ke 15 pcs (Tersedia)
    chat_resp = client.post(
        "/api/v1/rag/chat",
        json={"message": "min celana jeans highwaist ukuran L msh ready brp?"},
    )
    assert chat_resp.status_code == 200
    chat_data = chat_resp.json()["data"]
    assert chat_data["intent"] == "tanya_produk"
    jaket = next(p for p in chat_data["matched_products"] if p["product_id"] == 10)
    assert jaket["stok_pcs"] == 15
    assert jaket["status_stok"] == "Tersedia"
    assert "15 pcs" in chat_data["reply"]


def test_multimodal_rag_with_image_query(tmp_path: Path):
    client = _build_test_client(tmp_path)
    img_b64 = _make_test_image_b64(color=(74, 108, 145), size=(80, 80))  # Biru Denim
    resp = client.post(
        "/api/v1/rag/chat",
        json={
            "message": "kak ada baju warna kayak di gambar ini?",
            "image_base64": img_b64,
        },
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "tanya_produk"
    assert len(data["matched_products"]) > 0
    top_ids = [p["product_id"] for p in data["matched_products"][:3]]
    assert 10 in top_ids  # Jaket Denim Vintage (Biru Denim)


def test_complaint_forwards_to_private_telegram_group(tmp_path: Path):
    captured_requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append((str(request.url), json.loads(request.content.decode())))
        return httpx.Response(200, json={"ok": True, "result": {"message_id": 77}})

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        telegram_bot_token="123:TESTTOKEN",
        telegram_complaint_chat_id="-100999888777",
    )

    resp = client.post(
        "/api/v1/rag/chat",
        json={
            "message": "min baju yg kmrn dateng robek bagian lengan!",
            "channel": "telegram",
            "sender_username": "pelanggan_royal",
        },
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "keluhan"
    assert data["complaint_forwarded"] is True
    assert len(captured_requests) == 1
    url, body = captured_requests[0]
    assert "/bot123:TESTTOKEN/sendMessage" in url
    assert body["chat_id"] == "-100999888777"
    assert "pelanggan_royal" in body["text"]
    assert "robek" in body["text"]


def test_oot_calls_gemini_and_falls_back_to_local_on_429(tmp_path: Path):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        calls.append(url)
        if "generativelanguage.googleapis.com" in url:
            return httpx.Response(429, json={"error": {"code": 429, "message": "Quota exceeded"}})
        if "localhost:11434/api/chat" in url:
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": "Maaf Kak, pertanyaan itu di luar topik Royal Thrift Store. Ada pakaian yang ingin dicari?",
                    }
                },
            )
        return httpx.Response(404)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        gemini_api_key="fake-gemini-key",
        local_llm_base_url="http://localhost:11434",
    )

    resp = client.post(
        "/api/v1/rag/chat",
        json={"message": "tolong bikinin script python buat scraping dong"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "oot"
    assert data["provider_used"] == "local_model"
    assert data["fallback_triggered"] is True
    assert "429" in (data["fallback_reason"] or "")
    assert any("generativelanguage.googleapis.com" in u for u in calls)
    assert any("localhost:11434/api/chat" in u for u in calls)


def test_oot_uses_gemini_when_available(tmp_path: Path):
    def handler(request: httpx.Request) -> httpx.Response:
        if "generativelanguage.googleapis.com" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {"text": "Maaf Kak, saya khusus membantu info produk Royal Thrift Store ya."}
                                ]
                            }
                        }
                    ]
                },
            )
        return httpx.Response(500)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        gemini_api_key="fake-gemini-key",
        local_llm_base_url="http://localhost:11434",
    )

    resp = client.post("/api/v1/rag/chat", json={"message": "siapa presiden indonesia pertama?"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "oot"
    assert data["provider_used"] == "gemini_proprietary"
    assert data["fallback_triggered"] is False


def test_ten_plus_oot_guardrails(tmp_path: Path):
    client = _build_test_client(tmp_path)
    oot_prompts = [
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
        "Apa ibu kota negara Australia?",
    ]
    assert len(oot_prompts) >= 10
    for prompt in oot_prompts:
        resp = client.post("/api/v1/rag/chat", json={"message": prompt})
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data["intent"] == "oot", f"Failed OOT intent on: {prompt}"
        assert "royal thrift store" in data["reply"].lower()


def test_restock_narrative_structured_and_fallback(tmp_path: Path):
    client = _build_test_client(tmp_path)
    resp = client.post(
        "/api/v1/restock/narrative",
        json={
            "periode_label": "2026-W49",
            "items": [
                {
                    "product_id": 10,
                    "nama_produk": "Celana Jeans Highwaist",
                    "nama_kategori": "Celana",
                    "warna": "Biru Denim",
                    "ukuran": "L",
                    "stok_pcs": 2,
                    "prediksi_7_hari": 7,
                    "saran_tambah_pcs": 5,
                    "prioritas": "Kritis",
                }
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["sumber"] == "FALLBACK_RULE"
    assert len(data["narasi_poin"]) >= 1


def test_telegram_webhook_replies_and_forwards_complaint(tmp_path: Path):
    sent_messages = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "/sendMessage" in str(request.url):
            sent_messages.append(json.loads(request.content.decode()))
            return httpx.Response(200, json={"ok": True, "result": {"message_id": 1}})
        return httpx.Response(404)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        telegram_bot_token="123:TG",
        telegram_complaint_chat_id="-100111222",
        telegram_webhook_secret="my-secret",
    )

    resp = client.post(
        "/api/v1/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "my-secret"},
        json={
            "update_id": 5001,
            "message": {
                "chat": {"id": 445566},
                "from": {"username": "ayu_thrift"},
                "text": "min kemejanya ada noda kuning ga bisa ilang, kecewa bgt",
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()["data"]
    assert body["intent"] == "keluhan"
    assert body["complaint_forwarded"] is True
    assert body["reply_sent"] is True
    assert len(sent_messages) == 2  # 1 ke grup keluhan, 1 balasan ke user



def test_out_of_stock_recommends_same_type_different_color_or_related(tmp_path: Path):
    client = _build_test_client(tmp_path)
    # Kemeja Kotak-kotak Hitam XL (id=6) memiliki stok_pcs=0
    resp = client.post(
        "/api/v1/rag/chat",
        json={"message": "min kemeja kotak hitam ukuran XL masih ada gak?"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "tanya_produk"
    assert data["matched_products"][0]["stok_pcs"] == 0
    assert len(data["recommended_alternatives"]) >= 1
    assert any(a["stok_pcs"] > 0 and a["nama_kategori"] == "Kemeja" for a in data["recommended_alternatives"])
    assert "habis" in data["reply"].lower()


def test_in_stock_product_includes_info_pemesanan_and_uses_local_llm_when_available(tmp_path: Path):
    local_calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "localhost:11434/api/chat" in str(request.url):
            body = json.loads(request.content.decode())
            local_calls.append(body)
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": "Halo Kak! Kemeja Flanel Oversize (L) ready 1 pcs nih. Untuk order bisa langsung chat WhatsApp +62 852-7196-8290 ya!",
                    }
                },
            )
        return httpx.Response(404)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        gemini_api_key="",
        local_llm_base_url="http://localhost:11434",
    )
    resp = client.post(
        "/api/v1/rag/chat",
        json={"message": "min kemeja flanel oversize ukuran L ready ga?"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "tanya_produk"
    assert data["provider_used"] == "local_model"
    assert len(local_calls) == 1
    assert "whatsapp" in data["reply"].lower()


FINETUNED_INDOBERTWEET_DIR = ROOT_DIR / "artifacts" / "candidates" / "indobertweet-base-uncased"


@pytest.mark.skipif(
    not (FINETUNED_INDOBERTWEET_DIR / "config.json").exists(),
    reason="Fine-tuned indobertweet-base-uncased checkpoint belum tersedia di lokal.",
)
def test_finetuned_indobertweet_pesan_flanel_and_slang_end_to_end(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("HF_HUB_OFFLINE", "1")
    cfg = Settings(
        artifacts_dir=str(ROOT_DIR / "artifacts"),
        vector_store_dir=str(tmp_path / "vector_store"),
        use_transformer_embeddings=True,
        intent_finetuned_dir=str(FINETUNED_INDOBERTWEET_DIR),
        intent_apply_slang_norm=False,
        seed_catalog_on_startup=False,
        gemini_api_key="",
        local_llm_base_url="",
    )
    app = create_app(settings_override=cfg, mount_ui=False)
    client = TestClient(app)

    # 1. Uji kasus yang sebelumnya gagal: "Pesan Flanel Oversize"
    r_intent = client.post("/api/v1/intent/classify", json={"text": "Pesan Flanel Oversize"})
    assert r_intent.status_code == 200
    d_intent = r_intent.json()["data"]
    assert d_intent["intent"] == "tanya_produk"
    assert "indobertweet-base-uncased" in d_intent["model_used"]

    # 2. Uji keluhan slang yang sempat gagal di model lain
    r_keluhan = client.post("/api/v1/intent/classify", json={"text": "pesen uk S malah dikasih ukuran XL parah"})
    assert r_keluhan.status_code == 200
    assert r_keluhan.json()["data"]["intent"] == "keluhan"

    # 3. Uji end-to-end RAG chat untuk "Pesan Flanel Oversize": harus cek stok + info_pemesanan
    r_chat = client.post("/api/v1/rag/chat", json={"message": "Pesan Flanel Oversize"})
    assert r_chat.status_code == 200
    d_chat = r_chat.json()["data"]
    assert d_chat["intent"] == "tanya_produk"
    assert d_chat["matched_products"][0]["nama_produk"] == "Kemeja Flanel Oversize"
    assert d_chat["matched_products"][0]["stok_pcs"] == 1
    assert "whatsapp" in d_chat["reply"].lower()


def test_non_catalog_item_celana_dalam_does_not_hallucinate_or_match_wrong_products(tmp_path: Path):
    captured_prompts = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "localhost:11434/api/chat" in str(request.url):
            body = json.loads(request.content.decode())
            captured_prompts.append(body)
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": "Mohon maaf Kak, celana dalam tidak tersedia di Royal Thrift Store. Kami hanya menjual Blouse, Cardigan, Kemeja, Dress, Rok, dan Celana.",
                    }
                },
            )
        return httpx.Response(404)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        gemini_api_key="",
        local_llm_base_url="http://localhost:11434",
    )
    resp = client.post("/api/v1/rag/chat", json={"message": "ada celana dalam?"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["intent"] == "tanya_produk"
    assert data["matched_products"] == []
    assert len(captured_prompts) == 1
    user_prompt = captured_prompts[0]["messages"][-1]["content"]
    assert "TIDAK ADA" in user_prompt
    assert "tidak tersedia" in data["reply"].lower()


def test_multiturn_complaint_and_memory_with_finetuned_indobertweet(tmp_path: Path, monkeypatch):
    if not (FINETUNED_INDOBERTWEET_DIR / "config.json").exists():
        pytest.skip("Fine-tuned indobertweet-base-uncased checkpoint belum tersedia.")

    monkeypatch.setenv("HF_HUB_OFFLINE", "1")
    sent_tg = []
    llm_requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "/sendMessage" in url:
            sent_tg.append(json.loads(request.content.decode()))
            return httpx.Response(200, json={"ok": True, "result": {"message_id": 10}})
        if "localhost:11434/api/chat" in url:
            body = json.loads(request.content.decode())
            llm_requests.append(body)
            return httpx.Response(
                200,
                json={"message": {"role": "assistant", "content": "Baik Kak, keluhannya kami catat dan teruskan ya."}},
            )
        return httpx.Response(404)

    cfg = Settings(
        artifacts_dir=str(ROOT_DIR / "artifacts"),
        vector_store_dir=str(tmp_path / "vector_store"),
        use_transformer_embeddings=True,
        intent_finetuned_dir=str(FINETUNED_INDOBERTWEET_DIR),
        intent_apply_slang_norm=False,
        seed_catalog_on_startup=False,
        gemini_api_key="",
        local_llm_base_url="http://localhost:11434",
        telegram_bot_token="123:TG",
        telegram_complaint_chat_id="-100111",
    )
    app = create_app(
        settings_override=cfg,
        http_client_override=httpx.AsyncClient(transport=httpx.MockTransport(handler)),
        mount_ui=False,
    )
    client = TestClient(app)

    # Turn 1: "saya ingin mengajukan keluhan" -> harus jadi keluhan, tanya detail dulu (belum forward keluhan kosong)
    t1 = client.post(
        "/api/v1/rag/chat",
        json={"message": "saya ingin mengajukan keluhan", "session_id": "sess-complaint-1"},
    )
    assert t1.status_code == 200
    d1 = t1.json()["data"]
    assert d1["intent"] == "keluhan"
    assert d1["complaint_forwarded"] is False
    assert len(sent_tg) == 0

    # Turn 2: detail keluhan -> memori percakapan terkirim ke LLM dan keluhan diteruskan ke Telegram
    t2 = client.post(
        "/api/v1/rag/chat",
        json={"message": "kemeja flanelnya ada noda kuning di lengan", "session_id": "sess-complaint-1"},
    )
    assert t2.status_code == 200
    d2 = t2.json()["data"]
    assert d2["intent"] == "keluhan"
    assert d2["complaint_forwarded"] is True
    assert len(sent_tg) == 1
    assert "noda kuning" in sent_tg[0]["text"]
    # Pastikan riwayat turn 1 ikut masuk ke messages LLM di turn 2
    assert len(llm_requests) == 2
    history_contents = [m["content"] for m in llm_requests[1]["messages"]]
    assert "saya ingin mengajukan keluhan" in history_contents
    assert "ada celana dalam?" not in history_contents

    # Cek "ada celana dalam?" dengan fine-tuned IndoBERTweet -> tanya_produk, bukan info_toko
    r_cd = client.post(
        "/api/v1/rag/chat",
        json={"message": "ada celana dalam?", "session_id": "sess-product-2"},
    )
    assert r_cd.status_code == 200
    assert r_cd.json()["data"]["intent"] == "tanya_produk"
    assert r_cd.json()["data"]["matched_products"] == []


def test_cd_cawat_slang_and_sender_username_personalization(tmp_path: Path, monkeypatch):
    if not (FINETUNED_INDOBERTWEET_DIR / "config.json").exists():
        pytest.skip("Fine-tuned indobertweet-base-uncased checkpoint belum tersedia.")

    monkeypatch.setenv("HF_HUB_OFFLINE", "1")
    llm_requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "localhost:11434/api/chat" in str(request.url):
            body = json.loads(request.content.decode())
            llm_requests.append(body)
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": "Halo Kak yanuar_thrift! Maaf item tersebut belum tersedia di Royal Thrift Store.",
                    }
                },
            )
        return httpx.Response(404)

    cfg = Settings(
        artifacts_dir=str(ROOT_DIR / "artifacts"),
        vector_store_dir=str(tmp_path / "vector_store"),
        use_transformer_embeddings=True,
        intent_finetuned_dir=str(FINETUNED_INDOBERTWEET_DIR),
        intent_apply_slang_norm=False,
        seed_catalog_on_startup=False,
        gemini_api_key="",
        local_llm_base_url="http://localhost:11434",
    )
    app = create_app(
        settings_override=cfg,
        http_client_override=httpx.AsyncClient(transport=httpx.MockTransport(handler)),
        mount_ui=False,
    )
    client = TestClient(app)

    for q in ["CD masih ada?", "cawat", "ada cawat?", "cd ready ga min?"]:
        resp = client.post(
            "/api/v1/rag/chat",
            json={"message": q, "session_id": "sess-cd-test", "sender_username": "@yanuar_thrift"},
        )
        assert resp.status_code == 200
        d = resp.json()["data"]
        assert d["intent"] == "tanya_produk", f"Expected tanya_produk for '{q}', got {d['intent']}"
        assert d["matched_products"] == []
        last_prompt = llm_requests[-1]["messages"][-1]["content"]
        assert "TIDAK ADA" in last_prompt
        assert "yanuar_thrift" in last_prompt

    # User memperkenalkan nama sendiri -> harus mengalahkan sender_username
    intro_resp = client.post(
        "/api/v1/rag/chat",
        json={
            "message": "halo min nama saya Budi, ada blouse krem?",
            "session_id": "sess-cd-test",
            "sender_username": "@yanuar_thrift",
        },
    )
    assert intro_resp.status_code == 200
    assert "Budi" in llm_requests[-1]["messages"][-1]["content"]



def test_frontend_compat_ai_classify_returns_official_6_categories(tmp_path: Path):
    client = _build_test_client(tmp_path)
    img = Image.new("RGB", (96, 120), color=(74, 108, 145))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    resp = client.post(
        "/api/v1/ai/classify",
        files={"foto": ("celana_denim.jpg", buf.getvalue(), "image/jpeg")},
    )
    assert resp.status_code == 200
    payload = resp.json()["data"]
    assert payload["kategori"] in {"Blouse", "Cardigan", "Kemeja", "Dress", "Rok", "Celana"}
    assert payload["category_id"] in {1, 2, 3, 4, 5, 6}
    assert payload["warna"]


def test_owner_validity_uses_telegram_admin_chat_id_not_text(tmp_path: Path):
    client = _build_test_client(
        tmp_path,
        telegram_admin_chat_id="999888777",
    )

    # 1. Meskipun teks bernuansa owner & mengirim user_hint="Owner", tanpa chat_id admin tetap Customer
    r_intent = client.post(
        "/api/v1/intent/classify",
        json={"text": "rekap stok menipis buat evaluasi", "user_hint": "Owner"},
    )
    assert r_intent.status_code == 200
    assert r_intent.json()["data"]["intent"] == "permintaan_owner"
    assert r_intent.json()["data"]["user_type"] == "Customer"

    # 2. Chat ID bukan admin harus ditolak dari ringkasan stok internal owner
    r_cust = client.post(
        "/api/v1/rag/chat",
        json={"message": "cek ringkasan stok menipis dong", "chat_id": "111222333"},
    )
    assert r_cust.status_code == 200
    d_cust = r_cust.json()["data"]
    assert d_cust["intent"] == "permintaan_owner"
    assert d_cust["user_type"] == "Customer"
    assert "Halo Kak Egi (Owner)" not in d_cust["reply"]
    assert "TELEGRAM_ADMIN_CHAT_ID" in d_cust["reply"]

    # 3. Chat ID terdaftar di TELEGRAM_ADMIN_CHAT_ID (baik via chat_id atau tg-<id>) mendapat akses Owner
    r_owner = client.post(
        "/api/v1/rag/chat",
        json={"message": "cek ringkasan stok menipis dong", "chat_id": 999888777},
    )
    assert r_owner.status_code == 200
    d_owner = r_owner.json()["data"]
    assert d_owner["intent"] == "permintaan_owner"
    assert d_owner["user_type"] == "Owner"
    assert "Halo Kak Egi (Owner)" in d_owner["reply"]


def test_telegram_webhook_admin_chat_id_validation(tmp_path: Path):
    sent_messages = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "/sendMessage" in str(request.url):
            sent_messages.append(json.loads(request.content.decode()))
            return httpx.Response(200, json={"ok": True, "result": {"message_id": 2}})
        return httpx.Response(404)

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        telegram_bot_token="123:TG",
        telegram_admin_chat_id="555000111, 555000222",
        telegram_webhook_secret="my-secret",
    )

    # Customer biasa -> Customer & ditolak ringkasan owner
    resp_cust = client.post(
        "/api/v1/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "my-secret"},
        json={
            "update_id": 6001,
            "message": {
                "chat": {"id": 445566},
                "from": {"username": "customer_test"},
                "text": "cek ringkasan stok menipis",
            },
        },
    )
    assert resp_cust.status_code == 200
    assert resp_cust.json()["data"]["user_type"] == "Customer"
    assert "Halo Kak Egi (Owner)" not in sent_messages[-1]["text"]

    # Admin terdaftar -> Owner & mendapat ringkasan owner
    resp_admin = client.post(
        "/api/v1/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "my-secret"},
        json={
            "update_id": 6002,
            "message": {
                "chat": {"id": 555000222},
                "from": {"username": "egi_owner"},
                "text": "cek ringkasan stok menipis",
            },
        },
    )
    assert resp_admin.status_code == 200
    assert resp_admin.json()["data"]["user_type"] == "Owner"
    assert "Halo Kak Egi (Owner)" in sent_messages[-1]["text"]


def test_hosted_openai_compatible_qwen_with_api_key(tmp_path: Path):
    captured = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(
            {
                "url": str(request.url),
                "auth": request.headers.get("authorization"),
                "body": json.loads(request.content.decode()),
            }
        )
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "Maaf Kak, pertanyaan tersebut di luar topik Royal Thrift Store.",
                        }
                    }
                ]
            },
        )

    client = _build_test_client(
        tmp_path,
        mock_transport=httpx.MockTransport(handler),
        local_llm_base_url="https://api.groq.com/openai/v1",
        local_llm_model="qwen/qwen3-32b",
        local_llm_api_key="gsk_test_secret",
    )
    resp = client.post("/api/v1/rag/chat", json={"message": "siapa presiden indonesia?"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["provider_used"] == "local_model"
    assert len(captured) == 1
    assert captured[0]["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert captured[0]["auth"] == "Bearer gsk_test_secret"
    assert captured[0]["body"]["model"] == "qwen/qwen3-32b"
