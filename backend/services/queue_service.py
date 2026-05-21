"""Task queue abstraction: Redis/arq in production, in-process for dev."""

import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

import redis.asyncio as aioredis
from config import REDIS_URL, REDIS_AVAILABLE

logger = logging.getLogger("queue_service")

# ── Redis connection (lazy) ──
_redis: Optional[aioredis.Redis] = None


async def _get_redis() -> Optional[aioredis.Redis]:
    global _redis
    if not REDIS_AVAILABLE:
        return None
    if _redis is None:
        try:
            _redis = aioredis.from_url(REDIS_URL, decode_responses=True)
            await _redis.ping()
            logger.info("Redis connected at %s", REDIS_URL)
        except Exception as e:
            logger.warning("Redis unavailable (%s), using in-process mode", e)
            _redis = None
    return _redis


async def close_redis():
    global _redis
    if _redis:
        await _redis.close()
        _redis = None


# ── Task group management (Redis-backed or in-memory fallback) ──

# In-memory fallback for dev without Redis
_memory_store: dict[str, dict] = {}
TASK_TTL = 3600  # 1 hour


async def create_task_group(total: int) -> str:
    """Create a task group and return its ID. Frontend polls this."""
    task_id = str(uuid.uuid4())[:12]
    data = json.dumps({
        "status": "processing",
        "total": total,
        "done": 0,
        "results": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    r = await _get_redis()
    if r:
        await r.setex(f"task:{task_id}", TASK_TTL, data)
    else:
        _memory_store[task_id] = json.loads(data)
    return task_id


async def append_task_result(task_id: str, result: dict):
    """Append a single result to the task group."""
    r = await _get_redis()
    if r:
        raw = await r.get(f"task:{task_id}")
        if not raw:
            return
        group = json.loads(raw)
        group["results"].append(result)
        group["done"] += 1
        if group["done"] >= group["total"]:
            group["status"] = "done"
        await r.setex(f"task:{task_id}", TASK_TTL, json.dumps(group))
    else:
        group = _memory_store.get(task_id)
        if not group:
            return
        group["results"].append(result)
        group["done"] += 1
        if group["done"] >= group["total"]:
            group["status"] = "done"


async def get_task_group(task_id: str) -> Optional[dict]:
    """Get current status of a task group."""
    r = await _get_redis()
    if r:
        raw = await r.get(f"task:{task_id}")
        return json.loads(raw) if raw else None
    return _memory_store.get(task_id)


# ── Async task runner (shared between arq worker and in-process paths) ──

_BATCH_SEMAPHORE = asyncio.Semaphore(3)


async def run_generate_comment(
    student_id: int,
    style: str,
    user_id: str,
    semester_id: int,
) -> dict:
    """Generate one comment in a fresh DB session. Safe for concurrent use."""
    from database import async_session
    from services.archive_service import get_student_full_profile
    from services.ai_service import generate_comment
    from models import CommentHistory

    async with _BATCH_SEMAPHORE:
        try:
            async with async_session() as db:
                profile = await get_student_full_profile(db, student_id, user_id)
                if not profile:
                    return {"student_id": student_id, "comment": "", "error": "学生不存在"}
                events = profile.pop("events", [])
                text = await generate_comment(
                    student_profile=profile,
                    events=events,
                    style=style,
                )
                record = CommentHistory(
                    student_id=student_id,
                    content=text,
                    style=style,
                    semester_id=semester_id,
                    user_id=user_id,
                )
                db.add(record)
                await db.commit()
                return {"student_id": student_id, "comment": text, "style": style}
        except Exception as e:
            logger.exception("Comment generation failed for student %s", student_id)
            return {"student_id": student_id, "comment": "", "error": str(e)}


# ── arq worker function (decorator target for worker.py) ──

async def arq_generate_comment(ctx, student_id: int, style: str, user_id: str, semester_id: int) -> dict:
    """arq job: generate a single comment."""
    return await run_generate_comment(student_id, style, user_id, semester_id)


# ── Background task launcher ──

async def launch_batch_in_background(
    student_ids: list[int],
    style: str,
    user_id: str,
    semester_id: int,
) -> str:
    """Launch a batch of comment generations in the background. Returns task_id."""
    task_id = await create_task_group(len(student_ids))

    async def _run_all():
        for sid in student_ids:
            result = await run_generate_comment(sid, style, user_id, semester_id)
            await append_task_result(task_id, result)

    asyncio.create_task(_run_all())
    return task_id
