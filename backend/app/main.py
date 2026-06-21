from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.database import engine
from app.models import Base
from app.routers import sessions, upload


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="Sistem evidencije prisustva", lifespan=lifespan)

app.include_router(sessions.router)
app.include_router(upload.router)


@app.get("/health")
async def health_check():
    return {"status": "ok"}
