"""Admin routes: user management, stats."""

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import User
from schemas import UserUpdateRequest, AdminStats
from dependencies import require_admin, pagination

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users")
async def list_users(
    search: str = Query(default="", description="搜索手机号"),
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_admin),
    p: dict = Depends(pagination),
):
    query = select(User)
    if search:
        query = query.where(User.phone.contains(search))

    count_q = select(func.count()).select_from(User)
    if search:
        count_q = count_q.where(User.phone.contains(search))
    total = (await db.execute(count_q)).scalar()

    query = query.offset(p["offset"]).limit(p["limit"]).order_by(User.created_at.desc())
    result = await db.execute(query)
    users = result.scalars().all()

    return {
        "items": [
            {
                "id": str(u.id),
                "phone": u.phone,
                "role": u.role,
                "is_active": u.is_active,
                "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in users
        ],
        "total": total,
        "page": p["page"],
        "page_size": p["page_size"],
    }


@router.patch("/users/{user_id}")
async def update_user(
    user_id: str,
    data: UserUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")

    if data.role is not None:
        if data.role not in ("teacher", "admin"):
            raise HTTPException(status_code=400, detail="无效的角色")
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active

    await db.commit()
    return {"ok": True}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")

    await db.delete(user)
    await db.commit()
    return {"ok": True}


@router.get("/stats", response_model=AdminStats)
async def get_stats(
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    total = (await db.execute(select(func.count()).select_from(User))).scalar()

    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    active_today = (await db.execute(
        select(func.count()).select_from(User).where(User.last_login_at >= today_start)
    )).scalar()

    month_start = today_start.replace(day=1)
    new_this_month = (await db.execute(
        select(func.count()).select_from(User).where(User.created_at >= month_start)
    )).scalar()

    return AdminStats(total_users=total, active_today=active_today, new_this_month=new_this_month)
