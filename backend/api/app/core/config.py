from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROVIDER_INCOMPLETE = "BASE_URL과 MODEL_NAME은 함께 설정해야 합니다."
GATEWAY_GEMINI_ONLY = (
    "AI_RAIL=gateway는 Gemini 전용입니다. BASE_URL/MODEL_NAME을 쓸 때는 AI_RAIL=direct로 두세요."
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    app_version: str = "0.1.0"
    root_path: str = ""

    storage_backend: str = "local"
    storage_dir: str = "/data/uploads"
    storage_public_base_url: str = "https://chongdae.hajin.xyz/api/static"
    storage_max_bytes: int = 12 * 1024 * 1024

    database_url: str

    chain_svc_url: str = "http://localhost:8081"
    chain_enabled: bool = False
    chain_svc_timeout: float = 60.0

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_ttl: int = 60 * 60
    refresh_token_ttl: int = 60 * 60 * 24 * 14

    service_token: str

    usdc_mint: str = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"

    nonce_ttl: int = 300

    webhook_secret: str = ""
    paysh_gemini_cost: int = 2000

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    ai_rail: str = "direct"
    x402_review_reserve: int = 250_000

    llm_base_url: str = Field(default="", validation_alias="BASE_URL")
    llm_model: str = Field(default="", validation_alias="MODEL_NAME")
    llm_api_key: str = Field(default="", validation_alias="API_KEY")
    llm_timeout: float = 60.0

    @property
    def openai_compatible(self) -> bool:
        return bool(self.llm_base_url and self.llm_model)

    @property
    def ai_model(self) -> str:
        return self.llm_model if self.openai_compatible else self.gemini_model

    @model_validator(mode="after")
    def _check_ai_provider(self) -> "Settings":
        if bool(self.llm_base_url) != bool(self.llm_model):
            raise ValueError(PROVIDER_INCOMPLETE)
        if self.openai_compatible and self.ai_rail == "gateway":
            raise ValueError(GATEWAY_GEMINI_ONLY)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
