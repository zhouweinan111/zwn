from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db
from models import Event, User
from schemas import ObservationRequest
from services.ai_service import analyze_observation_patterns
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id
from dependencies import get_current_user

router = APIRouter(prefix="/api/observations", tags=["observations"])


@router.post("/analyze")
async def analyze_student_observations(
    data: ObservationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Analyze behavior patterns for a student based on concern-tagged events."""

    profile = await get_student_full_profile(db, data.student_id, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")

    semester_id = await get_active_semester_id(db, current_user.id)

    # Get concern-tagged events
    concern_query = select(Event).where(
        and_(
            Event.student_id == data.student_id,
            Event.event_nature.in_(["需关注"]),
            Event.user_id == current_user.id,
        )
    ).where(Event.semester_id == semester_id).order_by(Event.created_at.desc()).limit(20)
    concern_result = await db.execute(concern_query)
    concern_events = [
        {
            "event_nature": e.event_nature,
            "description": e.description,
            "created_at": e.created_at.isoformat() if e.created_at else "",
        }
        for e in reversed(concern_result.scalars().all())
    ]

    # Get all events for this student
    all_query = select(Event).where(
        and_(
            Event.student_id == data.student_id,
            Event.user_id == current_user.id,
        )
    ).where(Event.semester_id == semester_id).order_by(Event.created_at.desc()).limit(30)
    all_result = await db.execute(all_query)
    all_events = [
        {
            "event_nature": e.event_nature,
            "description": e.description,
            "created_at": e.created_at.isoformat() if e.created_at else "",
        }
        for e in reversed(all_result.scalars().all())
    ]

    # If teacher is recording a new observation, save it as an event
    if data.observation_type and data.description:
        semester_id = await get_active_semester_id(db, current_user.id)
        event = Event(
            student_id=data.student_id,
            event_type="个体",
            event_nature="需关注",
            description=f"[{data.observation_type}] {data.description}",
            semester_id=semester_id,
            user_id=current_user.id,
        )
        db.add(event)
        await db.commit()
        # Add to concern events for analysis
        concern_events.append({
            "event_nature": "需关注",
            "description": f"[{data.observation_type}] {data.description}",
            "created_at": "刚刚",
        })

    analysis = await analyze_observation_patterns(
        student_profile=profile,
        concern_events=concern_events,
        all_events=all_events,
    )

    return {
        "student_id": data.student_id,
        "student_pinyin": profile.get("name", ""),
        "concern_events_count": len(concern_events),
        "concern_events": concern_events,
        "pattern_summary": analysis["pattern_summary"],
        "warning_level": analysis["warning_level"],
        "talk_strategies": "",
    }


@router.get("/overview")
async def get_class_observation_overview(
    threshold: int = Query(default=2, ge=1, le=20),
    semester_id: int = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a class-wide overview of students with concern events exceeding threshold."""

    from models import Student
    students_result = await db.execute(
        select(Student).where(Student.user_id == current_user.id)
    )
    students = students_result.scalars().all()

    overview = []
    for student in students:
        query = select(Event).where(
            and_(
                Event.student_id == student.id,
                Event.event_nature == "需关注",
                Event.user_id == current_user.id,
            )
        )
        if semester_id is not None:
            query = query.where(Event.semester_id == semester_id)
        count_result = await db.execute(query)
        count = len(count_result.scalars().all())

        if count >= threshold:
            overview.append({
                "student_id": student.id,
                "name": student.name,
                "concern_count": count,
                "character_tags": student.character_tags or [],
                "behavior_notes": student.behavior_notes or "",
            })

    overview.sort(key=lambda x: x["concern_count"], reverse=True)
    return overview
