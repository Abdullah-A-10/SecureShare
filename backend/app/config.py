from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    DATABASE_URL: str = "sqlite:///./secureshare.db"
    STORAGE_DIR: str = "./storage"
    TEMP_DIR: str = "./storage/temp"

    MAX_FILE_SIZE_MB: int = 100
    CHUNK_SIZE_MB: int = 4

    AES_KEY_HEX: str

    # Comma-separated list of allowed frontend origins
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    TLS_CERTFILE: str = ""
    TLS_KEYFILE: str = ""

    @field_validator("SECRET_KEY")
    @classmethod
    def _check_secret(cls, v):
        if len(v) < 32 or v.startswith("CHANGE_ME"):
            raise ValueError("SECRET_KEY must be a random string of at least 32 characters")
        return v

    @field_validator("AES_KEY_HEX")
    @classmethod
    def _check_aes(cls, v):
        try:
            ok = len(bytes.fromhex(v)) == 32
        except ValueError:
            ok = False
        if not ok:
            raise ValueError("AES_KEY_HEX must be exactly 64 hex characters (32 bytes)")
        return v

    @property
    def max_file_size_bytes(self) -> int:
        return self.MAX_FILE_SIZE_MB * 1024 * 1024

    @property
    def chunk_size_bytes(self) -> int:
        return self.CHUNK_SIZE_MB * 1024 * 1024

    @property
    def upload_dir(self) -> str:
        return str(Path(self.STORAGE_DIR) / "uploads")

    @property
    def cors_origins(self) -> list:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
Path(settings.TEMP_DIR).mkdir(parents=True, exist_ok=True)
