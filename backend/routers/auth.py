"""Auth routes: register, login, refresh token."""

import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import User
from schemas import LoginRequest, RegisterRequest, TokenResponse, RefreshRequest, AccessTokenResponse
from utils.auth import create_token_pair, decode_token, create_access_token, hash_password, verify_password
from jose import JWTError

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_to_dict(user: User) -> dict:
    return {
        "id": str(user.id),
        "phone": user.phone[:3] + "****" + user.phone[7:],
        "role": user.role,
        "is_active": user.is_active,
        "has_password": user.hashed_password is not None,
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == req.phone))
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="该手机号已注册")

    result = await db.execute(select(User).limit(1))
    is_first = result.scalars().first() is None

    user = User(
        phone=req.phone,
        hashed_password=hash_password(req.password),
        role="admin" if is_first else "teacher",
        is_active=True,
        last_login_at=datetime.utcnow(),
        created_at=datetime.utcnow(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    tokens = create_token_pair(str(user.id), user.role)
    return TokenResponse(**tokens, user=_user_to_dict(user))


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == req.phone))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=400, detail="手机号未注册")
    if not user.hashed_password:
        raise HTTPException(status_code=400, detail="账号未设置密码")
    if not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="密码错误")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="账号已被禁用")

    user.last_login_at = datetime.utcnow()
    await db.commit()

    tokens = create_token_pair(str(user.id), user.role)
    return TokenResponse(**tokens, user=_user_to_dict(user))


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(req: RefreshRequest, db: AsyncSession = Depends(get_db)):
    try:
        payload = decode_token(req.refresh_token)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="无效的刷新令牌")
        user_id = payload.get("sub")
        role = payload.get("role")
        if not user_id:
            raise HTTPException(status_code=401, detail="无效的令牌")

        result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
        user = result.scalars().first()
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="用户不存在或已禁用")

        access_token = create_access_token(user_id, role)
        return AccessTokenResponse(access_token=access_token)
    except JWTError:
        raise HTTPException(status_code=401, detail="刷新令牌无效或已过期")
