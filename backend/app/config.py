from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Osnovna podesavanja aplikacije.
    database_url: str = "postgresql+asyncpg://postgres:postgres@postgres:5432/attendance"
    institution_domain: str = "example.edu"
    qr_token_ttl_seconds: int = 300
    qr_refresh_interval_seconds: int = 30
    attendance_threshold: float = 0.8
    jwt_secret: str = "change-me"
    keycloak_url: str = "http://keycloak:8080"
    keycloak_realm: str = "attendance"
    keycloak_client_id: str = "attendance-app"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


@lru_cache
def get_settings() -> Settings:
    return Settings()
