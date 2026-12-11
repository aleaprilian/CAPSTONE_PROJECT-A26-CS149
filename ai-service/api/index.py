from __future__ import annotations

import os
import sys
from pathlib import Path

# Pastikan root ai-service ada di sys.path dan mode serverless aktif sebelum inisialisasi tunggal app.
AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

os.environ.setdefault("VERCEL", "1")
os.environ.setdefault("USE_TRANSFORMER_EMBEDDINGS", "false")

from app.main import app  # noqa: E402, F401
