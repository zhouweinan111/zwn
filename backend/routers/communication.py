from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import CommunicationLog, Parent, Student
from schemas import CommunicationRequest, ActiveCommunicationRequest
from services.ai_service import generate_communication_reply, generate_active_communication
from services.archive_service import get_student_full_profile
from routers.semesters import get_active_semester_id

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


@router.get("/knowledge-base")
async def get_knowledge_base():
    """Built-in communication strategy knowledge base."""
    return {
        "parent_types": {
            "协同型": {
                "description": "积极配合学校工作，愿意参与孩子教育",
                "tips": "及时分享孩子的进步和挑战，邀请参与班级活动，保持信息透明"
            },
            "焦虑型": {
                "description": "对孩子的学习或社交过度关注，容易担心",
                "tips": "多报喜少报忧，先肯定再建议，用具体事例消除过虑，避免使用过度紧张的词汇"
            },
            "放手型": {
                "description": "相信学校会负责，较少主动参与",
                "tips": "适当强调家校配合的重要性，分享孩子在学校的闪光点激发参与感"
            },
            "严格型": {
                "description": "对孩子要求高，重视成绩和纪律",
                "tips": "先沟通孩子的努力和进步，再讨论需改进之处，避免让家长觉得老师认为孩子不够好"
            },
            "质疑型": {
                "description": "对学校或老师的做法容易持怀疑态度",
                "tips": "保持专业语气，引用具体事实，避免防御性回应，展现开放合作的态度"
            }
        },
        "common_scenarios": [
            {
                "scenario": "家长质疑老师偏袒其他学生",
                "principle": "不防御、不对抗，用具体事例说明对每个学生的关注，邀请家长共同解决问题"
            },
            {
                "scenario": "家长要求给孩子换座位",
                "principle": "先了解原因，解释座位安排的教育考虑，在不影响整体下尽量满足合理需求"
            },
            {
                "scenario": "家长反映孩子被欺负",
                "principle": "立即表达重视，承诺调查，限定时间内反馈初步结果，不轻率下结论"
            }
        ]
    }


@router.get("/history")
async def get_communication_history(
    student_id: int = None,
    parent_id: int = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(CommunicationLog).order_by(CommunicationLog.created_at.desc())
    if student_id:
        query = query.where(CommunicationLog.student_id == student_id)
    if parent_id:
        query = query.where(CommunicationLog.parent_id == parent_id)
    result = await db.execute(query.limit(50))
    return result.scalars().all()
