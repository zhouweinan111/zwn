from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db
from models import Event, ClassInfo, ActivityPlan, Student, User
from schemas import ActivityRequest
from services.ai_service import generate_activity_plan
from services.archive_service import get_class_timeline
from routers.semesters import get_active_semester_id
from dependencies import pagination, get_current_user
from middleware import limiter

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("/generate")
@limiter.limit("5/minute")
async def generate_activity(
    request: Request,
    data: ActivityRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate a complete activity plan based on class context."""

    # Get class info
    class_info = None
    ci_result = await db.execute(
        select(ClassInfo).where(ClassInfo.user_id == current_user.id).limit(1)
    )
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
        select(Event)
        .where(Event.user_id == current_user.id)
        .order_by(Event.created_at.desc()).limit(20)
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

    # Get student summaries for personalized attention
    students_result = await db.execute(
        select(Student).where(Student.user_id == current_user.id)
    )
    students = students_result.scalars().all()
    student_summaries = [
        {
            "name": s.name,
            "character_tags": s.character_tags or [],
            "behavior_notes": s.behavior_notes or "",
            "special_needs": s.special_needs or "",
            "social_tags": s.social_tags or [],
        }
        for s in students
    ]

    plan_text = await generate_activity_plan(
        activity_type=data.activity_type,
        topic=data.topic,
        class_events=class_events,
        class_info=class_info,
        custom_notes=data.custom_notes,
        student_summaries=student_summaries,
    )

    # Save to database
    semester_id = await get_active_semester_id(db, current_user.id)
    record = ActivityPlan(
        activity_type=data.activity_type,
        topic=data.topic or "AI推荐",
        plan=plan_text,
        semester_id=semester_id,
        user_id=current_user.id,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)

    return {
        "id": record.id,
        "activity_type": data.activity_type,
        "topic": data.topic or "AI推荐",
        "plan": plan_text,
    }


@router.get("/history")
async def get_activity_history(
    semester_id: int = None,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get list of previously generated activity plans, optionally filtered by semester."""
    query = select(ActivityPlan).where(ActivityPlan.user_id == current_user.id).order_by(ActivityPlan.generated_at.desc())
    if semester_id is not None:
        query = query.where(ActivityPlan.semester_id == semester_id)
    query = query.offset(p["offset"]).limit(p["limit"])
    result = await db.execute(query)
    plans = result.scalars().all()
    return [
        {
            "id": p.id,
            "activity_type": p.activity_type,
            "topic": p.topic,
            "generated_at": p.generated_at.isoformat() if p.generated_at else "",
            "plan_preview": p.plan[:200] + "..." if len(p.plan) > 200 else p.plan,
            "starred": p.starred,
        }
        for p in plans
    ]


@router.get("/history/{plan_id}")
async def get_activity_plan(
    plan_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a previously generated activity plan by ID."""
    result = await db.execute(
        select(ActivityPlan).where(and_(ActivityPlan.id == plan_id, ActivityPlan.user_id == current_user.id))
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="方案不存在")
    return {
        "id": plan.id,
        "activity_type": plan.activity_type,
        "topic": plan.topic,
        "plan": plan.plan,
        "generated_at": plan.generated_at.isoformat() if plan.generated_at else "",
    }


@router.patch("/history/{plan_id}/star")
async def toggle_activity_star(
    plan_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ActivityPlan).where(and_(ActivityPlan.id == plan_id, ActivityPlan.user_id == current_user.id))
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    record.starred = not record.starred
    await db.commit()
    return {"starred": record.starred}
