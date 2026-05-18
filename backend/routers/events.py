from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db
from models import Event, User
from schemas import EventCreate, EventOut
from routers.semesters import get_active_semester_id
from dependencies import pagination, get_current_user

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("/", response_model=list[EventOut])
async def list_events(
    student_id: int = None,
    event_type: str = None,
    event_nature: str = None,
    semester_id: int = None,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Event).where(Event.user_id == current_user.id).order_by(Event.created_at.desc())
    if student_id is not None:
        query = query.where(
            (Event.student_id == student_id) |
            Event.related_student_ids.contains([student_id])
        )
    if event_type:
        query = query.where(Event.event_type == event_type)
    if event_nature:
        query = query.where(Event.event_nature == event_nature)
    if semester_id is not None:
        query = query.where(Event.semester_id == semester_id)
    query = query.offset(p["offset"]).limit(p["limit"])
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{event_id}", response_model=EventOut)
async def get_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(and_(Event.id == event_id, Event.user_id == current_user.id))
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="事件不存在")
    return event


@router.post("/", response_model=EventOut, status_code=201)
async def create_event(
    data: EventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    semester_id = await get_active_semester_id(db, current_user.id)
    event = Event(**data.model_dump(), semester_id=semester_id, user_id=current_user.id)
    db.add(event)
    await db.commit()
    await db.refresh(event)
    return event


@router.put("/{event_id}", response_model=EventOut)
async def update_event(
    event_id: int,
    data: EventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(and_(Event.id == event_id, Event.user_id == current_user.id))
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="事件不存在")
    for key, value in data.model_dump().items():
        setattr(event, key, value)
    await db.commit()
    await db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(and_(Event.id == event_id, Event.user_id == current_user.id))
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="事件不存在")
    await db.delete(event)
    await db.commit()
