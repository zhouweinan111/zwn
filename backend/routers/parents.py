from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Parent
from schemas import ParentCreate, ParentUpdate, ParentOut

router = APIRouter(prefix="/api/parents", tags=["parents"])


@router.get("/", response_model=list[ParentOut])
async def list_parents(student_id: int = None, db: AsyncSession = Depends(get_db)):
    query = select(Parent)
    if student_id is not None:
        query = query.where(Parent.student_id == student_id)
    result = await db.execute(query)
    return result.scalars().all()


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
