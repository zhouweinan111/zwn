from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db
from models import ClassInfo, User
from schemas import ClassInfoCreate, ClassInfoUpdate, ClassInfoOut
from dependencies import get_current_user

router = APIRouter(prefix="/api/class", tags=["class"])


@router.get("/", response_model=Optional[ClassInfoOut])
async def get_class_info(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ClassInfo).where(ClassInfo.user_id == current_user.id).limit(1)
    )
    info = result.scalar_one_or_none()
    if not info:
        return None
    return info


@router.post("/", response_model=ClassInfoOut, status_code=201)
async def create_class_info(
    data: ClassInfoCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = await db.execute(
        select(ClassInfo).where(ClassInfo.user_id == current_user.id).limit(1)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="班级信息已存在，请使用PUT更新")
    info = ClassInfo(**data.model_dump(), user_id=current_user.id)
    db.add(info)
    await db.commit()
    await db.refresh(info)
    return info


@router.put("/{class_id}", response_model=ClassInfoOut)
async def update_class_info(
    class_id: int,
    data: ClassInfoUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ClassInfo).where(and_(ClassInfo.id == class_id, ClassInfo.user_id == current_user.id))
    )
    info = result.scalar_one_or_none()
    if not info:
        raise HTTPException(status_code=404, detail="班级信息不存在")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(info, key, value)
    await db.commit()
    await db.refresh(info)
    return info
