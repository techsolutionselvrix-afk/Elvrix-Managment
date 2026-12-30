from datetime import date, datetime, timedelta, timezone
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

IST = timezone(timedelta(hours=5, minutes=30))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    supabase_url: str
    supabase_publishable_key: str
    # Server only. Needed to create members and reset passwords.
    supabase_secret_key: str = ""
    # Comma separated list of browser origins allowed to call the API.
    cors_origins: str = "http://localhost:3000,http://localhost:8081"
    team_email_domain: str = "team.elvrixtechsolutions.com"

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def base_url(self) -> str:
        return self.supabase_url.rstrip("/")


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


def ist_today() -> date:
    return datetime.now(IST).date()
