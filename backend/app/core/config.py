from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "Bus Management Platform API"
    app_version: str = "0.2.0"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://bmp_admin:change_me@localhost:5432/bus_management_db"
    jwt_secret_key: str = "CHANGE_THIS_SECRET_BEFORE_DEPLOYMENT"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    cors_origins: str = "http://localhost:3000,http://localhost:5173"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

settings = Settings()
