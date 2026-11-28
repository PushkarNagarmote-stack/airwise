"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings sourced from environment variables or `.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AirWise API"
    app_version: str = "0.1.0"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    openaq_api_key: str = ""
    data_gov_in_api_key: str = ""

    # Comma-separated list of allowed frontend origins for CORS.
    allowed_origin: str = "http://localhost:5173"

    cache_ttl_seconds: int = Field(default=600, ge=60, le=3600)
    rate_limit_per_minute: int = Field(default=20, ge=1, le=600)
    http_timeout_seconds: float = Field(default=10.0, ge=1.0, le=60.0)

    @property
    def allowed_origins(self) -> list[str]:
        """Return parsed, non-empty CORS origins, defaulting to localhost Vite dev."""
        origins = [item.strip() for item in self.allowed_origin.split(",") if item.strip()]
        return origins or ["http://localhost:5173"]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
