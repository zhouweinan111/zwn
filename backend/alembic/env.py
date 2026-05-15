from logging.config import fileConfig

from sqlalchemy import create_engine
from sqlalchemy import pool

from alembic import context

import sys
import os

# Ensure database.py's async engine creation doesn't fail during import.
# Use SQLite (aiosqlite) for autogenerate when PostgreSQL is unavailable.
if "DATABASE_URL" not in os.environ:
    os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./class_ai.db"

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from database import Base
from models import *  # noqa: F401,F403 — ensure all models registered

# Alembic needs a synchronous driver. Derive from env or default.
_raw_url = os.environ.get("DATABASE_URL", "sqlite+aiosqlite:///./class_ai.db")
_sync_url = _raw_url.replace("+asyncpg", "+psycopg2").replace("+aiosqlite", "+pysqlite")

config = context.config
config.set_main_option("sqlalchemy.url", _sync_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = create_engine(
        config.get_main_option("sqlalchemy.url"),
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection, target_metadata=target_metadata
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
