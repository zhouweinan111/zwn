import io
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, and_
from database import get_db
from models import Semester, Student, User
from pydantic import BaseModel
from datetime import date
from typing import Optional
from services.ai_service import generate_semester_report
from dependencies import pagination, get_current_user


class SemesterCreate(BaseModel):
    name: str
    start_date: date
    end_date: date


class SemesterUpdate(BaseModel):
    name: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


router = APIRouter(prefix="/api/semesters", tags=["semesters"])


async def get_active_semester_id(db: AsyncSession, user_id=None) -> int | None:
    """Get the ID of the currently active semester, or None."""
    query = select(Semester).where(Semester.is_active == True)
    if user_id is not None:
        query = query.where(Semester.user_id == user_id)
    result = await db.execute(query)
    semester = result.scalar_one_or_none()
    return semester.id if semester else None


@router.get("/")
async def list_semesters(
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Semester)
        .where(Semester.user_id == current_user.id)
        .order_by(Semester.start_date.desc()).offset(p["offset"]).limit(p["limit"])
    )
    return result.scalars().all()


@router.get("/current")
async def get_current_semester(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Semester).where(and_(Semester.is_active == True, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="未设置当前学期")
    return semester


@router.post("/", status_code=201)
async def create_semester(
    data: SemesterCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    semester = Semester(
        name=data.name,
        start_date=data.start_date,
        end_date=data.end_date,
        is_active=False,
        user_id=current_user.id,
    )
    db.add(semester)
    await db.commit()
    await db.refresh(semester)
    return semester


@router.put("/{semester_id}")
async def update_semester(
    semester_id: int,
    data: SemesterUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Semester).where(and_(Semester.id == semester_id, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(semester, key, value)
    await db.commit()
    await db.refresh(semester)
    return semester


@router.post("/{semester_id}/activate")
async def activate_semester(
    semester_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Deactivate all semesters for this user
    await db.execute(
        update(Semester).where(Semester.user_id == current_user.id).values(is_active=False)
    )
    # Activate the selected one
    result = await db.execute(
        select(Semester).where(and_(Semester.id == semester_id, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    semester.is_active = True
    await db.commit()
    await db.refresh(semester)
    return semester


@router.delete("/{semester_id}", status_code=204)
async def delete_semester(
    semester_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Semester).where(and_(Semester.id == semester_id, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")
    await db.delete(semester)
    await db.commit()


@router.get("/{semester_id}/report")
async def get_semester_report(
    semester_id: int,
    ai: bool = Query(default=False, description="Generate AI analysis"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate a semester-end report with full timeline, statistics, and optional AI analysis."""
    result = await db.execute(
        select(Semester).where(and_(Semester.id == semester_id, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")

    from models import Event, CommentHistory, CommunicationLog, Student, ActivityPlan, ClassInfo

    events_result = await db.execute(
        select(Event)
        .where(and_(Event.semester_id == semester_id, Event.user_id == current_user.id))
        .order_by(Event.created_at.asc())
    )
    events = events_result.scalars().all()

    comments_result = await db.execute(
        select(CommentHistory)
        .where(and_(CommentHistory.semester_id == semester_id, CommentHistory.user_id == current_user.id))
        .order_by(CommentHistory.generated_at.asc())
    )
    comments = comments_result.scalars().all()

    comms_result = await db.execute(
        select(CommunicationLog)
        .where(and_(CommunicationLog.semester_id == semester_id, CommunicationLog.user_id == current_user.id))
        .order_by(CommunicationLog.created_at.asc())
    )
    comms = comms_result.scalars().all()

    activities_result = await db.execute(
        select(ActivityPlan)
        .where(and_(ActivityPlan.semester_id == semester_id, ActivityPlan.user_id == current_user.id))
        .order_by(ActivityPlan.generated_at.asc())
    )
    activities = activities_result.scalars().all()

    students_result = await db.execute(
        select(Student).where(Student.user_id == current_user.id)
    )
    students = students_result.scalars().all()

    # Class info
    ci_result = await db.execute(
        select(ClassInfo).where(ClassInfo.user_id == current_user.id).limit(1)
    )
    ci = ci_result.scalar_one_or_none()
    class_info = None
    if ci:
        class_info = {
            "grade": ci.grade, "student_count": ci.student_count,
            "class_name": ci.class_name, "class_style_keywords": ci.class_style_keywords or [],
            "development_goals": ci.development_goals, "resources": ci.resources,
        }

    # Student summaries
    student_summaries = [
        {
            "name": s.name, "gender": s.gender, "role": s.role,
            "character_tags": s.character_tags or [],
            "interests": s.interests or [],
            "social_tags": s.social_tags or [],
            "behavior_notes": s.behavior_notes or "",
        }
        for s in students
    ]

    # Statistics
    event_nature_counts = {}
    for e in events:
        nature = e.event_nature
        event_nature_counts[nature] = event_nature_counts.get(nature, 0) + 1

    student_event_counts = {}
    for e in events:
        if e.student_id:
            student_event_counts[e.student_id] = student_event_counts.get(e.student_id, 0) + 1

    # Timeline
    timeline = []
    for e in events:
        timeline.append({
            "type": "event", "date": e.created_at.isoformat() if e.created_at else "",
            "nature": e.event_nature, "description": e.description,
        })
    for c in comments:
        timeline.append({
            "type": "comment", "date": c.generated_at.isoformat() if c.generated_at else "",
            "student_id": c.student_id, "style": c.style,
        })
    for cm in comms:
        timeline.append({
            "type": "communication", "date": cm.created_at.isoformat() if cm.created_at else "",
            "student_id": cm.student_id,
        })
    for a in activities:
        timeline.append({
            "type": "activity", "date": a.generated_at.isoformat() if a.generated_at else "",
            "activity_type": a.activity_type, "topic": a.topic,
        })
    timeline.sort(key=lambda x: x["date"])

    statistics = {
        "total_events": len(events),
        "event_nature_counts": event_nature_counts,
        "total_comments": len(comments),
        "total_communications": len(comms),
        "total_activities": len(activities),
        "student_count": len(students),
    }

    response = {
        "semester": {
            "id": semester.id, "name": semester.name,
            "start_date": semester.start_date.isoformat() if semester.start_date else "",
            "end_date": semester.end_date.isoformat() if semester.end_date else "",
        },
        "statistics": statistics,
        "timeline": timeline,
        "ai_analysis": None,
    }

    # Generate AI analysis if requested
    if ai:
        response["ai_analysis"] = await generate_semester_report(
            semester_name=semester.name,
            statistics=statistics,
            class_info=class_info,
            student_summaries=student_summaries,
            event_nature_counts=event_nature_counts,
            timeline_highlights=timeline,
        )

    return response


@router.get("/{semester_id}/export-word")
async def export_semester_report_word(
    semester_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export semester report as Word document."""
    # Get report data
    result = await db.execute(
        select(Semester).where(and_(Semester.id == semester_id, Semester.user_id == current_user.id))
    )
    semester = result.scalar_one_or_none()
    if not semester:
        raise HTTPException(status_code=404, detail="学期不存在")

    from models import Event, CommentHistory, CommunicationLog, ActivityPlan, Student, ClassInfo

    events_result = await db.execute(
        select(Event)
        .where(and_(Event.semester_id == semester_id, Event.user_id == current_user.id))
        .order_by(Event.created_at.asc())
    )
    events = events_result.scalars().all()
    students_result = await db.execute(
        select(Student).where(Student.user_id == current_user.id)
    )
    students = students_result.scalars().all()
    ci_result = await db.execute(
        select(ClassInfo).where(ClassInfo.user_id == current_user.id).limit(1)
    )
    ci = ci_result.scalar_one_or_none()

    event_nature_counts = {}
    for e in events:
        nature = e.event_nature
        event_nature_counts[nature] = event_nature_counts.get(nature, 0) + 1

    # Build timeline
    timeline = []
    for e in events:
        timeline.append(f"[{e.event_nature}] {e.description} ({e.created_at.strftime('%m/%d') if e.created_at else ''})")

    # Try python-docx, fall back to plain text
    try:
        from docx import Document
        from docx.shared import Pt, Inches
        from docx.enum.text import WD_ALIGN_PARAGRAPH

        doc = Document()
        style = doc.styles['Normal']
        style.font.name = 'SimSun'
        style.font.size = Pt(11)

        title = doc.add_heading(f'{semester.name} — 学期发展报告', 0)
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER

        doc.add_paragraph(f'班级：{ci.class_name if ci else ""}  |  年级：{ci.grade if ci else ""}年级  |  学生人数：{len(students)}')
        doc.add_paragraph(f'学期时间：{semester.start_date} ~ {semester.end_date}')

        doc.add_heading('一、数据统计', 1)
        doc.add_paragraph(f'事件记录总数：{len(events)}')
        doc.add_paragraph(f'事件类型分布：{event_nature_counts}')
        doc.add_paragraph(f'学生人数：{len(students)}')

        doc.add_heading('二、学期时间线', 1)
        for item in timeline:
            doc.add_paragraph(item, style='List Bullet')

        doc.add_heading('三、说明', 1)
        doc.add_paragraph('本报告由班主任AI助手自动生成。数据来源于学期内的事件记录、评语生成、家校沟通和活动设计方案。')

        output = io.BytesIO()
        doc.save(output)
        output.seek(0)
        return StreamingResponse(output,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f"attachment; filename={semester.name}_学期报告.docx"})
    except ImportError:
        # Fallback: plain text
        lines = [f"{semester.name} — 学期发展报告", "", f"班级：{ci.class_name if ci else ''} 年级{ci.grade if ci else ''}", "",
                 "=== 数据统计 ===", f"事件总数：{len(events)}", f"事件分布：{event_nature_counts}", "", "=== 时间线 ==="]
        lines.extend(timeline)
        text = "\n".join(lines)
        return StreamingResponse(io.BytesIO(text.encode('utf-8')),
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f"attachment; filename={semester.name}_学期报告.txt"})
