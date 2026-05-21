"""arq worker — run with: arq worker.WorkerSettings

Start:  arq backend.worker.WorkerSettings
"""

from arq.connections import RedisSettings
from services.queue_service import arq_generate_comment
from config import REDIS_URL


async def startup(ctx):
    """Worker startup — verify DB connection."""
    from database import init_db
    await init_db()


async def shutdown(ctx):
    """Worker cleanup."""
    from services.queue_service import close_redis
    await close_redis()


class WorkerSettings:
    functions = [arq_generate_comment]
    redis_settings = RedisSettings.from_dsn(REDIS_URL)
    max_jobs = 20
    job_timeout = 60  # 60s max per comment generation
    poll_delay = 0.5
    on_startup = startup
    on_shutdown = shutdown
