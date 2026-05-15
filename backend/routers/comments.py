from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import CommentHistory
from schemas import CommentRequest, BatchCommentRequest
from services.ai_service import generate_comment
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id
from dependencies import pagination

router = APIRouter(prefix="/api/comments", tags=["comments"])


@router.post("/generate")
async def generate_single_comment(data: CommentRequest, db: AsyncSession = Depends(get_db)):
    profile = await get_student_full_profile(db, data.student_id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")

    events = profile.pop("events", [])
    comment_text = await generate_comment(
        student_profile=profile,
        events=events,
        style=data.style,
        custom_instruction=data.custom_instruction
    )

    semester_id = await get_active_semester_id(db)
    record = CommentHistory(
        student_id=data.student_id,
        content=comment_text,
        style=data.style,
        semester_id=semester_id,
    )
    db.add(record)
    await db.commit()

    return {"student_id": data.student_id, "comment": comment_text, "style": data.style}


@router.post("/generate-batch")
async def generate_batch_comments(data: BatchCommentRequest, db: AsyncSession = Depends(get_db)):
    results = []
    semester_id = await get_active_semester_id(db)
    for student_id in data.student_ids:
        profile = await get_student_full_profile(db, student_id)
        if not profile:
            results.append({"student_id": student_id, "comment": "", "error": "学生不存在"})
            continue
        events = profile.pop("events", [])
        comment_text = await generate_comment(
            student_profile=profile,
            events=events,
            style=data.style,
        )
        record = CommentHistory(student_id=student_id, content=comment_text, style=data.style, semester_id=semester_id)
        db.add(record)
        results.append({"student_id": student_id, "comment": comment_text, "style": data.style})
    await db.commit()
    return results


@router.get("/history/{student_id}")
async def get_comment_history(
    student_id: int,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(CommentHistory)
        .where(CommentHistory.student_id == student_id)
        .order_by(CommentHistory.generated_at.desc())
        .offset(p["offset"])
        .limit(p["limit"])
    )
    return result.scalars().all()


@router.patch("/history/{comment_id}/star")
async def toggle_comment_star(comment_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(CommentHistory).where(CommentHistory.id == comment_id))
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    record.starred = not record.starred
    await db.commit()
    return {"starred": record.starred}
