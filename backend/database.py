import asyncio
import logging
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import event
from config import DATABASE_URL

logger = logging.getLogger("database")

_is_sqlite = "sqlite" in DATABASE_URL

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_size=1 if _is_sqlite else 20,
    max_overflow=0 if _is_sqlite else 40,
    pool_recycle=1800 if _is_sqlite else 3600,
    pool_pre_ping=True,
    connect_args={"timeout": 15} if _is_sqlite else {
        "server_settings": {"application_name": "class_ai"},
        "connect_timeout": 10,
    },
)


@event.listens_for(engine.sync_engine, "connect")
def _set_sqlite_pragma(dbapi_connection, connection_record):
    """Enable FK constraints for SQLite (needed for ON DELETE CASCADE)."""
    if _is_sqlite:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()


async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with async_session() as session:
        yield session


async def init_db():
    if _is_sqlite:
        print("init_db: SQLite — schema managed by Alembic, run `alembic upgrade head`")
    else:
        # Verify PostgreSQL connection on startup
        retries = 5
        for attempt in range(retries):
            try:
                async with engine.connect() as conn:
                    await conn.execute(
                        __import__("sqlalchemy").text("SELECT 1")
                    )
                logger.info("PostgreSQL connection verified")
                return
            except Exception as e:
                if attempt < retries - 1:
                    delay = 1.0 * (2 ** attempt)
                    logger.warning(
                        f"PostgreSQL connection attempt {attempt + 1}/{retries} failed: {e}, retrying in {delay}s"
                    )
                    await asyncio.sleep(delay)
                else:
                    logger.error(f"PostgreSQL connection failed after {retries} attempts: {e}")
                    raise
