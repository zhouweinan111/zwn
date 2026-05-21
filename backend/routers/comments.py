import asyncio
import logging
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db, async_session
from models import CommentHistory, User
from schemas import CommentRequest, BatchCommentRequest
from services.ai_service import generate_comment
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id
from dependencies import pagination, get_current_user
from middleware import limiter

logger = logging.getLogger("comments")
router = APIRouter(prefix="/api/comments", tags=["comments"])

# Max concurrent AI calls for batch generation
_BATCH_CONCURRENCY = 3


@router.post("/generate")
@limiter.limit("10/minute")
async def generate_single_comment(
    request: Request,
    data: CommentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = await get_student_full_profile(db, data.student_id, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")

    events = profile.pop("events", [])
    comment_text = await generate_comment(
        student_profile=profile,
        events=events,
        style=data.style,
        custom_instruction=data.custom_instruction
    )

    semester_id = await get_active_semester_id(db, current_user.id)
    record = CommentHistory(
        student_id=data.student_id,
        content=comment_text,
        style=data.style,
        semester_id=semester_id,
        user_id=current_user.id,
    )
    db.add(record)
    await db.commit()

    return {"student_id": data.student_id, "comment": comment_text, "style": data.style}


async def _generate_one(
    student_id: int,
    style: str,
    user_id,
    semester_id: int,
    sem: asyncio.Semaphore,
) -> dict:
    """Generate a single comment in its own DB session. Safe for concurrent use."""
    async with sem:
        try:
            async with async_session() as db:
                profile = await get_student_full_profile(db, student_id, user_id)
                if not profile:
                    return {"student_id": student_id, "comment": "", "error": "学生不存在"}
                events = profile.pop("events", [])
                comment_text = await generate_comment(
                    student_profile=profile,
                    events=events,
                    style=style,
                )
                record = CommentHistory(
                    student_id=student_id,
                    content=comment_text,
                    style=style,
                    semester_id=semester_id,
                    user_id=user_id,
                )
                db.add(record)
                await db.commit()
                return {"student_id": student_id, "comment": comment_text, "style": style}
        except Exception as e:
            logger.exception("Batch comment failed for student %s", student_id)
            return {"student_id": student_id, "comment": "", "error": str(e)}


@router.post("/generate-batch")
@limiter.limit("3/minute")
async def generate_batch_comments(
    request: Request,
    data: BatchCommentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate comments for multiple students concurrently (max 3 at a time)."""
    if len(data.student_ids) > 50:
        raise HTTPException(status_code=400, detail="单次最多50名学生")

    semester_id = await get_active_semester_id(db, current_user.id)

    sem = asyncio.Semaphore(_BATCH_CONCURRENCY)
    tasks = [
        _generate_one(sid, data.style, current_user.id, semester_id, sem)
        for sid in data.student_ids
    ]
    results = await asyncio.gather(*tasks)
    return list(results)


@router.post("/generate-batch-async")
@limiter.limit("3/minute")
async def generate_batch_async(
    request: Request,
    data: BatchCommentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Launch batch comment generation in background. Returns task_id for polling."""
    if len(data.student_ids) > 50:
        raise HTTPException(status_code=400, detail="单次最多50名学生")

    semester_id = await get_active_semester_id(db, current_user.id)

    from services.queue_service import launch_batch_in_background
    task_id = await launch_batch_in_background(
        student_ids=data.student_ids,
        style=data.style,
        user_id=str(current_user.id),
        semester_id=semester_id,
    )
    return {"task_id": task_id, "total": len(data.student_ids), "status": "processing"}


@router.get("/task/{task_id}")
async def get_task_status(
    task_id: str,
    current_user: User = Depends(get_current_user),
):
    """Poll batch generation progress."""
    from services.queue_service import get_task_group
    group = await get_task_group(task_id)
    if not group:
        raise HTTPException(status_code=404, detail="任务不存在或已过期")
    return group


@router.get("/history")
async def get_all_comment_history(
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CommentHistory)
        .where(CommentHistory.user_id == current_user.id)
        .order_by(CommentHistory.generated_at.desc())
        .offset(p["offset"])
        .limit(p["limit"])
    )
    return result.scalars().all()


@router.get("/history/{student_id}")
async def get_comment_history(
    student_id: int,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CommentHistory)
        .where(and_(CommentHistory.student_id == student_id, CommentHistory.user_id == current_user.id))
        .order_by(CommentHistory.generated_at.desc())
        .offset(p["offset"])
        .limit(p["limit"])
    )
    return result.scalars().all()


@router.delete("/history/{comment_id}/delete")
async def delete_comment(
    comment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CommentHistory).where(
            and_(CommentHistory.id == comment_id, CommentHistory.user_id == current_user.id)
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    await db.delete(record)
    await db.commit()
    return {"ok": True}


@router.patch("/history/{comment_id}/star")
async def toggle_comment_star(
    comment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CommentHistory).where(and_(CommentHistory.id == comment_id, CommentHistory.user_id == current_user.id))
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    record.starred = not record.starred
    await db.commit()
    return {"starred": record.starred}
