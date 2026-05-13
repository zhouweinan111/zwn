from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from database import get_db
from models import Semester
from pydantic import BaseModel
from datetime import date
from typing import Optional


class SemesterCreate(BaseModel):
    name: str
    start_date: date
    end_date: date


class SemesterUpdate(BaseModel):
    name: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


router = APIRouter(prefix="/api/semesters", tags=["semesters"])


async def get_active_semester_id(db: AsyncSession) -> int | None:
    """Get the ID of the currently active semester, or None."""
    result = await db.execute(select(Semester).where(Semester.is_active == True))
    semester = result.scalar_one_or_none()
    return semester.id if semester else None


@router.get("/")
async def list_semesters(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Semester).order_by(Semester.start_date.desc()))
    return result.scalars().all()


@router.get("/current")
async def get_current_semester(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Semester).where(Semester.is_active == True))
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="未设置当前学期")
    return semester


@router.post("/", status_code=201)
async def create_semester(data: SemesterCreate, db: AsyncSession = Depends(get_db)):
    semester = Semester(
        name=data.name,
        start_date=data.start_date,
        end_date=data.end_date,
        is_active=False,
    )
    db.add(semester)
    await db.commit()
    await db.refresh(semester)
    return semester


@router.put("/{semester_id}")
async def update_semester(semester_id: int, data: SemesterUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Semester).where(Semester.id == semester_id))
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(semester, key, value)
    await db.commit()
    await db.refresh(semester)
    return semester


@router.post("/{semester_id}/activate")
async def activate_semester(semester_id: int, db: AsyncSession = Depends(get_db)):
    # Deactivate all semesters
    await db.execute(update(Semester).values(is_active=False))
    # Activate the selected one
    result = await db.execute(select(Semester).where(Semester.id == semester_id))
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    semester.is_active = True
    await db.commit()
    await db.refresh(semester)
    return semester


@router.delete("/{semester_id}", status_code=204)
async def delete_semester(semester_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Semester).where(Semester.id == semester_id))
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    await db.delete(semester)
    await db.commit()


@router.get("/{semester_id}/report")
async def get_semester_report(semester_id: int, db: AsyncSession = Depends(get_db)):
    """Generate a semester-end report with full timeline and statistics."""
    result = await db.execute(select(Semester).where(Semester.id == semester_id))
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")

    from models import Event, CommentHistory, CommunicationLog, Student, ActivityPlan

    # Get all events for this semester
    events_result = await db.execute(
        select(Event).where(Event.semester_id == semester_id).order_by(Event.created_at.asc())
    )
    events = events_result.scalars().all()

    # Get all comments for this semester
    comments_result = await db.execute(
        select(CommentHistory).where(CommentHistory.semester_id == semester_id).order_by(CommentHistory.generated_at.asc())
    )
    comments = comments_result.scalars().all()

    # Get communication logs
    comms_result = await db.execute(
        select(CommunicationLog).where(CommunicationLog.semester_id == semester_id).order_by(CommunicationLog.created_at.asc())
    )
    comms = comms_result.scalars().all()

    # Get activities
    activities_result = await db.execute(
        select(ActivityPlan).where(ActivityPlan.semester_id == semester_id).order_by(ActivityPlan.generated_at.asc())
    )
    activities = activities_result.scalars().all()

    # Get all students
    students_result = await db.execute(select(Student))
    students = students_result.scalars().all()

    # Statistics
    event_nature_counts = {}
    for e in events:
        nature = e.event_nature
        event_nature_counts[nature] = event_nature_counts.get(nature, 0) + 1

    student_event_counts = {}
    for e in events:
        if e.student_id:
            student_event_counts[e.student_id] = student_event_counts.get(e.student_id, 0) + 1

    # Build timeline
    timeline = []
    for e in events:
        timeline.append({
            "type": "event",
            "date": e.created_at.isoformat() if e.created_at else "",
            "nature": e.event_nature,
            "description": e.description,
        })
    for c in comments:
        timeline.append({
            "type": "comment",
            "date": c.generated_at.isoformat() if c.generated_at else "",
            "student_id": c.student_id,
            "style": c.style,
        })
    for cm in comms:
        timeline.append({
            "type": "communication",
            "date": cm.created_at.isoformat() if cm.created_at else "",
            "student_id": cm.student_id,
        })
    for a in activities:
        timeline.append({
            "type": "activity",
            "date": a.generated_at.isoformat() if a.generated_at else "",
            "activity_type": a.activity_type,
            "topic": a.topic,
        })

    timeline.sort(key=lambda x: x["date"])

    return {
        "semester": {
            "id": semester.id,
            "name": semester.name,
            "start_date": semester.start_date.isoformat() if semester.start_date else "",
            "end_date": semester.end_date.isoformat() if semester.end_date else "",
        },
        "statistics": {
            "total_events": len(events),
            "event_nature_counts": event_nature_counts,
            "total_comments": len(comments),
            "total_communications": len(comms),
            "total_activities": len(activities),
            "student_count": len(students),
            "most_active_student_ids": sorted(student_event_counts, key=student_event_counts.get, reverse=True)[:5],
        },
        "timeline": timeline,
    }
