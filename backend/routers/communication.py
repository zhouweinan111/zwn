from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import CommunicationLog, Parent, Student, CommentHistory, ActivityPlan, KnowledgeEntry
from schemas import CommunicationRequest, ActiveCommunicationRequest, KnowledgeEntryCreate, KnowledgeEntryUpdate, KnowledgeEntryOut
from services.ai_service import generate_communication_reply, generate_active_communication
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id
from dependencies import pagination

router = APIRouter(prefix="/api/communication", tags=["communication"])


@router.post("/reply")
async def generate_reply(data: CommunicationRequest, db: AsyncSession = Depends(get_db)):
    parent_profile = None
    student_events = None

    if data.parent_id:
        parent_result = await db.execute(select(Parent).where(Parent.id == data.parent_id))
        parent = parent_result.scalar_one_or_none()
        if parent:
            parent_profile = {
                "name": parent.name,
                "relation_type": parent.relation_type,
                "education_style": parent.education_style,
                "communication_notes": parent.communication_notes,
            }

    if data.student_id:
        profile = await get_student_full_profile(db, data.student_id)
        student_events = profile.get("events", []) if profile else None

    strategies = await generate_communication_reply(
        incoming_message=data.incoming_message,
        parent_profile=parent_profile,
        student_events=student_events,
        context_notes=data.context_notes,
    )

    semester_id = await get_active_semester_id(db)
    log = CommunicationLog(
        parent_id=data.parent_id,
        student_id=data.student_id,
        incoming_message=data.incoming_message,
        reply_strategies=strategies,
        semester_id=semester_id,
    )
    db.add(log)
    await db.commit()

    return {"strategies": strategies}


@router.post("/active")
async def generate_active(data: ActiveCommunicationRequest, db: AsyncSession = Depends(get_db)):
    profile = await get_student_full_profile(db, data.student_id)
    if not profile:
        raise HTTPException(status_code=404, detail="学生不存在")

    student_events = profile.pop("events", []) if profile else []
    result = await generate_active_communication(
        student_profile=profile,
        message_type=data.message_type,
        topic=data.topic,
        custom_notes=data.custom_notes,
        student_events=student_events,
    )

    semester_id = await get_active_semester_id(db)
    log = CommunicationLog(
        student_id=data.student_id,
        parent_id=data.parent_id,
        incoming_message=f"[主动沟通-{data.message_type}] {data.topic}",
        reply_strategies=[{"strategy": data.message_type, "reply": result}],
        semester_id=semester_id,
    )
    db.add(log)
    await db.commit()

    return {"message": result}


# Default knowledge base entries for seeding
_DEFAULT_KNOWLEDGE = [
    ("parent_type", "协同型", "积极配合学校工作，愿意参与孩子教育", "及时分享孩子的进步和挑战，邀请参与班级活动，保持信息透明", 1),
    ("parent_type", "焦虑型", "对孩子的学习或社交过度关注，容易担心", "多报喜少报忧，先肯定再建议，用具体事例消除过虑，避免使用过度紧张的词汇", 2),
    ("parent_type", "放手型", "相信学校会负责，较少主动参与", "适当强调家校配合的重要性，分享孩子在学校的闪光点激发参与感", 3),
    ("parent_type", "严格型", "对孩子要求高，重视成绩和纪律", "先沟通孩子的努力和进步，再讨论需改进之处，避免让家长觉得老师认为孩子不够好", 4),
    ("parent_type", "质疑型", "对学校或老师的做法容易持怀疑态度", "保持专业语气，引用具体事实，避免防御性回应，展现开放合作的态度", 5),
    ("common_scenario", "家长质疑老师偏袒其他学生", "家长质疑老师偏袒其他学生", "不防御、不对抗，用具体事例说明对每个学生的关注，邀请家长共同解决问题", 6),
    ("common_scenario", "家长要求给孩子换座位", "家长要求给孩子换座位", "先了解原因，解释座位安排的教育考虑，在不影响整体下尽量满足合理需求", 7),
    ("common_scenario", "家长反映孩子被欺负", "家长反映孩子被欺负", "立即表达重视，承诺调查，限定时间内反馈初步结果，不轻率下结论", 8),
]


async def _seed_knowledge(db: AsyncSession):
    """Seed default knowledge entries if table is empty."""
    result = await db.execute(select(KnowledgeEntry).limit(1))
    if result.scalar_one_or_none() is None:
        for cat, key, f1, f2, order in _DEFAULT_KNOWLEDGE:
            db.add(KnowledgeEntry(category=cat, entry_key=key, field_1=f1, field_2=f2, sort_order=order))
        await db.commit()


