from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from models import Student, Parent, Event, CommunicationLog
from uuid import UUID


async def get_student_full_profile(db: AsyncSession, student_id: int, user_id: UUID = None) -> dict:
    """Get complete student profile including parents and events."""
    query = select(Student).options(
        selectinload(Student.parents)
    ).where(Student.id == student_id)
    if user_id is not None:
        query = query.where(Student.user_id == user_id)
    result = await db.execute(query)
    student = result.scalar_one_or_none()
    if not student:
        return {}

    events_query = select(Event).where(
        (Event.student_id == student_id) |
        Event.related_student_ids.contains([student_id])
    )
    if user_id is not None:
        events_query = events_query.where(Event.user_id == user_id)
    events_query = events_query.order_by(Event.created_at.desc()).limit(50)
    events_result = await db.execute(events_query)
    events = events_result.scalars().all()

    return {
        "id": student.id,
        "name": student.name,
        "gender": student.gender,
        "role": student.role,
        "character_tags": student.character_tags or [],
        "interests": student.interests or [],
        "learning_profile": student.learning_profile or {},
        "social_tags": student.social_tags or [],
        "behavior_notes": student.behavior_notes or "",
        "special_needs": student.special_needs or "",
        "parents": [
            {
                "id": p.id,
                "name": p.name or "",
                "relation_type": p.relation_type,
                "education_style": p.education_style,
                "communication_notes": p.communication_notes,
                "availability": p.availability or [],
            }
            for p in student.parents
        ],
        "events": [
            {
                "id": e.id,
                "event_type": e.event_type,
                "event_nature": e.event_nature,
                "description": e.description,
                "severity": e.severity,
                "created_at": e.created_at.isoformat() if e.created_at else "",
            }
            for e in events
        ]
    }


async def get_student_timeline(db: AsyncSession, student_id: int, user_id: UUID = None) -> list[dict]:
    """Get aggregated timeline for a student."""
    events_query = select(Event).where(
        (Event.student_id == student_id) |
        Event.related_student_ids.contains([student_id])
    )
    if user_id is not None:
        events_query = events_query.where(Event.user_id == user_id)
    events_query = events_query.order_by(Event.created_at.desc())
    events_result = await db.execute(events_query)
    events = events_result.scalars().all()

    from models import CommentHistory
    comments_query = select(CommentHistory).where(
        CommentHistory.student_id == student_id
    )
    if user_id is not None:
        comments_query = comments_query.where(CommentHistory.user_id == user_id)
    comments_query = comments_query.order_by(CommentHistory.generated_at.desc())
    comments_result = await db.execute(comments_query)
    comments = comments_result.scalars().all()

    # Also fetch communication logs for this student
    comms_query = select(CommunicationLog).where(
        CommunicationLog.student_id == student_id
    )
    if user_id is not None:
        comms_query = comms_query.where(CommunicationLog.user_id == user_id)
    comms_query = comms_query.order_by(CommunicationLog.created_at.desc())
    comms_result = await db.execute(comms_query)
    comms = comms_result.scalars().all()

    timeline = []
    for e in events:
        timeline.append({
            "id": e.id,
            "type": "event",
            "event_nature": e.event_nature,
            "description": e.description,
            "date": e.created_at.isoformat() if e.created_at else "",
        })
    for c in comments:
        timeline.append({
            "type": "comment",
            "style": c.style,
            "content": c.content[:100] + "..." if len(c.content) > 100 else c.content,
            "date": c.generated_at.isoformat() if c.generated_at else "",
        })
    for cl in comms:
        timeline.append({
            "id": cl.id,
            "type": "communication",
            "incoming_message": cl.incoming_message[:100] + "..." if len(cl.incoming_message) > 100 else cl.incoming_message,
            "date": cl.created_at.isoformat() if cl.created_at else "",
        })

    timeline.sort(key=lambda x: x["date"], reverse=True)
    return timeline


async def get_class_timeline(db: AsyncSession, user_id: UUID = None) -> list[dict]:
    """Get class-level event timeline."""
    query = select(Event).where(Event.event_type == "班级")
    if user_id is not None:
        query = query.where(Event.user_id == user_id)
    query = query.order_by(Event.created_at.desc()).limit(100)
    result = await db.execute(query)
    events = result.scalars().all()

    return [
        {
            "id": e.id,
            "event_nature": e.event_nature,
            "description": e.description,
            "date": e.created_at.isoformat() if e.created_at else "",
        }
        for e in events
    ]
