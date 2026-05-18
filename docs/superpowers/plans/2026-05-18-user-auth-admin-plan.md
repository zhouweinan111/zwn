# User Auth & Admin System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace static bearer token with phone+SMS-code login, JWT auth, teacher/admin roles, data isolation per user, and admin management UI.

**Architecture:** JWT access/refresh tokens issued by `/api/auth`. All business routes inject `current_user` via FastAPI dependency and filter by `user_id`. SMS verification abstracted behind `SmsProvider` interface with dev-mode console fallback. Admin routes under `/api/admin` gated by `require_admin` dependency. Frontend: standalone login/register pages, refactored AuthGate using JWT with refresh-on-401, sidebar user info + logout, admin pages under `/admin/*`.

**Tech Stack:** python-jose[cryptography] (JWT), React 19 + React Router 7 + TailwindCSS 4, SQLAlchemy async, Alembic

---

### Task 1: Backend dependencies and config

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/config.py`

- [ ] **Step 1: Add python-jose to requirements**

```txt
python-jose[cryptography]==3.3.0
```

Append to `backend/requirements.txt` after existing deps.

- [ ] **Step 2: Install the new dependency**

Run: `cd backend && pip install python-jose[cryptography]`
Expected: `Successfully installed python-jose-3.3.0 cryptography-...`

- [ ] **Step 3: Add JWT and SMS config to config.py**

Add after line 11 in `backend/config.py`:

```python
JWT_SECRET = os.getenv("JWT_SECRET", "class-ai-jwt-secret-dev")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

