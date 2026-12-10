from __future__ import annotations

import pandas as pd
import gradio as gr
from PIL import Image

from app.schemas import RestockForecastInput
from app.services.chat_pipeline import RoyalStoreChatPipeline
from app.services.llm_service import LLMOrchestrator
from app.services.rag_store import MultimodalCatalogRAGStore


def create_gradio_interface(
    pipeline: RoyalStoreChatPipeline,
    rag_store: MultimodalCatalogRAGStore,
    llm_service: LLMOrchestrator,
) -> gr.Blocks:
    def _catalog_dataframe() -> pd.DataFrame:
        rows = rag_store.list_products()
        if not rows:
            return pd.DataFrame(columns=["id", "nama_produk", "nama_kategori", "warna", "ukuran", "stok_pcs", "status_stok"])
        return pd.DataFrame(rows)[["id", "nama_produk", "nama_kategori", "warna", "ukuran", "stok_pcs", "status_stok"]]

    async def handle_web_chat(
        message: str,
        sender_username: str,
        image: Image.Image | None,
        history: list[dict] | None,
    ):
        history = history or []
        if not message or not message.strip():
            return history, "", None, "Masukkan pesan terlebih dahulu.", pd.DataFrame()

        res = await pipeline.handle_chat(
            message=message.strip(),
            image_pil=image,
            channel="web",
            session_id="gradio-web-ui",
            sender_username=sender_username.strip() or None,
        )
        history = history + [
            {"role": "user", "content": message.strip()},
            {"role": "assistant", "content": res.reply},
        ]
        # Sinkronkan riwayat jika UI dan pipeline berjalan bersama
        _ = history
        meta_info = (
            f"**Intent:** `{res.intent.value}` (conf: `{res.confidence:.2f}`) | "
            f"**User Type:** `{res.user_type.value}` | "
            f"**Provider:** `{res.provider_used.value}` | "
            f"**Fallback:** `{res.fallback_triggered}` | "
            f"**Keluhan Diteruskan:** `{res.complaint_forwarded}`"
        )
        if res.fallback_reason:
            meta_info += f"\n\n*Catatan Fallback:* {res.fallback_reason}"

        matched_rows = [
            {
                "product_id": m.product_id,
                "nama_produk": m.nama_produk,
                "nama_kategori": m.nama_kategori,
                "warna": m.warna,
                "ukuran": m.ukuran.value,
                "stok_pcs": m.stok_pcs,
                "status_stok": m.status_stok,
                "score": m.score,
                "keterangan": "Cocok Katalog",
            }
            for m in res.matched_products
        ] + [
            {
                "product_id": a.product_id,
                "nama_produk": a.nama_produk,
                "nama_kategori": a.nama_kategori,
                "warna": a.warna,
                "ukuran": a.ukuran.value,
                "stok_pcs": a.stok_pcs,
                "status_stok": a.status_stok,
                "score": a.score,
                "keterangan": a.recommendation_reason or "Alternatif Tersedia",
            }
            for a in res.recommended_alternatives
        ]
        matched_df = (
            pd.DataFrame(matched_rows)
            if matched_rows
            else pd.DataFrame(
                columns=[
                    "product_id",
                    "nama_produk",
                    "nama_kategori",
                    "warna",
                    "ukuran",
                    "stok_pcs",
                    "status_stok",
                    "score",
                    "keterangan",
                ]
            )
        )
        return history, "", None, meta_info, matched_df

    def handle_stock_sync(product_id: int, new_stock: int):
        synced = rag_store.sync_stock(
            event="STOCK_UPDATED",
            product_id=int(product_id),
            stok_pcs=int(new_stock),
        )
        msg = (
            f"Berhasil menyinkronkan stok produk ID `{int(product_id)}` menjadi `{int(new_stock)} pcs`."
            if synced > 0
            else f"Produk ID `{int(product_id)}` tidak ditemukan di indeks katalog."
        )
        return msg, _catalog_dataframe()

    async def handle_restock_narrative(periode_label: str):
        products = rag_store.list_products()
        low_items = [p for p in products if p["stok_pcs"] <= int(p.get("batas_menipis", 3))] or products[:5]
        forecast_inputs = [
            RestockForecastInput(
                product_id=p["id"],
                nama_produk=p["nama_produk"],
                nama_kategori=p["nama_kategori"],
                warna=p["warna"],
                ukuran=p["ukuran"],
                stok_pcs=p["stok_pcs"],
                prediksi_7_hari=max(4, p["stok_pcs"] + 3),
                saran_tambah_pcs=max(0, 6 - p["stok_pcs"]),
                prioritas="Kritis" if p["stok_pcs"] == 0 else ("Tinggi" if p["stok_pcs"] <= 2 else "Sedang"),
            )
            for p in low_items[:10]
        ]
        points, sumber, reason = await llm_service.generate_restock_narrative(
            periode_label=periode_label or "2026-W49",
            items=forecast_inputs,
        )
        formatted = f"**Sumber:** `{sumber}`" + (f" *(Fallback: {reason})*" if reason else "") + "\n\n"
        formatted += "\n\n".join(f"### {pt.judul}\n{pt.isi}" for pt in points)
        return formatted

    with gr.Blocks(title="RoyalStore AI Assistant") as demo:
        gr.Markdown(
            "# RoyalStore AI Assistant (Royal Thrift Store)\n"
            "Asisten Multimodal RAG Bahasa Indonesia + Slang, Klasifikasi Intent, "
            "Eskalasi Keluhan Telegram, & Smart Restock Narrative. *(Swagger API tersedia di `/docs`)*"
        )

        with gr.Tab("Chat Pelanggan (Multimodal RAG)"):
            chatbot = gr.Chatbot(label="Percakapan", type="messages", height=360)
            with gr.Row():
                msg_box = gr.Textbox(
                    label="Pesan (Bahasa Indonesia)",
                    placeholder="Contoh: min, celana jeans uk L msh ready ga?",
                    scale=3,
                )
                sender_box = gr.Textbox(
                    label="Username Pengirim (Opsional)",
                    placeholder="Contoh: @budi_thrift",
                    scale=1,
                )
                img_input = gr.Image(label="Upload Foto Pakaian (Opsional)", type="pil", scale=1)
            with gr.Row():
                send_btn = gr.Button("Kirim Pesan", variant="primary")
                reset_btn = gr.Button("Reset Percakapan", variant="secondary")
            gr.Examples(
                examples=[
                    ["min blouse krem uk M msh ready ga?", None],
                    ["CD masih ada?", None],
                    ["cawat", None],
                    ["saya ingin mengajukan keluhan", None],
                    ["cara pesennya gmn kak klo ke luar kota?", None],
                    ["tolong bikinin script python buat scraping dong", None],
                ],
                inputs=[msg_box, img_input],
            )
            meta_md = gr.Markdown(label="Info Routing & Intent")
            matched_tbl = gr.Dataframe(label="Produk Katalog Cocok (Stok Tersinkron)")

            def handle_reset_chat():
                pipeline.memory_store.reset_session("gradio-web-ui")
                return [], "", None, "Riwayat percakapan direset.", pd.DataFrame()

            send_btn.click(
                handle_web_chat,
                inputs=[msg_box, sender_box, img_input, chatbot],
                outputs=[chatbot, msg_box, img_input, meta_md, matched_tbl],
            )
            msg_box.submit(
                handle_web_chat,
                inputs=[msg_box, sender_box, img_input, chatbot],
                outputs=[chatbot, msg_box, img_input, meta_md, matched_tbl],
            )
            reset_btn.click(
                handle_reset_chat,
                outputs=[chatbot, msg_box, img_input, meta_md, matched_tbl],
            )

        with gr.Tab("Katalog & Simulasi Sync Stok"):
            gr.Markdown("Simulasikan pembaruan stok yang dipicu backend ke endpoint `/api/v1/rag/sync-stock`.")
            with gr.Row():
                pid_input = gr.Number(label="Product ID", value=10, precision=0)
                qty_input = gr.Number(label="Stok Baru (pcs)", value=5, precision=0)
                sync_btn = gr.Button("Sinkronkan Stok", variant="primary")
            sync_status = gr.Markdown()
            catalog_tbl = gr.Dataframe(value=_catalog_dataframe, label="Katalog Tersinkron Saat Ini")
            refresh_btn = gr.Button("Muat Ulang Katalog")

            sync_btn.click(handle_stock_sync, inputs=[pid_input, qty_input], outputs=[sync_status, catalog_tbl])
            refresh_btn.click(fn=_catalog_dataframe, outputs=[catalog_tbl])

        with gr.Tab("Smart Restock Narrative"):
            periode_box = gr.Textbox(label="Periode Label", value="2026-W49")
            gen_btn = gr.Button("Buat Narasi Restock Mingguan", variant="primary")
            narrative_out = gr.Markdown()
            gen_btn.click(handle_restock_narrative, inputs=[periode_box], outputs=[narrative_out])

    return demo

