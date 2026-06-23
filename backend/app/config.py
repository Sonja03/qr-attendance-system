from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Vrijednosti se citaju iz .env fajla ili environment varijabli.
    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@postgres:5432/attendance",
        validation_alias="DATABASE_URL",
    )
    institution_domain: str = Field(default="example.edu", validation_alias="INSTITUTION_DOMAIN")
    student_email_domain: str = Field(default="student.example.edu", validation_alias="STUDENT_EMAIL_DOMAIN")
    qr_token_ttl_seconds: int = Field(default=300, validation_alias="QR_TOKEN_TTL_SECONDS")
    qr_refresh_interval_seconds: int = Field(default=30, validation_alias="QR_REFRESH_INTERVAL_SECONDS")
    attendance_threshold: float = Field(default=0.8, validation_alias="ATTENDANCE_THRESHOLD")
    jwt_secret: str = Field(default="change-me", validation_alias="JWT_SECRET")
    keycloak_url: str = Field(default="http://keycloak:8080", validation_alias="KEYCLOAK_URL")
    keycloak_realm: str = Field(default="attendance", validation_alias="KEYCLOAK_REALM")
    keycloak_client_id: str = Field(default="attendance-frontend", validation_alias="KEYCLOAK_CLIENT_ID")
    keycloak_issuer: str | None = Field(default=None, validation_alias="KEYCLOAK_ISSUER")
    keycloak_jwks_url: str | None = Field(default=None, validation_alias="KEYCLOAK_JWKS_URL")
    auth_enabled: bool = Field(default=False, validation_alias="AUTH_ENABLED")
    frontend_url: str = Field(default="http://localhost:5173", validation_alias="FRONTEND_URL")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
