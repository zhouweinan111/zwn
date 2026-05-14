from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from models import Student, Parent, Event, CommunicationLog


async def get_student_full_profile(db: AsyncSession, student_id: int) -> dict:
    """Get complete student profile including parents and events."""
    result = await db.execute(
        select(Student).options(
            selectinload(Student.parents)
        ).where(Student.id == student_id)
    )
    student = result.scalar_one_or_none()
    if not student:
        return {}

    events_result = await db.execute(
        select(Event).where(
            (Event.student_id == student_id) |
            Event.related_student_ids.contains([student_id])
        ).order_by(Event.created_at.desc()).limit(50)
    )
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


async def get_student_timeline(db: AsyncSession, student_id: int) -> list[dict]:
    """Get aggregated timeline for a student."""
    events_result = await db.execute(
        select(Event).where(
            (Event.student_id == student_id) |
            Event.related_student_ids.contains([student_id])
        ).order_by(Event.created_at.desc())
    )
    events = events_result.scalars().all()

    from models import CommentHistory
    comments_result = await db.execute(
        select(CommentHistory).where(
            CommentHistory.student_id == student_id
        ).order_by(CommentHistory.generated_at.desc())
    )
    comments = comments_result.scalars().all()

    # Also fetch communication logs for this student
    comms_result = await db.execute(
        select(CommunicationLog).where(
            CommunicationLog.student_id == student_id
        ).order_by(CommunicationLog.created_at.desc())
    )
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


async def get_class_timeline(db: AsyncSession) -> list[dict]:
    """Get class-level event timeline."""
    result = await db.execute(
        select(Event).where(Event.event_type == "班级").order_by(Event.created_at.desc()).limit(100)
    )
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
