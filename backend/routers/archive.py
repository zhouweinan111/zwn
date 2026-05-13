from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db
from services.archive_service import get_student_full_profile, get_student_timeline, get_class_timeline

router = APIRouter(prefix="/api/archive", tags=["archive"])


@router.get("/student/{student_id}")
async def student_profile(student_id: int, db: AsyncSession = Depends(get_db)):
    profile = await get_student_full_profile(db, student_id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")
    return profile


@router.get("/student/{student_id}/timeline")
async def student_timeline(student_id: int, db: AsyncSession = Depends(get_db)):
    timeline = await get_student_timeline(db, student_id)
    return timeline


@router.get("/class-timeline")
async def class_timeline(db: AsyncSession = Depends(get_db)):
    timeline = await get_class_timeline(db)
    return timeline
