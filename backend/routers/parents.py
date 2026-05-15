from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from database import get_db
from models import Parent, Student
from schemas import ParentCreate, ParentUpdate, ParentOut, ParentWithStudentOut
from dependencies import pagination

router = APIRouter(prefix="/api/parents", tags=["parents"])


@router.get("/", response_model=list[ParentOut])
async def list_parents(
    student_id: int = None,
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
):
    query = select(Parent)
    if student_id is not None:
        query = query.where(Parent.student_id == student_id)
    query = query.offset(p["offset"]).limit(p["limit"])
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/with-student", response_model=list[ParentWithStudentOut])
async def list_parents_with_student(
    student_name: str = Query(default=None),
    availability: str = Query(default=None),
    p: dict = Depends(pagination),
    db: AsyncSession = Depends(get_db),
):
    """List parents with student names, optional search/filter."""
    query = select(Parent).options(joinedload(Parent.student))
    if student_name:
        query = query.join(Parent.student).where(Student.name.ilike(f"%{student_name}%"))
    query = query.offset(p["offset"]).limit(p["limit"])
    result = await db.execute(query)
    parents = result.unique().scalars().all()
    out = []
    for p in parents:
        d = {
            "id": p.id,
            "student_id": p.student_id,
            "name": p.name or "",
            "relation_type": p.relation_type or "",
            "education_style": p.education_style or "",
            "communication_notes": p.communication_notes or "",
            "availability": p.availability or [],
            "created_at": p.created_at,
            "updated_at": p.updated_at,
            "student_name": p.student.name if p.student else "",
        }
        # Filter by availability if requested
        if availability and availability not in (p.availability or []):
            continue
        out.append(d)
    return out


@router.get("/{parent_id}", response_model=ParentOut)
async def get_parent(parent_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    parent = result.scalar_one_or_none()
    if not parent:
        raise HTTPException(status_code=404, detail="家长不存在")
    return parent


@router.post("/", response_model=ParentOut, status_code=201)
async def create_parent(data: ParentCreate, db: AsyncSession = Depends(get_db)):
    parent = Parent(**data.model_dump())
    db.add(parent)
    await db.commit()
    await db.refresh(parent)
    return parent


@router.put("/{parent_id}", response_model=ParentOut)
async def update_parent(parent_id: int, data: ParentUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    parent = result.scalar_one_or_none()
    if not parent:
        raise HTTPException(status_code=404, detail="家长不存在")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(parent, key, value)
    await db.commit()
    await db.refresh(parent)
    return parent


@router.delete("/{parent_id}", status_code=204)
async def delete_parent(parent_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    parent = result.scalar_one_or_none()
    if not parent:
        raise HTTPException(status_code=404, detail="家长不存在")
    await db.delete(parent)
    await db.commit()