@router.get("/knowledge-base")
async def get_knowledge_base(db: AsyncSession = Depends(get_db)):
    """Communication strategy knowledge base (editable)."""
    await _seed_knowledge(db)
    result = await db.execute(select(KnowledgeEntry).order_by(KnowledgeEntry.sort_order))
    entries = result.scalars().all()
    parent_types = {}
    scenarios = []
    all_entries = []
    for e in entries:
        entry_data = {"id": e.id, "category": e.category, "entry_key": e.entry_key, "field_1": e.field_1, "field_2": e.field_2, "sort_order": e.sort_order}
        all_entries.append(entry_data)
        if e.category == "parent_type":
            parent_types[e.entry_key] = {"id": e.id, "description": e.field_1, "tips": e.field_2}
        else:
            scenarios.append({"id": e.id, "scenario": e.field_1, "principle": e.field_2})
    return {"parent_types": parent_types, "common_scenarios": scenarios, "entries": all_entries}


@router.post("/knowledge-base", response_model=KnowledgeEntryOut, status_code=201)
async def create_knowledge_entry(data: KnowledgeEntryCreate, db: AsyncSession = Depends(get_db)):
    entry = KnowledgeEntry(**data.model_dump())
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


@router.put("/knowledge-base/{entry_id}", response_model=KnowledgeEntryOut)
async def update_knowledge_entry(entry_id: int, data: KnowledgeEntryUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(KnowledgeEntry).where(KnowledgeEntry.id == entry_id))
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="知识条目不存在")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(entry, key, value)
    await db.commit()
    await db.refresh(entry)
    return entry


@router.delete("/knowledge-base/{entry_id}", status_code=204)
async def delete_knowledge_entry(entry_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(KnowledgeEntry).where(KnowledgeEntry.id == entry_id))
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="知识条目不存在")
    await db.delete(entry)
    await db.commit()


# Star toggle + starred feed
@router.patch("/history/{log_id}/star")
async def toggle_comm_star(log_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(CommunicationLog).where(CommunicationLog.id == log_id))
    log = result.scalar_one_or_none()
    if not log:
        raise HTTPException(status_code=404, detail="记录不存在")
    log.starred = not log.starred
    await db.commit()
    return {"starred": log.starred}


@router.get("/starred")
async def get_starred_items(
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
):
    items = []
    # Starred comments
    comm_result = await db.execute(
        select(CommentHistory).where(CommentHistory.starred == True)
        .order_by(CommentHistory.generated_at.desc())
        .offset(p["offset"]).limit(p["limit"])
    )
    for c in comm_result.scalars().all():
        items.append({"type": "comment", "id": c.id, "student_id": c.student_id, "content": c.content[:120], "style": c.style, "date": c.generated_at.isoformat() if c.generated_at else ""})
    # Starred communications
    clog_result = await db.execute(
        select(CommunicationLog).where(CommunicationLog.starred == True)
        .order_by(CommunicationLog.created_at.desc())
        .offset(p["offset"]).limit(p["limit"])
    )
    for cl in clog_result.scalars().all():
        items.append({"type": "communication", "id": cl.id, "student_id": cl.student_id, "content": cl.incoming_message[:120], "date": cl.created_at.isoformat() if cl.created_at else ""})
    # Starred activities
    act_result = await db.execute(
        select(ActivityPlan).where(ActivityPlan.starred == True)
        .order_by(ActivityPlan.generated_at.desc())
        .offset(p["offset"]).limit(p["limit"])
    )
    for a in act_result.scalars().all():
        items.append({"type": "activity", "id": a.id, "content": a.topic, "plan_preview": a.plan[:120], "date": a.generated_at.isoformat() if a.generated_at else ""})
    items.sort(key=lambda x: x["date"], reverse=True)
    return items[:p["limit"]]


@router.get("/history")
async def get_communication_history(
    student_id: int = None,
    parent_id: int = None,
    semester_id: int = None,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db)
):
    query = select(CommunicationLog).order_by(CommunicationLog.created_at.desc())
    if student_id:
        query = query.where(CommunicationLog.student_id == student_id)
    if parent_id:
        query = query.where(CommunicationLog.parent_id == parent_id)
    if semester_id is not None:
        query = query.where(CommunicationLog.semester_id == semester_id)
    query = query.offset(p["offset"]).limit(p["limit"])
    result = await db.execute(query)
    return result.scalars().all()
