from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Event, ClassInfo
from schemas import ActivityRequest
from services.ai_service import generate_activity_plan
from services.archive_service import get_class_timeline

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("/generate")
async def generate_activity(data: ActivityRequest, db: AsyncSession = Depends(get_db)):
    """Generate a complete activity plan based on class context."""

    # Get class info
    class_info = None
    ci_result = await db.execute(select(ClassInfo).limit(1))
    ci = ci_result.scalar_one_or_none()
    if ci:
        class_info = {
            "grade": ci.grade,
            "student_count": ci.student_count,
            "class_name": ci.class_name,
            "class_style_keywords": ci.class_style_keywords or [],
            "development_goals": ci.development_goals,
        }

    # Get recent class events (last 20, all types)
    events_result = await db.execute(
        select(Event).order_by(Event.created_at.desc()).limit(20)
    )
    events = events_result.scalars().all()
    class_events = [
        {
            "event_type": e.event_type,
            "event_nature": e.event_nature,
            "description": e.description,
            "created_at": e.created_at.isoformat() if e.created_at else "",
        }
        for e in reversed(events)
    ]

    plan_text = await generate_activity_plan(
        activity_type=data.activity_type,
        topic=data.topic,
        class_events=class_events,
        class_info=class_info,
        custom_notes=data.custom_notes,
    )

    return {
        "activity_type": data.activity_type,
        "topic": data.topic or "AI推荐",
        "plan": plan_text,
    }
