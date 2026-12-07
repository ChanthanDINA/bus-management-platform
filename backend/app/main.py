from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.core.config import settings
from app.db.session import engine
from app.api.router import api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Fail fast if database is unavailable; schema is managed by Milestone 1.
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    yield
    engine.dispose()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Intercity Bus Management Platform API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/health/live", tags=["Health"])
def liveness():
    return {"status": "alive", "service": "bmp-api"}

@app.get("/health/ready", tags=["Health"])
def readiness():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ready", "database": "connected"}
