from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    app_name: str = "RoyalStore AI Service"
    app_version: str = "0.1.0"
    environment: str = "development"
    port: int = 8000
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # LLM Providers & Fallback
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    local_llm_base_url: str = "http://localhost:11434"
    local_llm_model: str = "qwen2.5:3b"
    local_llm_api_key: str = ""
    llm_timeout_seconds: float = 15.0
    local_llm_timeout_seconds: float = 15.0

    # Embeddings & Vector Store (Multimodal RAG)
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    clip_model: str = "clip-ViT-B-32"
    use_transformer_embeddings: bool = True
    vector_store_dir: str = str(AI_SERVICE_ROOT / "data" / "vector_store")
    artifacts_dir: str = str(AI_SERVICE_ROOT / "artifacts")
    intent_finetuned_dir: str = str(AI_SERVICE_ROOT / "artifacts" / "candidates" / "indobertweet-base-uncased")
    intent_hf_repo_id: str = ""
    intent_apply_slang_norm: bool = False
    seed_catalog_on_startup: bool = True

    # Backend / Supabase / Sync Security
    backend_api_url: str = "http://backend:3000/api/v1"
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    ai_sync_api_key: str = ""

    # Telegram Bot, Owner Whitelist & Complaint Forwarding
    telegram_bot_token: str = ""
    telegram_webhook_secret: str = ""
    telegram_complaint_chat_id: str = ""
    telegram_owner_ids: str = ""
    telegram_admin_chat_id: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def telegram_owner_set(self) -> set[str]:
        combined = f"{self.telegram_owner_ids},{self.telegram_admin_chat_id}"
        return {
            item.strip().lstrip("@").lower()
            for item in combined.split(",")
            if item.strip()
        }

    @property
    def telegram_admin_chat_ids(self) -> set[str]:
        return self.telegram_owner_set


@lru_cache
def get_settings() -> Settings:
    return Settings()

