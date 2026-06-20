from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings

settings = get_settings()


class Base(DeclarativeBase):
    pass


# Konekcija prema bazi se koristi kroz async sesije.
engine = create_async_engine(settings.database_url, echo=False)
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db():
    async with SessionLocal() as session:
        yield session


async def create_db_tables() -> None:
    # Za razvoj je dovoljno da aplikacija napravi pocetne tabele.
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