# SMS provider: "console" (dev) or "aliyun" / "tencent"
SMS_PROVIDER = os.getenv("SMS_PROVIDER", "console")
```

- [ ] **Step 4: Commit**

```bash
git add backend/requirements.txt backend/config.py
git commit -m "chore: add JWT and SMS config, python-jose dependency"
```

---

### Task 2: Add User and SmsCode models

**Files:**
- Modify: `backend/models.py`

- [ ] **Step 1: Add import for UUID at top of models.py**

Add after existing imports (line 3):
```python
import uuid
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Boolean, Date, Index
```

Replace the existing import line to include `ForeignKey` (already imported). Only add the `uuid` import:

```python
import uuid
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Boolean, Date, Index
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from database import Base
```

- [ ] **Step 2: Add User and SmsCode models at end of models.py**

Append after the `KnowledgeEntry` class:

```python
class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone = Column(String(11), unique=True, nullable=False, index=True)
    role = Column(String(16), nullable=False, default="teacher")  # "teacher" | "admin"
    is_active = Column(Boolean, nullable=False, default=True)
    last_login_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class SmsCode(Base):
    __tablename__ = "sms_codes"
    __table_args__ = (
        Index("ix_sms_codes_phone", "phone"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    phone = Column(String(11), nullable=False)
    code = Column(String(6), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
```

- [ ] **Step 3: Add user_id foreign key to all existing models**

Add `user_id` column to each model. For each model class, add after the `id` column:

```python
# In Semester (after line 10):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In Student (after line 21):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In Parent (after line 43):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In ClassInfo (after line 59):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In Event (after line 78):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In CommentHistory (after line 97):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In CommunicationLog (after line 115):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In ActivityPlan (after line 132):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)

# In KnowledgeEntry (after line 147):
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
```

Each `user_id` is `nullable=True` initially so the migration can add the column before backfilling data.

- [ ] **Step 4: Commit**

```bash
git add backend/models.py
git commit -m "feat: add User, SmsCode models and user_id FK to all tables"
```

---

### Task 3: Database migration

**Files:**
- Create: `backend/alembic/versions/<auto>_add_users_and_user_id.py`

- [ ] **Step 1: Generate the auto migration**

Run: `cd backend && alembic revision --autogenerate -m "add_users_and_user_id"`
Expected: `Generating ... done`

- [ ] **Step 2: Read and verify the generated migration file**

```bash
ls backend/alembic/versions/*add_users_and_user_id.py
```
Read the file. Verify it includes:
- `create_table("users", ...)` with id, phone, role, is_active, last_login_at, created_at
- `create_table("sms_codes", ...)` with id, phone, code, expires_at, used, created_at
- `add_column("semesters", Column("user_id", ...))` for all 9 tables
- `create_foreign_key(...)` for each user_id column
- `create_unique_constraint("users", ["phone"])`
- `create_index("ix_sms_codes_phone", "sms_codes", ["phone"])`

- [ ] **Step 3: Add manual data backfill to the migration**

In the `upgrade()` function, after all `add_column` and `create_foreign_key` calls, add this comment-based instruction. Since alembic autogenerate doesn't handle data migration, add manually after the last auto-generated line:

```python
# Manual data migration: first registered user owns all existing data
# This will be handled in Task 4 after the first user is created.
# For now, user_id columns remain nullable.
```

- [ ] **Step 4: Enable SQLite foreign key CASCADE**

In `backend/database.py`, add an event listener to enable foreign keys for SQLite:

```python
from sqlalchemy import event

@event.listens_for(engine.sync_engine, "connect")
def _set_sqlite_pragma(dbapi_connection, connection_record):
    """Enable FK constraints for SQLite (needed for ON DELETE CASCADE)."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    cursor.close()
```

Add this after the `engine = create_async_engine(...)` block (before `async_sessionmaker`).

- [ ] **Step 5: Run the migration**

Run: `cd backend && alembic upgrade head`
Expected: `Running upgrade ... -> add_users_and_user_id`

- [ ] **Step 5: Commit**

```bash
git add backend/alembic/versions/
git commit -m "feat: add users and sms_codes tables migration"
```

---

### Task 4: SMS service abstraction

**Files:**
- Create: `backend/services/__init__.py` (if not exists)
- Create: `backend/services/sms_service.py`

- [ ] **Step 1: Create sms_service.py**

Write `backend/services/sms_service.py`:

```python
"""SMS verification code service. Provider-agnostic interface."""

import random
import logging
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from config import SMS_PROVIDER

logger = logging.getLogger(__name__)


class SmsProvider(ABC):
    @abstractmethod
    async def send(self, phone: str, code: str) -> bool:
        ...


class ConsoleSmsProvider(SmsProvider):
    """Dev mode: prints code to console instead of sending real SMS."""
    async def send(self, phone: str, code: str) -> bool:
        logger.info(f"[SMS] To: {phone} | Code: {code}")
        print(f"\n{'='*50}")
        print(f"  📱 短信验证码 (开发模式)")
        print(f"  手机号: {phone}")
        print(f"  验证码: {code}")
        print(f"{'='*50}\n")
        return True


_providers = {
    "console": ConsoleSmsProvider,
}


def get_sms_provider() -> SmsProvider:
    provider_cls = _providers.get(SMS_PROVIDER, ConsoleSmsProvider)
    return provider_cls()


def generate_code() -> str:
    return f"{random.randint(0, 999999):06d}"


async def can_send_code(db: AsyncSession, phone: str) -> tuple[bool, str]:
    """Check rate limits: 60s between sends, max 10 per day."""
    now = datetime.utcnow()

    # Check 60s cooldown
    sixty_sec_ago = now - timedelta(seconds=60)
    result = await db.execute(
        select(SmsCode).where(
            and_(SmsCode.phone == phone, SmsCode.created_at > sixty_sec_ago)
        )
    )
    if result.scalars().first():
        return False, "发送太频繁，请60秒后再试"

    # Check daily limit
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    result = await db.execute(
        select(SmsCode).where(
            and_(SmsCode.phone == phone, SmsCode.created_at >= today_start)
        )
    )
    count = len(result.scalars().all())
    if count >= 10:
        return False, "今日发送次数已达上限，请明天再试"

    return True, ""


async def send_and_store_code(db: AsyncSession, phone: str) -> str:
    """Generate code, store in DB, send via provider. Returns the code."""
    code = generate_code()
    expires_at = datetime.utcnow() + timedelta(minutes=5)

    sms_code = SmsCode(
        phone=phone,
        code=code,
        expires_at=expires_at,
        used=False,
        created_at=datetime.utcnow(),
    )
    db.add(sms_code)
    await db.commit()

    provider = get_sms_provider()
    await provider.send(phone, code)

    return code


async def verify_code(db: AsyncSession, phone: str, code: str) -> bool:
    """Verify a code is valid, mark as used if correct."""
    now = datetime.utcnow()
    result = await db.execute(
        select(SmsCode).where(
            and_(
                SmsCode.phone == phone,
                SmsCode.code == code,
                SmsCode.used == False,
                SmsCode.expires_at > now,
            )
        ).order_by(SmsCode.created_at.desc()).limit(1)
    )
    match = result.scalars().first()
    if not match:
        return False

    match.used = True
    await db.commit()
    return True


# Import at bottom to avoid circular import
from models import SmsCode
```

Note: the `from models import SmsCode` at the bottom breaks the circular import. Instead, import at top of functions that need it:

Actually, revise: import SmsCode inline inside functions to avoid circular import. Or better, pass the model class. Let's just use the import inside the functions that need it.

Final version — import `SmsCode` inside `can_send_code` and `send_and_store_code` and `verify_code`:

```python
"""SMS verification code service. Provider-agnostic interface."""

import random
import logging
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from config import SMS_PROVIDER

logger = logging.getLogger(__name__)


class SmsProvider(ABC):
    @abstractmethod
    async def send(self, phone: str, code: str) -> bool:
        ...


class ConsoleSmsProvider(SmsProvider):
    async def send(self, phone: str, code: str) -> bool:
        logger.info(f"[SMS] To: {phone} | Code: {code}")
        print(f"\n{'='*50}")
        print(f"  📱 短信验证码 (开发模式)")
        print(f"  手机号: {phone}")
        print(f"  验证码: {code}")
        print(f"{'='*50}\n")
        return True


_providers = {
    "console": ConsoleSmsProvider,
}


def get_sms_provider() -> SmsProvider:
    provider_cls = _providers.get(SMS_PROVIDER, ConsoleSmsProvider)
    return provider_cls()


def generate_code() -> str:
    return f"{random.randint(0, 999999):06d}"


async def can_send_code(db: AsyncSession, phone: str) -> tuple:
    """Check rate limits. Returns (allowed: bool, reason: str)."""
    from models import SmsCode
    now = datetime.utcnow()
    sixty_sec_ago = now - timedelta(seconds=60)
    result = await db.execute(
        select(SmsCode).where(
            and_(SmsCode.phone == phone, SmsCode.created_at > sixty_sec_ago)
        )
    )
    if result.scalars().first():
        return False, "发送太频繁，请60秒后再试"

    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    result = await db.execute(
        select(SmsCode).where(
            and_(SmsCode.phone == phone, SmsCode.created_at >= today_start)
        )
    )
    count = len(result.scalars().all())
    if count >= 10:
        return False, "今日发送次数已达上限，请明天再试"

    return True, ""


async def send_and_store_code(db: AsyncSession, phone: str) -> str:
    """Generate code, persist, send via provider. Returns the code string."""
    from models import SmsCode
    code = generate_code()
    expires_at = datetime.utcnow() + timedelta(minutes=5)
    sms_code = SmsCode(
        phone=phone, code=code, expires_at=expires_at,
        used=False, created_at=datetime.utcnow(),
    )
    db.add(sms_code)
    await db.commit()
    provider = get_sms_provider()
    await provider.send(phone, code)
    return code


async def verify_code(db: AsyncSession, phone: str, code: str) -> bool:
    """Check code is valid for this phone. Marks as used on success."""
    from models import SmsCode
    now = datetime.utcnow()
    result = await db.execute(
        select(SmsCode).where(
            and_(
                SmsCode.phone == phone,
                SmsCode.code == code,
                SmsCode.used == False,
                SmsCode.expires_at > now,
            )
        ).order_by(SmsCode.created_at.desc()).limit(1)
    )
    match = result.scalars().first()
    if not match:
        return False
    match.used = True
    await db.commit()
    return True
```

- [ ] **Step 2: Commit**

```bash
git add backend/services/sms_service.py
git commit -m "feat: add SMS verification service with console dev provider"
```

---

### Task 5: JWT utility

**Files:**
- Create: `backend/utils/__init__.py` (empty)
- Create: `backend/utils/auth.py`

- [ ] **Step 1: Create auth utils**

Write `backend/utils/auth.py`:

```python
"""JWT token creation and decoding utilities."""

from datetime import datetime, timedelta
from jose import JWTError, jwt
from config import JWT_SECRET, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS


def create_access_token(user_id: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "role": role,
        "exp": expire,
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": str(user_id),
        "role": role,
        "exp": expire,
        "type": "refresh",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    """Decode and verify a JWT. Raises JWTError on failure."""
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])


def create_token_pair(user_id: str, role: str) -> dict:
    return {
        "access_token": create_access_token(user_id, role),
        "refresh_token": create_refresh_token(user_id, role),
    }
```

- [ ] **Step 2: Commit**

```bash
git add backend/utils/
git commit -m "feat: add JWT token creation and decoding utilities"
```

---

### Task 6: Auth Pydantic schemas and dependencies

**Files:**
- Modify: `backend/schemas.py`
- Modify: `backend/dependencies.py`

- [ ] **Step 1: Add auth schemas to schemas.py**

Append to `backend/schemas.py`:

```python
# ── Auth schemas ──

from pydantic import BaseModel, Field

class SendCodeRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11, pattern=r"^1[3-9]\d{9}$")

class LoginRegisterRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11)
    code: str = Field(..., min_length=6, max_length=6)

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    user: dict

class RefreshRequest(BaseModel):
    refresh_token: str

class AccessTokenResponse(BaseModel):
    access_token: str

# ── Admin schemas ──

class UserOut(BaseModel):
    id: str
    phone: str
    role: str
    is_active: bool
    last_login_at: str | None
    created_at: str

    class Config:
        from_attributes = True

class UserUpdateRequest(BaseModel):
    role: str | None = None
    is_active: bool | None = None

class AdminStats(BaseModel):
    total_users: int
    active_today: int
    new_this_month: int
```

- [ ] **Step 2: Add auth dependencies to dependencies.py**

Replace the content of `backend/dependencies.py`:

```python
from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from jose import JWTError

from database import get_db
from config import AUTH_TOKEN
from utils.auth import decode_token
from models import User

security = HTTPBearer(auto_error=False)


async def pagination(
    page: int = Query(1, ge=1, description="页码，从1开始"),
    page_size: int = Query(50, ge=1, le=200, description="每页条数，最大200"),
) -> dict:
    """通用分页依赖。返回 limit/offset/page/page_size 字典。"""
    offset = (page - 1) * page_size
    return {"limit": page_size, "offset": offset, "page": page, "page_size": page_size}


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> User:
    # Legacy token compatibility: if no JWT, check old static token
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="请先登录",
        )

    token = credentials.credentials

    # Try JWT first
    try:
        payload = decode_token(token)
        if payload.get("type") not in ("access", "refresh"):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="无效的令牌")
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="无效的令牌")
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalars().first()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户不存在")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="账号已被禁用")
        return user
    except JWTError:
        # Fallback: old static token for backward compatibility during migration
        if AUTH_TOKEN and token == AUTH_TOKEN:
            # Return the first admin user as a fallback
            result = await db.execute(
                select(User).where(User.role == "admin").limit(1)
            )
            user = result.scalars().first()
            if user:
                return user
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="认证失败，请重新登录")


async def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="需要管理员权限")
    return current_user
```

- [ ] **Step 3: Commit**

```bash
git add backend/schemas.py backend/dependencies.py
git commit -m "feat: add auth schemas, JWT user dependency, admin guard"
```

---

### Task 7: Auth router (send-code, register, login, refresh)

**Files:**
- Create: `backend/routers/auth.py`

- [ ] **Step 1: Create auth router**

Write `backend/routers/auth.py`:

```python
"""Auth routes: send verification code, register, login, refresh token."""

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import User
from schemas import SendCodeRequest, LoginRegisterRequest, TokenResponse, RefreshRequest, AccessTokenResponse
from services.sms_service import can_send_code, send_and_store_code, verify_code
from utils.auth import create_token_pair, decode_token, create_access_token
from jose import JWTError

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_to_dict(user: User) -> dict:
    return {
        "id": str(user.id),
        "phone": user.phone[:3] + "****" + user.phone[7:],
        "role": user.role,
        "is_active": user.is_active,
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/send-code")
async def send_code(req: SendCodeRequest, db: AsyncSession = Depends(get_db)):
    allowed, reason = await can_send_code(db, req.phone)
    if not allowed:
        raise HTTPException(status_code=429, detail=reason)
    await send_and_store_code(db, req.phone)
    return {"ok": True}


@router.post("/register", response_model=TokenResponse)
async def register(req: LoginRegisterRequest, db: AsyncSession = Depends(get_db)):
    # Verify code
    if not await verify_code(db, req.phone, req.code):
        raise HTTPException(status_code=400, detail="验证码错误或已过期")

    # Check if user already exists
    result = await db.execute(select(User).where(User.phone == req.phone))
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=400, detail="该手机号已注册，请直接登录")

    # Create user (first user is admin)
    result = await db.execute(select(User).limit(1))
    is_first = result.scalars().first() is None

    user = User(
        phone=req.phone,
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
async def login(req: LoginRegisterRequest, db: AsyncSession = Depends(get_db)):
    # Verify code
    if not await verify_code(db, req.phone, req.code):
        raise HTTPException(status_code=400, detail="验证码错误或已过期")

    # Find user
    result = await db.execute(select(User).where(User.phone == req.phone))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=400, detail="该手机号未注册，请先注册")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="账号已被禁用，请联系管理员")

    # Update last login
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
```

- [ ] **Step 2: Commit**

```bash
git add backend/routers/auth.py
git commit -m "feat: add auth router — send-code, register, login, refresh"
```

---

### Task 8: Wire up new auth in main.py, remove old middleware

**Files:**
- Modify: `backend/main.py`

- [ ] **Step 1: Replace auth middleware with router registration**

Edit `backend/main.py`:

Remove the `auth_middleware` function (lines 32-48).

Remove `from config import AUTH_TOKEN` import and replace with:
```python
from config import CORS_ORIGINS
```

Remove `# Simple token auth middleware` and the entire `@app.middleware("http")` block for `auth_middleware`.

Change the import line:
```python
from routers import students, parents, class_info, events, comments, communication, archive, import_export, activities, mediation, treehole, observations, semesters
```
to:
```python
from routers import students, parents, class_info, events, comments, communication, archive, import_export, activities, mediation, treehole, observations, semesters, auth, admin
```

Add router registrations (before or after existing ones):
```python
app.include_router(auth.router)
app.include_router(admin.router)
```

- [ ] **Step 2: Verify the updated main.py**

The final `main.py` should have:
- No `auth_middleware` function
- No `AUTH_TOKEN` import
- `auth` and `admin` in the routers import
- `app.include_router(auth.router)` and `app.include_router(admin.router)` calls
- `GET /` health check still public (no auth dependency)

- [ ] **Step 3: Commit**

```bash
git add backend/main.py
git commit -m "feat: replace static token middleware with JWT auth router"
```

---

### Task 9: Admin router

**Files:**
- Create: `backend/routers/admin.py`

Note: `backend/routers/__init__.py` is empty, no changes needed.

- [ ] **Step 1: Create admin router**

Write `backend/routers/admin.py`:

```python
"""Admin routes: user management, stats."""

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import User, Student, Event, CommentHistory, CommunicationLog, ActivityPlan
from schemas import UserOut, UserUpdateRequest, AdminStats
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

    # Count total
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
    # Total users
    total = (await db.execute(select(func.count()).select_from(User))).scalar()

    # Active today
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    active_today = (await db.execute(
        select(func.count()).select_from(User).where(User.last_login_at >= today_start)
    )).scalar()

    # New this month
    month_start = today_start.replace(day=1)
    new_this_month = (await db.execute(
        select(func.count()).select_from(User).where(User.created_at >= month_start)
    )).scalar()

    return AdminStats(total_users=total, active_today=active_today, new_this_month=new_this_month)
```

- [ ] **Step 2: Commit**

```bash
git add backend/routers/admin.py
git commit -m "feat: add admin router — user list, update, delete, stats"
```

---

### Task 10: Update existing routers with user_id filtering

**Files:**
- Modify: `backend/routers/students.py` — add user_id filter on GET/POST/DELETE
- Modify: `backend/routers/parents.py` — same
- Modify: `backend/routers/class_info.py` — same
- Modify: `backend/routers/events.py` — same
- Modify: `backend/routers/comments.py` — same
- Modify: `backend/routers/communication.py` — same
- Modify: `backend/routers/activities.py` — same
- Modify: `backend/routers/mediation.py` — same
- Modify: `backend/routers/treehole.py` — same
- Modify: `backend/routers/observations.py` — same
- Modify: `backend/routers/semesters.py` — same
- Modify: `backend/routers/import_export.py` — same
- Modify: `backend/routers/archive.py` — same

- [ ] **Step 1: Update students.py**

Apply this pattern to each router. For `backend/routers/students.py`:

1. Add import at top:
```python
from dependencies import get_current_user, pagination
from models import Student, User
```

2. Add `current_user` param to every route function. Example for `list_students`:
```python
@router.get("/")
async def list_students(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    p: dict = Depends(pagination),
):
    result = await db.execute(
        select(Student)
        .where(Student.user_id == current_user.id)
        .offset(p["offset"])
        .limit(p["limit"])
    )
    return result.scalars().all()
```

3. For create endpoints, set user_id:
```python
@router.post("/", status_code=201)
async def create_student(
    data: StudentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = Student(**data.model_dump(), user_id=current_user.id)
    db.add(student)
    await db.commit()
    await db.refresh(student)
    return student
```

4. For GET by id, add user_id filter:
```python
@router.get("/{student_id}")
async def get_student(
    student_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Student).where(
            and_(Student.id == student_id, Student.user_id == current_user.id)
        )
    )
    student = result.scalars().first()
    if not student:
        raise HTTPException(status_code=404, detail="学生不存在")
    return student
```

5. For DELETE, add user_id check:
```python
@router.delete("/{student_id}")
async def delete_student(
    student_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Student).where(
            and_(Student.id == student_id, Student.user_id == current_user.id)
        )
    )
    student = result.scalars().first()
    if not student:
        raise HTTPException(status_code=404, detail="学生不存在")
    await db.delete(student)
    await db.commit()
    return {"ok": True}
```

Apply this same pattern (add `current_user: User = Depends(get_current_user)` param + `user_id` filter) to all 13 routers. Key rules:
- All SELECT queries add `.where(Model.user_id == current_user.id)`
- All INSERTs set `user_id=current_user.id`
- All UPDATEs/DELETEs check ownership before modifying

- [ ] **Step 2: Apply the same pattern to all remaining routers**

For brevity, the same 5 rules apply to: `parents.py`, `class_info.py`, `events.py`, `comments.py`, `communication.py`, `activities.py`, `mediation.py`, `treehole.py`, `observations.py`, `semesters.py`, `import_export.py`, `archive.py`.

Each file needs:
- Import `User` from `models`
- Import `get_current_user` from `dependencies`
- Add `current_user: User = Depends(get_current_user)` to every route function
- Filter queries by `user_id == current_user.id`
- Set `user_id=current_user.id` on all INSERTs

- [ ] **Step 3: Commit**

```bash
git add backend/routers/
git commit -m "feat: add user_id isolation to all business routers"
```

---

### Task 11: Frontend types and API client

**Files:**
- Modify: `frontend/src/types/index.ts`
- Modify: `frontend/src/api/index.ts`

- [ ] **Step 1: Add User type to types/index.ts**

Append to `frontend/src/types/index.ts`:

```typescript
export interface UserInfo {
  id: string;
  phone: string;
  role: 'teacher' | 'admin';
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  phone: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminStats {
  total_users: number;
  active_today: number;
  new_this_month: number;
}
```

- [ ] **Step 2: Update API client — auth functions and token management**

In `frontend/src/api/index.ts`, replace the token management functions (lines 9-19):

```typescript
// ── Token management ──

function getAccessToken(): string | null {
  return localStorage.getItem('access_token');
}

function getRefreshToken(): string | null {
  return localStorage.getItem('refresh_token');
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem('access_token', access);
  localStorage.setItem('refresh_token', refresh);
}

export function clearTokens() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
}

export function hasToken(): boolean {
  return Boolean(getAccessToken());
}

export function getCurrentUser(): UserInfo | null {
  const raw = localStorage.getItem('current_user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function setCurrentUser(user: UserInfo) {
  localStorage.setItem('current_user', JSON.stringify(user));
}
```

Update the `request<T>()` function (replace lines 21-41):

```typescript
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  // Only set Content-Type for non-FormData requests
  if (!(options?.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE}${url}`, { headers, ...options });
  if (res.status === 204) return undefined as T;
  if (res.status === 401) {
    // Try refresh
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (refreshRes.ok) {
          const { access_token } = await refreshRes.json();
          localStorage.setItem('access_token', access_token);
          // Retry original request
          headers['Authorization'] = `Bearer ${access_token}`;
          const retryRes = await fetch(`${BASE}${url}`, { headers, ...options });
          if (retryRes.ok) return retRes.json();
        }
      } catch {}
    }
    clearTokens();
    localStorage.removeItem('current_user');
    // Redirect to login
    window.location.href = '/login';
    throw new Error('认证已过期，请重新登录');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || '请求失败');
  }
  return res.json();
}
```

Add auth API exports at the end of the file:

```typescript
// ── Auth ──
export const authApi = {
  sendCode: (phone: string) =>
    request<{ ok: boolean }>('/auth/send-code', { method: 'POST', body: JSON.stringify({ phone }) }),
  register: (phone: string, code: string) =>
    request<{ access_token: string; refresh_token: string; user: UserInfo }>(
      '/auth/register', { method: 'POST', body: JSON.stringify({ phone, code }) }
    ),
  login: (phone: string, code: string) =>
    request<{ access_token: string; refresh_token: string; user: UserInfo }>(
      '/auth/login', { method: 'POST', body: JSON.stringify({ phone, code }) }
    ),
};

// ── Admin ──
export const adminApi = {
  listUsers: (search?: string, page?: number, pageSize?: number) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (page) qs.set('page', String(page));
    if (pageSize) qs.set('page_size', String(pageSize));
    return request<AdminUsersResponse>(`/admin/users?${qs}`);
  },
  updateUser: (id: string, data: { role?: string; is_active?: boolean }) =>
    request<{ ok: boolean }>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteUser: (id: string) =>
    request<{ ok: boolean }>(`/admin/users/${id}`, { method: 'DELETE' }),
  getStats: () => request<AdminStats>('/admin/stats'),
};
```

Also add the imports at the top of `index.ts`:
```typescript
import type { ..., UserInfo, AdminUsersResponse, AdminStats } from '../types';
```

- [ ] **Step 3: Update token references in existing API code**

In the `importApi.downloadStudentTemplate` and `downloadParentTemplate` functions, replace `getToken()` with `getAccessToken()`.

In the `importApi.uploadStudents` and `uploadParents`, add token header:
```typescript
uploadStudents: async (file: File): Promise<ImportResult> => {
  const token = getAccessToken();
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE}/import/students/upload`, {
    method: 'POST',
    body: formData,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  ...
},
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/api/index.ts
git commit -m "feat: add auth types, token management, auth/admin API client"
```

---

### Task 12: Login page

**Files:**
- Create: `frontend/src/pages/LoginPage.tsx`

- [ ] **Step 1: Create LoginPage**

Write `frontend/src/pages/LoginPage.tsx`:

```tsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, setTokens, setCurrentUser, hasToken } from '../api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hasToken()) navigate('/', { replace: true });
  }, []);

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  const sendCode = async () => {
    if (phone.length !== 11) { setError('请输入正确的手机号'); return; }
    setError('');
    setLoading(true);
    try {
      await authApi.sendCode(phone);
      setCountdown(60);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (phone.length !== 11 || code.length !== 6) return;
    setError('');
    setLoading(true);
    try {
      const res = await authApi.login(phone, code);
      setTokens(res.access_token, res.refresh_token);
      setCurrentUser(res.user);
      navigate('/', { replace: true });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = phone.length === 11 && code.length === 6 && !loading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <div className="bg-white rounded-2xl p-8 shadow-none border border-stone-200 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-stone-800 mb-1 text-center">瀛怀朝夕</h1>
        <p className="text-xs text-stone-400 mb-8 text-center">瀛怀纳山海，朝夕伴师行</p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-stone-600 mb-1">手机号</label>
            <input
              type="tel"
              maxLength={11}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="请输入手机号"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm text-stone-600 mb-1">验证码</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6位验证码"
                className="flex-1 px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleLogin(); }}
              />
              <button
                onClick={sendCode}
                disabled={countdown > 0 || phone.length !== 11 || loading}
                className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                {countdown > 0 ? `${countdown}s` : '获取验证码'}
              </button>
            </div>
          </div>

          <button
            onClick={handleLogin}
            disabled={!canSubmit}
            className="w-full py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-stone-400">
          还没有账号？
          <Link to="/register" className="text-amber-600 hover:text-amber-700 ml-1">
            立即注册
          </Link>
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/LoginPage.tsx
git commit -m "feat: add login page with phone + SMS code"
```

---

### Task 13: Register page

**Files:**
- Create: `frontend/src/pages/RegisterPage.tsx`

- [ ] **Step 1: Create RegisterPage**

Write `frontend/src/pages/RegisterPage.tsx` (mirrors LoginPage, calls `authApi.register`):

```tsx
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, setTokens, setCurrentUser, hasToken } from '../api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hasToken()) navigate('/', { replace: true });
  }, []);

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  const sendCode = async () => {
    if (phone.length !== 11) { setError('请输入正确的手机号'); return; }
    setError('');
    setLoading(true);
    try {
      await authApi.sendCode(phone);
      setCountdown(60);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (phone.length !== 11 || code.length !== 6) return;
    setError('');
    setLoading(true);
    try {
      const res = await authApi.register(phone, code);
      setTokens(res.access_token, res.refresh_token);
      setCurrentUser(res.user);
      navigate('/', { replace: true });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = phone.length === 11 && code.length === 6 && !loading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <div className="bg-white rounded-2xl p-8 shadow-none border border-stone-200 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-stone-800 mb-1 text-center">瀛怀朝夕</h1>
        <p className="text-xs text-stone-400 mb-8 text-center">创建你的账号</p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-stone-600 mb-1">手机号</label>
            <input
              type="tel"
              maxLength={11}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="请输入手机号"
              className="w-full px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm text-stone-600 mb-1">验证码</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6位验证码"
                className="flex-1 px-3 py-2.5 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) handleRegister(); }}
              />
              <button
                onClick={sendCode}
                disabled={countdown > 0 || phone.length !== 11 || loading}
                className="px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                {countdown > 0 ? `${countdown}s` : '获取验证码'}
              </button>
            </div>
          </div>

          <button
            onClick={handleRegister}
            disabled={!canSubmit}
            className="w-full py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 transition-colors"
          >
            {loading ? '注册中...' : '注册'}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-stone-400">
          已有账号？
          <Link to="/login" className="text-amber-600 hover:text-amber-700 ml-1">
            去登录
          </Link>
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/RegisterPage.tsx
git commit -m "feat: add register page with phone + SMS code"
```

---

### Task 14: Refactor App.tsx — new AuthGate with JWT, add /login /register routes

**Files:**
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Rewrite App.tsx**

Replace the entire content of `frontend/src/App.tsx`:

```tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';
import Dashboard from './pages/Dashboard';
import StudentList from './pages/StudentList';
import StudentDetail from './pages/StudentDetail';
import StudentForm from './pages/StudentForm';
import ClassInfoPage from './pages/ClassInfoPage';
import EventsPage from './pages/EventsPage';
import EventForm from './pages/EventForm';
import CommentFactory from './pages/CommentFactory';
import Communication from './pages/Communication';
import ActivityDesign from './pages/ActivityDesign';
import MediationPage from './pages/MediationPage';
import TreeHole from './pages/TreeHole';
import ObservationPage from './pages/ObservationPage';
import SemesterReportPage from './pages/SemesterReport';
import EventDetail from './pages/EventDetail';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UserManagement from './pages/admin/UserManagement';
import AdminStats from './pages/admin/AdminStats';
import { hasToken, getCurrentUser } from './api';
import { ConfirmProvider } from './components/ConfirmProvider';
import { SemesterProvider } from './contexts/SemesterContext';

function AuthGate({ children }: { children: React.ReactNode }) {
  if (!hasToken()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminGate({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes — outside AuthGate */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected routes */}
        <Route element={
          <AuthGate>
            <ConfirmProvider>
              <SemesterProvider>
                <Layout />
              </SemesterProvider>
            </ConfirmProvider>
          </AuthGate>
        }>
          <Route path="/" element={<Dashboard />} />
          <Route path="/students" element={<StudentList />} />
          <Route path="/students/new" element={<StudentForm />} />
          <Route path="/students/:id" element={<StudentDetail />} />
          <Route path="/students/:id/edit" element={<StudentForm />} />
          <Route path="/class-info" element={<ClassInfoPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/new" element={<EventForm />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/comments" element={<CommentFactory />} />
          <Route path="/communication" element={<Communication />} />
          <Route path="/activities" element={<ActivityDesign />} />
          <Route path="/mediation" element={<MediationPage />} />
          <Route path="/treehole" element={<TreeHole />} />
          <Route path="/observations" element={<ObservationPage />} />
          <Route path="/report" element={<SemesterReportPage />} />

          {/* Admin routes */}
          <Route element={<AdminGate><AdminLayout /></AdminGate>}>
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/stats" element={<AdminStats />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/App.tsx
git commit -m "feat: refactor App with JWT AuthGate, login/register/admin routes"
```

---

### Task 15: Update Layout sidebar — user info, logout, admin link

**Files:**
- Modify: `frontend/src/components/Layout.tsx`

- [ ] **Step 1: Add user info and logout to sidebar**

In `frontend/src/components/Layout.tsx`, add imports:
```tsx
import { useNavigate } from 'react-router-dom';
import { clearTokens, getCurrentUser } from '../api';
import type { UserInfo } from '../types';
```

Replace the bottom section of the sidebar (the last `<div>` inside `<aside>`, before the closing `</aside>` tag, currently at line 136):

```tsx
        <div className="p-3 border-t border-gray-100 space-y-2">
          {/* Admin entry */}
          {(() => {
            const user = getCurrentUser();
            return user?.role === 'admin' ? (
              <NavLink
                to="/admin/users"
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors ${
                    isActive ? 'bg-amber-50 text-amber-700 font-medium' : 'text-gray-500 hover:bg-gray-50'
                  }`
                }
              >
                <span>⚙️</span>
                <span>管理后台</span>
              </NavLink>
            ) : null;
          })()}

          {/* User info */}
          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-xs text-gray-500 truncate">
              👤 {(() => { const u = getCurrentUser(); return u?.phone || ''; })()}
            </span>
          </div>

          {/* Logout */}
          <button
            onClick={() => {
              clearTokens();
              localStorage.removeItem('current_user');
              window.location.href = '/login';
            }}
            className="w-full text-left px-3 py-2 rounded-lg text-xs text-gray-400 hover:bg-gray-50 hover:text-red-500 transition-colors"
          >
            🚪 退出登录
          </button>
        </div>
```

Remove the old static footer:
```tsx
        <div className="p-3 border-t border-gray-100 text-xs text-gray-400 text-center">
          AI辅助生成，请审阅
        </div>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/Layout.tsx
git commit -m "feat: add user info, logout, admin link to Layout sidebar"
```

---

### Task 16: Admin pages — UserManagement and AdminStats

**Files:**
- Create: `frontend/src/pages/admin/UserManagement.tsx`
- Create: `frontend/src/pages/admin/AdminStats.tsx`
- Create: `frontend/src/components/AdminLayout.tsx`

- [ ] **Step 1: Create AdminLayout wrapper**

Write `frontend/src/components/AdminLayout.tsx`:

```tsx
import { Outlet, NavLink } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-lg font-bold text-stone-800">管理后台</h2>
        <div className="flex gap-4 mt-3 border-b border-stone-200">
          <NavLink
            to="/admin/users"
            end
            className={({ isActive }) =>
              `px-3 py-2 text-sm border-b-2 transition-colors ${
                isActive ? 'border-amber-600 text-amber-700 font-medium' : 'border-transparent text-stone-500 hover:text-stone-700'
              }`
            }
          >
            用户管理
          </NavLink>
          <NavLink
            to="/admin/stats"
            end
            className={({ isActive }) =>
              `px-3 py-2 text-sm border-b-2 transition-colors ${
                isActive ? 'border-amber-600 text-amber-700 font-medium' : 'border-transparent text-stone-500 hover:text-stone-700'
              }`
            }
          >
            数据统计
          </NavLink>
        </div>
      </div>
      <Outlet />
    </div>
  );
}
```

- [ ] **Step 2: Create UserManagement page**

Write `frontend/src/pages/admin/UserManagement.tsx`:

```tsx
import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../api';
import { useConfirm } from '../../components/ConfirmProvider';
import type { AdminUser } from '../../types';

export default function UserManagement() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const { showConfirm } = useConfirm();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listUsers(search, page, 20);
      setUsers(res.items);
      setTotal(res.total);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const toggleRole = async (user: AdminUser) => {
    const newRole = user.role === 'admin' ? 'teacher' : 'admin';
    try {
      await adminApi.updateUser(user.id, { role: newRole });
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const toggleActive = async (user: AdminUser) => {
    try {
      await adminApi.updateUser(user.id, { is_active: !user.is_active });
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    const ok = await showConfirm(`确定要删除用户 ${user.phone} 吗？该用户的所有数据将被清除。`);
    if (!ok) return;
    try {
      await adminApi.deleteUser(user.id);
      fetchUsers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div>
      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="搜索手机号..."
          className="w-full max-w-xs px-3 py-2 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">手机号</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">角色</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">状态</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">注册时间</th>
              <th className="text-left px-4 py-3 text-stone-600 font-medium">最后登录</th>
              <th className="text-right px-4 py-3 text-stone-600 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-8 text-stone-400">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-stone-400">暂无用户</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="border-t border-stone-100 hover:bg-stone-50">
                  <td className="px-4 py-3 font-medium">{u.phone}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleRole(u)}
                      className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                        u.role === 'admin' ? 'bg-amber-100 text-amber-700' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {u.role === 'admin' ? '管理员' : '教师'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(u)}
                      className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                        u.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.is_active ? '启用' : '禁用'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-stone-500">{u.created_at ? new Date(u.created_at).toLocaleDateString('zh-CN') : '-'}</td>
                  <td className="px-4 py-3 text-stone-500">{u.last_login_at ? new Date(u.last_login_at).toLocaleString('zh-CN') : '从未登录'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(u)}
                      className="text-red-500 hover:text-red-700 text-xs font-medium cursor-pointer"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-stone-500">共 {total} 个用户</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border border-stone-200 rounded-lg disabled:opacity-50 hover:bg-stone-50"
            >
              上一页
            </button>
            <span className="px-3 py-1 text-stone-600">第 {page} / {totalPages} 页</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 border border-stone-200 rounded-lg disabled:opacity-50 hover:bg-stone-50"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create AdminStats page**

Write `frontend/src/pages/admin/AdminStats.tsx`:

```tsx
import { useState, useEffect } from 'react';
import { adminApi } from '../../api';
import type { AdminStats as AdminStatsType } from '../../types';

export default function AdminStats() {
  const [stats, setStats] = useState<AdminStatsType | null>(null);

  useEffect(() => {
    adminApi.getStats().then(setStats).catch(console.error);
  }, []);

  if (!stats) return <div className="text-stone-400 text-sm">加载中...</div>;

  const cards = [
    { label: '总用户数', value: stats.total_users, color: 'bg-amber-50 border-amber-200' },
    { label: '今日活跃', value: stats.active_today, color: 'bg-green-50 border-green-200' },
    { label: '本月新增', value: stats.new_this_month, color: 'bg-blue-50 border-blue-200' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-xl border p-6 ${c.color}`}>
          <div className="text-sm text-stone-500 mb-1">{c.label}</div>
          <div className="text-3xl font-bold text-stone-800">{c.value}</div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/admin/ frontend/src/components/AdminLayout.tsx
git commit -m "feat: add admin user management and stats pages"
```

---

### Task 17: Integration test & data backfill

**Files:**
- No new files; manual verification

- [ ] **Step 1: Start the backend and verify auth endpoints**

Run backend: `cd backend && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload`

Test with curl:
```bash
# Send code
curl -X POST http://localhost:8000/api/auth/send-code \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000"}'

# Register (first user becomes admin)
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","code":"<code from console>"}'
```

Expected: Returns `{ "access_token": "...", "refresh_token": "...", "user": { "id": "...", "phone": "138****8000", "role": "admin", ... } }`

- [ ] **Step 2: Verify existing data backfill**

After first user is created, run a SQL script to backfill user_id:
```sql
UPDATE students SET user_id = (SELECT id FROM users WHERE role = 'admin' LIMIT 1) WHERE user_id IS NULL;
UPDATE parents SET user_id = (SELECT id FROM users WHERE role = 'admin' LIMIT 1) WHERE user_id IS NULL;
-- ... repeat for all tables
```

For SQLite, use the sqlite3 CLI or add a one-off Alembic data migration.

- [ ] **Step 3: Test the frontend**

Start frontend: `cd frontend && npm run dev`

Navigate to `http://localhost:5173/login`:
- Enter phone + get code
- Login
- Verify redirect to Dashboard
- Verify sidebar shows user phone + logout
- If admin, verify "管理后台" link visible
- Navigate to /admin/users, verify user list

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: data backfill and integration fixes"
```
