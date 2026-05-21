from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db
from models import Student, Event, User
from schemas import MediationRequest, DisciplineRequest
from services.ai_service import generate_mediation_guidance, generate_discipline_suggestion
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id
from dependencies import pagination, get_current_user
from middleware import limiter

router = APIRouter(prefix="/api/mediation", tags=["mediation"])


@router.post("/guidance")
@limiter.limit("10/minute")
async def get_mediation_guidance(
    request: Request,
    data: MediationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI guidance for any step of the 5-step mediation flow."""
    if data.step < 1 or data.step > 5:
        raise HTTPException(status_code=400, detail="步骤必须在1-5之间")

    # Load involved student profiles
    involved_students = []
    for sid in data.involved_student_ids:
        profile = await get_student_full_profile(db, sid, current_user.id)
        if profile:
            involved_students.append(profile)

    if not involved_students:
        raise HTTPException(status_code=400, detail="至少需要一名涉及学生")

    # Load witness profiles if any
    witness_students = []
    for sid in data.witness_student_ids:
        profile = await get_student_full_profile(db, sid, current_user.id)
        if profile:
            witness_students.append(profile)

    result = await generate_mediation_guidance(
        step=data.step,
        involved_students=involved_students,
        dispute_type=data.dispute_type,
        severity=data.severity,
        description=data.description,
        witness_students=witness_students if witness_students else None,
        is_first_time=data.is_first_time,
        occurred_during=data.occurred_during,
        previous_step_data=data.previous_step_data,
    )

    # Save event record on step 1
    if data.step == 1:
        semester_id = await get_active_semester_id(db, current_user.id)
        event = Event(
            event_type="纠纷",
            event_nature="纠纷调解",
            description=data.description,
            severity=data.severity,
            related_student_ids=data.involved_student_ids,
            semester_id=semester_id,
            user_id=current_user.id,
        )
        db.add(event)
        await db.commit()

    return result


@router.post("/discipline")
async def get_discipline_suggestion(
    data: DisciplineRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI-generated discipline suggestions with compliance guardrails."""

    # Load student profile
    profile = await get_student_full_profile(db, data.student_id, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")

    # Get past discipline events
    events_result = await db.execute(
        select(Event).where(
            and_(
                Event.student_id == data.student_id,
                Event.event_nature == "纪律管理",
                Event.user_id == current_user.id,
            )
        ).order_by(Event.created_at.desc()).limit(10)
    )
    past_behaviors = [
        {
            "description": e.description,
            "created_at": e.created_at.isoformat() if e.created_at else "",
        }
        for e in events_result.scalars().all()
    ]

    result = await generate_discipline_suggestion(
        student_profile=profile,
        behavior_type=data.behavior_type,
        description=data.description,
        frequency=data.frequency,
        severity=data.severity,
        past_behaviors=past_behaviors if past_behaviors else None,
    )

    # Save discipline event record
    semester_id = await get_active_semester_id(db, current_user.id)
    event = Event(
        student_id=data.student_id,
        event_type="纪律",
        event_nature="纪律管理",
        description=data.description,
        severity=data.severity,
        semester_id=semester_id,
        user_id=current_user.id,
    )
    db.add(event)
    await db.commit()

    return result


@router.get("/discipline/history/{student_id}")
async def get_discipline_history(
    student_id: int,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get discipline history for a student."""
    result = await db.execute(
        select(Event).where(
            and_(
                Event.student_id == student_id,
                Event.event_nature == "纪律管理",
                Event.user_id == current_user.id,
            )
        ).order_by(Event.created_at.desc())
        .offset(p["offset"]).limit(p["limit"])
    )
    return result.scalars().all()
