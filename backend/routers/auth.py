"""Auth routes: send code, register, login (SMS + password), refresh token."""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import User
from schemas import (
    SendCodeRequest, SmsLoginRequest, PasswordLoginRequest,
    RegisterRequest, TokenResponse, RefreshRequest, AccessTokenResponse,
)
from services.sms_service import can_send_code, send_and_store_code, verify_code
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


@router.post("/send-code")
async def send_code(req: SendCodeRequest, db: AsyncSession = Depends(get_db)):
    allowed, reason = await can_send_code(db, req.phone)
    if not allowed:
        raise HTTPException(status_code=429, detail=reason)
    code = await send_and_store_code(db, req.phone)
    from config import SMS_PROVIDER
    if SMS_PROVIDER == "console":
        return {"ok": True, "code": code}
    return {"ok": True}


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if not await verify_code(db, req.phone, req.code):
        raise HTTPException(status_code=400, detail="验证码错误或已过期")

    result = await db.execute(select(User).where(User.phone == req.phone))
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="该手机号已注册，请直接登录")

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


@router.post("/login/sms", response_model=TokenResponse)
async def login_sms(req: SmsLoginRequest, db: AsyncSession = Depends(get_db)):
    if not await verify_code(db, req.phone, req.code):
        raise HTTPException(status_code=400, detail="验证码错误或已过期")
    return await _do_login(db, req.phone)


@router.post("/login/password", response_model=TokenResponse)
async def login_password(req: PasswordLoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.phone == req.phone))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=400, detail="该手机号未注册")
    if not user.hashed_password:
        raise HTTPException(status_code=400, detail="该账号未设置密码，请用验证码登录")
    if not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="密码错误")
    return await _do_login(db, req.phone)


async def _do_login(db: AsyncSession, phone: str) -> TokenResponse:
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=400, detail="该手机号未注册，请先注册")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="账号已被禁用，请联系管理员")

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

        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalars().first()
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="用户不存在或已禁用")

        access_token = create_access_token(user_id, role)
        return AccessTokenResponse(access_token=access_token)
    except JWTError:
        raise HTTPException(status_code=401, detail="刷新令牌无效或已过期")
