import os
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseSettings):
    PORT: int = int(os.getenv("PORT", 8000))
    DEBUG: bool = os.getenv("DEBUG", "True").lower() == "true"
    
    # DB URL
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./textplus.db")
    
    # JWT
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "4eb8817a022f4625b8a6eb8c7bc76f14068367fdf51de846059d045d625d9cfb")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 1440))
    
    # SMS Credentials (none/empty defaults to Mock Provider)
    TWILIO_ACCOUNT_SID: str | None = os.getenv("TWILIO_ACCOUNT_SID")
    TWILIO_AUTH_TOKEN: str | None = os.getenv("TWILIO_AUTH_TOKEN")
    TWILIO_PHONE_NUMBER: str | None = os.getenv("TWILIO_PHONE_NUMBER")
    
    VONAGE_API_KEY: str | None = os.getenv("VONAGE_API_KEY")
    VONAGE_API_SECRET: str | None = os.getenv("VONAGE_API_SECRET")
    VONAGE_NUMBER: str | None = os.getenv("VONAGE_NUMBER")
    
    TELNYX_API_KEY: str | None = os.getenv("TELNYX_API_KEY")
    TELNYX_NUMBER: str | None = os.getenv("TELNYX_NUMBER")
    
    # Gemini API Key
    GEMINI_API_KEY: str | None = os.getenv("GEMINI_API_KEY")

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
