import os
from pathlib import Path

from dotenv import load_dotenv


# Local development reads .env. Cloud environment variables take precedence.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def get_database_url():
    value = os.getenv("DATABASE_URL")
    if not value:
        raise RuntimeError("DATABASE_URL is not configured for the backend.")
    return value


def get_allowed_origins():
    value = os.getenv(
        "ALLOWED_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173",
    )
    return [origin.strip().rstrip("/") for origin in value.split(",") if origin.strip()]
