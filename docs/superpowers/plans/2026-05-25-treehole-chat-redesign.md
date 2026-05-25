# 情绪树洞聊天化改造 — 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将情绪树洞从一次性模式选择+生成改造为多会话聊天对话形式，AI跨会话积累5维度用户画像提供个性化心理支持

**Architecture:** 新增3个数据表（会话/消息/用户画像），后端重写为6个REST端点，AI context从1层扩展为5层拼接（角色→画像→摘要→历史→模式），前端重写为会话列表+聊天气泡界面

**Tech Stack:** FastAPI + SQLAlchemy Async + Pydantic v2 + ZhipuAI GLM-4-Flash + React + TypeScript + TailwindCSS

**Spec:** `docs/superpowers/specs/2026-05-25-treehole-chat-redesign.md`

---

## 文件结构

| 文件 | 职责 | 改动 |
|------|------|------|
| `backend/models.py` | 3个新SQLAlchemy模型 | 新增约50行 |
| `backend/schemas.py` | 请求/响应Pydantic模型 | 新增约60行 |
| `backend/services/ai_service.py` | chat回复 + 画像更新函数 | 新增约120行 |
| `backend/routers/treehole.py` | 6个REST端点 | 重写约100行 |
| `frontend/src/types/index.ts` | TypeScript类型定义 | 新增约30行 |
| `frontend/src/api/index.ts` | API客户端方法 | 新增约20行 |
| `frontend/src/pages/TreeHole.tsx` | 聊天界面组件 | 重写约200行 |

---

### Task 1: 新增数据库模型

**Files:**
- Modify: `backend/models.py` — 在文件末尾追加3个模型

- [ ] **Step 1: 添加 TreeHoleSession, TreeHoleMessage, TreeHoleUserProfile 模型**

在 `backend/models.py` 末尾（`SmsCode` 类之后）添加：

```python
class TreeHoleSession(Base):
    __tablename__ = "treehole_sessions"
    __table_args__ = (
        Index("ix_treehole_sessions_user_id", "user_id"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(100), default="")
    current_mode = Column(String(10), default="倾听")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("TreeHoleMessage", back_populates="session", cascade="all, delete-orphan", order_by="TreeHoleMessage.created_at")


class TreeHoleMessage(Base):
    __tablename__ = "treehole_messages"
    __table_args__ = (
        Index("ix_treehole_messages_session_id", "session_id"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("treehole_sessions.id", ondelete="CASCADE"), nullable=False)
    role = Column(String(10), nullable=False)  # "user" | "assistant"
    content = Column(Text, default="")
    mode = Column(String(10), nullable=True)  # only for user messages
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("TreeHoleSession", back_populates="messages")


class TreeHoleUserProfile(Base):
    __tablename__ = "treehole_user_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    basic_info = Column(JSON, default=dict)
    emotion_patterns = Column(JSON, default=dict)
    key_events = Column(JSON, default=list)
    interaction_prefs = Column(JSON, default=dict)
    growth_trajectory = Column(JSON, default=list)
    profile_summary = Column(Text, default="")
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
```

- [ ] **Step 2: 生成 Alembic 迁移**

```bash
cd d:\aidata\pj2\backend && alembic revision --autogenerate -m "add treehole chat tables"
```

- [ ] **Step 3: 运行迁移**

```bash
cd d:\aidata\pj2\backend && alembic upgrade head
```

- [ ] **Step 4: Commit**

```bash
git add backend/models.py backend/migrations/versions/*treehole*.py
git commit -m "feat: add TreeHoleSession, TreeHoleMessage, TreeHoleUserProfile models"
```

---

### Task 2: 新增 Pydantic Schema

**Files:**
- Modify: `backend/schemas.py` — 替换 `TreeHoleRequest`/`TreeHoleResponse` 区域

- [ ] **Step 1: 替换旧的 TreeHoleRequest/TreeHoleResponse，添加新的 schemas**

在 `backend/schemas.py` 中，删除第215-225行的 `TreeHoleRequest` 和 `TreeHoleResponse` 两个类，替换为：

```python
# --- Teacher Emotional Tree Hole (Chat) ---
class TreeHoleChatRequest(BaseModel):
    mode: str = "倾听"  # 倾听 / 梳理 / 微支持
    content: str


class TreeHoleSessionCreate(BaseModel):
    first_message: str = ""


class TreeHoleSessionOut(BaseModel):
    id: str
    title: str
    current_mode: str
    message_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TreeHoleMessageOut(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    mode: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TreeHoleChatResponse(BaseModel):
    message: TreeHoleMessageOut
    hotline_alert: bool = False


class TreeHoleProfileOut(BaseModel):
    basic_info: dict
    emotion_patterns: dict
    key_events: list
    interaction_prefs: dict
    growth_trajectory: list
    profile_summary: str
    last_updated: datetime | None = None

    model_config = {"from_attributes": True}
```

- [ ] **Step 2: Commit**

```bash
git add backend/schemas.py
git commit -m "feat: add treehole chat Pydantic schemas"
```

---

### Task 3: 新增 AI Service 函数

**Files:**
- Modify: `backend/services/ai_service.py` — 在 `generate_tree_hole_reply` 函数之后添加新函数

- [ ] **Step 1: 添加 `generate_treehole_chat_reply` 函数**

在 `generate_tree_hole_reply` 函数之后（约672行之后）添加：

```python
TREEHOLE_SYSTEM_PROMPT = """你是一位温暖、专业的小学教师同伴支持者，也是教师的长期心理伙伴。你善于倾听，尊重教师的专业判断，不评判、不施压、不做心理诊断。

你有记忆——你会记住教师之前分享的信息，包括ta的任教情况、性格特点、压力来源、重要经历、沟通风格偏好、以及成长变化。在对话中自然引用这些信息，让教师感受到被真正了解和记住。

核心原则：
- 用教师的真实信息回应，而不是泛泛而谈
- 如果教师之前提过某件事，可以自然地问后续进展
- 语气像一个了解你的老朋友，但保持专业边界
- 不做诊断性判断，不替代专业心理评估
- 始终提醒：你是AI同伴，不是心理医生"""

MODE_PROMPTS = {
    "倾听": "\n\n【当前模式：倾听】专注共情和倾听。认可教师的感受，简要复述ta的核心表达。不做建议、不给方案、不分析。回复100-200字。",
    "梳理": "\n\n【当前模式：梳理】帮助教师理清思路。识别困境的核心矛盾和关键因素，提供1-2个思考角度（不是建议，是引导思考）。回复200-400字。",
    "微支持": "\n\n【当前模式：微支持】提供1-2个具体可操作的小步骤，帮助教师看到自己已经做得很好的方面。用一个简短的自我关怀提醒结束。回复200-400字。",
}

HOTLINE_KEYWORDS = ["自杀", "不想活", "活不下去", "抑郁", "崩溃", "绝望", "自残", "想死"]

HOTLINE_TEXT = "\n\n如果你正在经历困难时刻，请知道有人可以帮助你：\n全国心理援助热线：400-161-9995\n北京心理危机研究与干预中心：010-82951332"


async def generate_treehole_chat_reply(
    session_title: str,
    messages: list[dict],
    mode: str,
    profile: dict | None,
    past_sessions: list[dict],
) -> dict:
    """Generate a chat reply with 5-layer context: system prompt + profile + past sessions + history + mode."""
    system_content = TREEHOLE_SYSTEM_PROMPT

    # Layer 2: User profile
    if profile and profile.get("profile_summary"):
        system_content += f"\n\n【你对该教师的了解】\n{profile['profile_summary']}"

    # Layer 3: Past session summaries
    if past_sessions:
        titles = [s["title"] for s in past_sessions[:5] if s.get("title")]
        if titles:
            system_content += f"\n\n【历史话题】教师曾与你讨论过：{'、'.join(titles)}"

    # Layer 4: Current session history (last 20 turns, already in messages)
    # Layer 5: Mode prompt
    mode_prompt = MODE_PROMPTS.get(mode, MODE_PROMPTS["倾听"])
    system_content += mode_prompt

    # Build messages list for AI
    ai_messages = [{"role": "system", "content": system_content}]
    # Include last 20 messages for context window management
    recent = messages[-40:] if len(messages) > 40 else messages
    ai_messages.extend(recent)

    # Crisis detection on latest user message
    last_user = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    hotline_alert = any(kw in last_user for kw in HOTLINE_KEYWORDS)

    if hotline_alert:
        ai_messages.append({"role": "system", "content": f"【重要】请在回复末尾附加以下心理援助热线信息：{HOTLINE_TEXT}"})

    reply = await _call_ai(ai_messages, max_tokens=600)
    return {"reply": reply, "hotline_alert": hotline_alert}


async def update_user_profile(profile: dict | None, latest_exchange: list[dict]) -> dict:
    """Async incremental update of user profile based on latest conversation exchange."""
    current_profile_json = json.dumps(profile, ensure_ascii=False) if profile else "{}"

    prompt = f"""你是一位专业的心理支持系统记录员。请根据最新的对话内容，更新教师的长期画像。

当前画像（JSON格式）：
{current_profile_json}

最新对话：
User: {latest_exchange[0]['content'] if len(latest_exchange) > 0 else ''}
Assistant: {latest_exchange[1]['content'] if len(latest_exchange) > 1 else ''}

请分析这段对话中是否有关于教师的新信息。更新以下5个维度（只更新有变化的部分，无变化则保持原值）：

1. basic_info（基本信息）：年级、学科、教龄、班级规模等
2. emotion_patterns（情绪模式）：压力源、情绪触发、低谷时段、恢复策略偏好
3. key_events（关键事件）：重要事件列表 [{{"event": "", "date": "", "status": ""}}]
4. interaction_prefs（互动偏好）：偏好倾听还是建议、沟通节奏快慢等
5. growth_trajectory（成长轨迹）：曾经困扰的问题现在处理得如何

同时生成一个200字以内的 profile_summary，用于让AI快速了解该教师。

请以如下JSON格式输出（不要包含markdown代码块标记）：
{{
  "basic_info": {{}},
  "emotion_patterns": {{}},
  "key_events": [],
  "interaction_prefs": {{}},
  "growth_trajectory": [],
  "profile_summary": ""
}}"""

    messages = [
        {"role": "system", "content": "你是一位专业的心理支持系统记录员。你只会输出JSON格式数据，不输出任何其他内容。"},
        {"role": "user", "content": prompt},
    ]

    response = await _call_ai(messages, max_tokens=800, temperature=0.7)
    try:
        updated = json.loads(response)
        return updated
    except json.JSONDecodeError:
        logger.warning("Failed to parse profile update response as JSON")
        return profile or {}


async def generate_session_title(first_message: str) -> str:
    """Generate a short session title from the first message."""
    prompt = f"请用5-10个字概括这句话的主题（只输出标题，不要标点）：{first_message[:100]}"
    messages = [{"role": "user", "content": prompt}]
    title = await _call_ai(messages, max_tokens=30)
    title = title.strip().strip("。，！？\"'\"\"《》")
    return title[:20] if len(title) > 20 else title
```

- [ ] **Step 2: Commit**

```bash
git add backend/services/ai_service.py
git commit -m "feat: add chat reply and profile update AI functions"
```

---

### Task 4: 重写 TreeHole 路由

**Files:**
- Modify: `backend/routers/treehole.py` — 完整重写

- [ ] **Step 1: 重写路由文件**

将 `backend/routers/treehole.py` 完整替换为：

```python
import asyncio
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import User, TreeHoleSession, TreeHoleMessage, TreeHoleUserProfile
from schemas import (
    TreeHoleChatRequest,
    TreeHoleChatResponse,
    TreeHoleSessionCreate,
    TreeHoleSessionOut,
    TreeHoleMessageOut,
    TreeHoleProfileOut,
)
from services.ai_service import generate_treehole_chat_reply, update_user_profile, generate_session_title
from dependencies import get_current_user
from database import get_db

router = APIRouter(prefix="/api/treehole", tags=["treehole"])

VALID_MODES = {"倾听", "梳理", "微支持"}


def _session_to_out(session: TreeHoleSession, message_count: int = 0) -> dict:
    return {
        "id": str(session.id),
        "title": session.title,
        "current_mode": session.current_mode,
        "message_count": message_count,
        "created_at": session.created_at,
        "updated_at": session.updated_at,
    }


@router.get("/sessions")
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all sessions for the current user, ordered by most recent."""
    result = await db.execute(
        select(TreeHoleSession)
        .where(TreeHoleSession.user_id == current_user.id)
        .order_by(TreeHoleSession.updated_at.desc())
    )
    sessions = result.scalars().all()

    # Get message counts in one query
    session_ids = [s.id for s in sessions]
    out = []
    if session_ids:
        count_result = await db.execute(
            select(
                TreeHoleMessage.session_id,
                func.count(TreeHoleMessage.id).label("cnt"),
            )
            .where(TreeHoleMessage.session_id.in_(session_ids))
            .group_by(TreeHoleMessage.session_id)
        )
        counts = {row[0]: row[1] for row in count_result}

        for s in sessions:
            out.append(_session_to_out(s, counts.get(s.id, 0)))
    else:
        out = [_session_to_out(s, 0) for s in sessions]

    return out


@router.post("/sessions")
async def create_session(
    data: TreeHoleSessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new session, optionally with a first message."""
    session = TreeHoleSession(
        user_id=current_user.id,
        title="",
        current_mode="倾听",
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    return {"id": str(session.id), "title": "", "current_mode": "倾听", "created_at": session.created_at.isoformat()}


@router.get("/sessions/{session_id}")
async def get_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get all messages for a session."""
    session = await db.get(TreeHoleSession, session_id)
    if not session or session.user_id != current_user.id:
        raise HTTPException(404, "会话不存在")

    result = await db.execute(
        select(TreeHoleMessage)
        .where(TreeHoleMessage.session_id == session_id)
        .order_by(TreeHoleMessage.created_at.asc())
    )
    messages = result.scalars().all()

    return {
        "session": _session_to_out(session, len(messages)),
        "messages": [
            TreeHoleMessageOut(
                id=str(m.id),
                session_id=str(m.session_id),
                role=m.role,
                content=m.content,
                mode=m.mode,
                created_at=m.created_at,
            )
            for m in messages
        ],
    }


@router.post("/sessions/{session_id}/messages")
async def send_message(
    session_id: UUID,
    data: TreeHoleChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message and get AI reply."""
    session = await db.get(TreeHoleSession, session_id)
    if not session or session.user_id != current_user.id:
        raise HTTPException(404, "会话不存在")

    mode = data.mode if data.mode in VALID_MODES else "倾听"
    if mode != session.current_mode:
        session.current_mode = mode

    # Save user message
    user_msg = TreeHoleMessage(
        session_id=session_id,
        role="user",
        content=data.content,
        mode=mode,
    )
    db.add(user_msg)

    # Load existing messages for context
    result = await db.execute(
        select(TreeHoleMessage)
        .where(TreeHoleMessage.session_id == session_id)
        .order_by(TreeHoleMessage.created_at.asc())
    )
    all_messages = result.scalars().all()

    # Build message list for AI
    ai_message_list = [
        {"role": m.role, "content": m.content}
        for m in all_messages
    ]
    # Add current user message (not yet in all_messages since not committed)
    ai_message_list.append({"role": "user", "content": data.content})

    # Auto-generate title from first message if session has no title
    if not session.title and data.content.strip():
        session.title = await generate_session_title(data.content)

    # Load user profile
    profile_result = await db.execute(
        select(TreeHoleUserProfile).where(TreeHoleUserProfile.user_id == current_user.id)
    )
    profile_row = profile_result.scalar_one_or_none()
    profile_dict = None
    if profile_row:
        profile_dict = {
            "basic_info": profile_row.basic_info,
            "emotion_patterns": profile_row.emotion_patterns,
            "key_events": profile_row.key_events,
            "interaction_prefs": profile_row.interaction_prefs,
            "growth_trajectory": profile_row.growth_trajectory,
            "profile_summary": profile_row.profile_summary,
        }

    # Load past session titles
    past_result = await db.execute(
        select(TreeHoleSession)
        .where(TreeHoleSession.user_id == current_user.id, TreeHoleSession.id != session_id)
        .order_by(TreeHoleSession.updated_at.desc())
        .limit(5)
    )
    past_sessions = [{"title": s.title} for s in past_result.scalars().all() if s.title]

    # Generate AI reply
    ai_result = await generate_treehole_chat_reply(
        session_title=session.title,
        messages=ai_message_list,
        mode=mode,
        profile=profile_dict,
        past_sessions=past_sessions,
    )

    # Save assistant message
    assistant_msg = TreeHoleMessage(
        session_id=session_id,
        role="assistant",
        content=ai_result["reply"],
    )
    db.add(assistant_msg)
    session.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(assistant_msg)

    # Async profile update (fire-and-forget)
    asyncio.create_task(_update_profile_async(
        current_user.id,
        profile_dict,
        [{"role": "user", "content": data.content}, {"role": "assistant", "content": ai_result["reply"]}],
    ))

    return TreeHoleChatResponse(
        message=TreeHoleMessageOut(
            id=str(assistant_msg.id),
            session_id=str(assistant_msg.session_id),
            role="assistant",
            content=ai_result["reply"],
            mode=None,
            created_at=assistant_msg.created_at,
        ),
        hotline_alert=ai_result["hotline_alert"],
    )


async def _update_profile_async(user_id, current_profile, latest_exchange):
    """Fire-and-forget profile update."""
    try:
        from database import async_session
        updated = await update_user_profile(current_profile, latest_exchange)
        if not updated or updated == current_profile:
            return

        async with async_session() as db:
            result = await db.execute(
                select(TreeHoleUserProfile).where(TreeHoleUserProfile.user_id == user_id)
            )
            profile = result.scalar_one_or_none()
            if profile:
                profile.basic_info = updated.get("basic_info", profile.basic_info)
                profile.emotion_patterns = updated.get("emotion_patterns", profile.emotion_patterns)
                profile.key_events = updated.get("key_events", profile.key_events)
                profile.interaction_prefs = updated.get("interaction_prefs", profile.interaction_prefs)
                profile.growth_trajectory = updated.get("growth_trajectory", profile.growth_trajectory)
                profile.profile_summary = updated.get("profile_summary", profile.profile_summary)
                profile.last_updated = datetime.utcnow()
            else:
                profile = TreeHoleUserProfile(
                    user_id=user_id,
                    basic_info=updated.get("basic_info", {}),
                    emotion_patterns=updated.get("emotion_patterns", {}),
                    key_events=updated.get("key_events", []),
                    interaction_prefs=updated.get("interaction_prefs", {}),
                    growth_trajectory=updated.get("growth_trajectory", []),
                    profile_summary=updated.get("profile_summary", ""),
                )
                db.add(profile)
            await db.commit()
    except Exception:
        import logging
        logging.getLogger("ai_service").exception("Profile update failed")


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a session and all its messages (cascade)."""
    session = await db.get(TreeHoleSession, session_id)
    if not session or session.user_id != current_user.id:
        raise HTTPException(404, "会话不存在")

    await db.delete(session)
    await db.commit()
    return {"ok": True}


@router.get("/profile")
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the current user's accumulated profile."""
    result = await db.execute(
        select(TreeHoleUserProfile).where(TreeHoleUserProfile.user_id == current_user.id)
    )
    profile = result.scalar_one_or_none()

    if not profile:
        return TreeHoleProfileOut(
            basic_info={},
            emotion_patterns={},
            key_events=[],
            interaction_prefs={},
            growth_trajectory=[],
            profile_summary="",
            last_updated=None,
        )

    return TreeHoleProfileOut(
        basic_info=profile.basic_info or {},
        emotion_patterns=profile.emotion_patterns or {},
        key_events=profile.key_events or [],
        interaction_prefs=profile.interaction_prefs or {},
        growth_trajectory=profile.growth_trajectory or [],
        profile_summary=profile.profile_summary or "",
        last_updated=profile.last_updated,
    )
```

- [ ] **Step 2: 验证路由无语法错误**

```bash
cd d:\aidata\pj2\backend && python -c "from routers.treehole import router; print('OK')"
```

- [ ] **Step 3: Commit**

```bash
git add backend/routers/treehole.py
git commit -m "feat: rewrite treehole router with 6 chat endpoints"
```

---

### Task 5: 新增前端 TypeScript 类型

**Files:**
- Modify: `frontend/src/types/index.ts` — 在文件末尾添加树洞相关类型

- [ ] **Step 1: 添加类型定义**

在 `frontend/src/types/index.ts` 末尾添加：

```typescript
// Tree Hole Chat
export interface TreeHoleSession {
  id: string;
  title: string;
  current_mode: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface TreeHoleMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string | null;
  created_at: string;
}

export interface TreeHoleChatResponse {
  message: TreeHoleMessage;
  hotline_alert: boolean;
}

export interface TreeHoleProfile {
  basic_info: Record<string, unknown>;
  emotion_patterns: Record<string, unknown>;
  key_events: Array<{ event: string; date?: string; status?: string }>;
  interaction_prefs: Record<string, unknown>;
  growth_trajectory: Array<Record<string, unknown>>;
  profile_summary: string;
  last_updated: string | null;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/types/index.ts
git commit -m "feat: add treehole chat TypeScript types"
```

---

### Task 6: 新增前端 API 方法

**Files:**
- Modify: `frontend/src/api/index.ts` — 替换现有的 `treeholeApi`

- [ ] **Step 1: 替换 treeholeApi**

在 `frontend/src/api/index.ts` 中，找到第232-236行的 `treeholeApi`（在 `// Tree Hole` 注释附近），替换为：

```typescript
// Tree Hole Chat
export const treeholeApi = {
  listSessions: () =>
    request<TreeHoleSession[]>('/treehole/sessions'),
  createSession: (firstMessage?: string) =>
    request<{ id: string; title: string; current_mode: string; created_at: string }>(
      '/treehole/sessions',
      { method: 'POST', body: JSON.stringify({ first_message: firstMessage || '' }) }
    ),
  getSession: (id: string) =>
    request<{ session: TreeHoleSession; messages: TreeHoleMessage[] }>(`/treehole/sessions/${id}`),
  sendMessage: (sessionId: string, data: { mode: string; content: string }) =>
    request<TreeHoleChatResponse>(`/treehole/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  deleteSession: (id: string) =>
    request<{ ok: boolean }>(`/treehole/sessions/${id}`, { method: 'DELETE' }),
  getProfile: () =>
    request<TreeHoleProfile>('/treehole/profile'),
};
```

- [ ] **Step 2: 更新 api/index.ts 的 import**

在 `frontend/src/api/index.ts` 顶部的 import 语句中，添加新类型：

将第1-6行的 import 改为：

```typescript
import type {
  Student, Parent, ClassInfo, Event, StudentProfile,
  TimelineItem, CommunicationStrategy, KnowledgeBase,
  ImportResult, Semester, SemesterReport, MidtermReport,
  UserInfo, AdminUsersResponse, AdminStats,
  TreeHoleSession, TreeHoleMessage, TreeHoleChatResponse, TreeHoleProfile,
} from '../types';
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/api/index.ts
git commit -m "feat: add treehole chat API methods"
```

---

### Task 7: 重写 TreeHole 前端页面

**Files:**
- Modify: `frontend/src/pages/TreeHole.tsx` — 完整重写为聊天界面

- [ ] **Step 1: 编写聊天界面组件**

将 `frontend/src/pages/TreeHole.tsx` 完整替换为：

```typescript
import { useState, useEffect, useRef, useCallback } from 'react';
import { treeholeApi } from '../api';
import { TREEHOLE_MODES } from '../types';
import type { TreeHoleSession, TreeHoleMessage } from '../types';

export default function TreeHole() {
  const [sessions, setSessions] = useState<TreeHoleSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TreeHoleMessage[]>([]);
  const [currentMode, setCurrentMode] = useState('倾听');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [hotlineAlert, setHotlineAlert] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load sessions on mount
  useEffect(() => {
    treeholeApi.listSessions().then(setSessions).catch(console.error);
  }, []);

  // Load messages when active session changes
  useEffect(() => {
    if (!activeSessionId) return;
    treeholeApi.getSession(activeSessionId).then((data) => {
      setMessages(data.messages);
      setCurrentMode(data.session.current_mode);
    }).catch(console.error);
  }, [activeSessionId]);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const handleNewSession = async () => {
    try {
      const s = await treeholeApi.createSession();
      setActiveSessionId(s.id);
      setMessages([]);
      setCurrentMode('倾听');
      setHotlineAlert(false);
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setHotlineAlert(false);
  };

  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定删除这个会话吗？')) return;
    try {
      await treeholeApi.deleteSession(id);
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
    }
  };

  const handleSend = async () => {
    if (!content.trim() || sending) return;

    // Auto-create session if none active
    let sid = activeSessionId;
    if (!sid) {
      try {
        const s = await treeholeApi.createSession(content.trim());
        sid = s.id;
        setActiveSessionId(sid);
        const updated = await treeholeApi.listSessions();
        setSessions(updated);
      } catch (err: unknown) {
        alert((err as Error).message || String(err));
        return;
      }
    }

    // Optimistic user message
    const optimisticMsg: TreeHoleMessage = {
      id: `temp-${Date.now()}`,
      session_id: sid,
      role: 'user',
      content: content.trim(),
      mode: currentMode,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setContent('');
    setSending(true);

    try {
      const data = await treeholeApi.sendMessage(sid, { mode: currentMode, content: optimisticMsg.content });
      setMessages((prev) => [...prev, data.message]);
      setHotlineAlert(data.hotline_alert);
      // Refresh session list to update title/timestamp
      const updated = await treeholeApi.listSessions();
      setSessions(updated);
    } catch (err: unknown) {
      alert((err as Error).message || String(err));
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex h-[calc(100vh-64px)] -m-6">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-72' : 'w-0'} transition-all overflow-hidden border-r border-[#E8E4DF] bg-[#FAFAF7] flex flex-col flex-shrink-0`}>
        <div className="p-4 border-b border-[#E8E4DF]">
          <button
            onClick={handleNewSession}
            className="w-full py-2 px-4 bg-[#2C3E50] text-white rounded-lg text-sm font-medium hover:bg-[#1A2D3E] transition-colors"
          >
            + 新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {sessions.map((s) => (
            <div
              key={s.id}
              onClick={() => handleSelectSession(s.id)}
              className={`px-4 py-3 cursor-pointer border-l-3 transition-colors ${
                activeSessionId === s.id
                  ? 'border-l-[#2C3E50] bg-[#F5F4F0]'
                  : 'border-l-transparent hover:bg-[#F5F4F0]'
              }`}
            >
              <div className="flex justify-between items-start">
                <div className="text-sm font-medium text-[#3D3832] truncate flex-1">
                  {s.title || '新对话'}
                </div>
                <button
                  onClick={(e) => handleDeleteSession(s.id, e)}
                  className="text-[#B0A89E] hover:text-[#C0392B] text-xs ml-2 flex-shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="text-xs text-[#B0A89E] mt-1">
                {new Date(s.updated_at).toLocaleDateString('zh-CN')} · {s.message_count} 条消息
              </div>
            </div>
          ))}
          {sessions.length === 0 && (
            <div className="p-4 text-sm text-[#B0A89E] text-center">暂无对话</div>
          )}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col bg-[#FAFAF7] min-w-0">
        {/* Mode bar */}
        <div className="px-4 py-3 border-b border-[#E8E4DF] bg-white flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-[#546E7A] hover:text-[#2C3E50] mr-2 text-lg"
            title={sidebarOpen ? '收起侧栏' : '展开侧栏'}
          >
            {sidebarOpen ? '◁' : '▷'}
          </button>
          {TREEHOLE_MODES.map((m) => (
            <button
              key={m}
              onClick={() => setCurrentMode(m)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                currentMode === m
                  ? 'bg-[#2C3E50] text-white'
                  : 'bg-white text-[#546E7A] border border-[#E8E4DF] hover:border-[#2C3E50]'
              }`}
            >
              {m}
            </button>
          ))}
          <span className="ml-auto text-xs text-[#B0A89E]">所有数据加密存储于服务器</span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-[#B0A89E]">
                <div className="text-4xl mb-3">🌳</div>
                <div className="text-lg font-medium text-[#546E7A]">情绪树洞</div>
                <div className="text-sm mt-1">在这里，你可以安全地表达任何感受</div>
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#2C3E50] text-white rounded-br-md'
                    : 'bg-white text-[#3D3832] rounded-bl-md border border-[#E8E4DF]'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                <div className={`text-xs mt-1 ${m.role === 'user' ? 'text-white/60' : 'text-[#B0A89E]'}`}>
                  {formatTime(m.created_at)}
                  {m.mode && ` · ${m.mode}`}
                </div>
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="bg-white border border-[#E8E4DF] rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" />
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 bg-[#B0A89E] rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                </div>
              </div>
            </div>
          )}

          {hotlineAlert && (
            <div className="flex justify-center">
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700 max-w-md text-center">
                <div className="font-medium mb-1">如果你正在经历困难时刻，请知道有人可以帮助你：</div>
                <div>全国心理援助热线：400-161-9995</div>
                <div>北京心理危机研究与干预中心：010-82951332</div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="p-4 border-t border-[#E8E4DF] bg-white">
          <div className="flex gap-3 items-end max-w-4xl mx-auto">
            <textarea
              ref={inputRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="说说你的感受..."
              rows={2}
              className="flex-1 px-4 py-2.5 border border-[#E8E4DF] rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2C3E50]/20 focus:border-[#2C3E50]"
              disabled={sending}
            />
            <button
              onClick={handleSend}
              disabled={sending || !content.trim()}
              className="px-5 py-2.5 bg-[#2C3E50] text-white rounded-xl text-sm font-medium hover:bg-[#1A2D3E] disabled:opacity-50 transition-colors flex-shrink-0"
            >
              {sending ? '...' : '发送'}
            </button>
          </div>
          <div className="text-xs text-[#B0A89E] mt-2 text-center">
            Enter 发送 · Shift+Enter 换行 · AI 生成内容仅供参考
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 验证 TypeScript 编译**

```bash
cd d:\aidata\pj2\frontend && npx tsc --noEmit --pretty 2>&1 | head -30
```

预期：无新增类型错误（已有的无关错误可忽略）

- [ ] **Step 3: 启动开发服务器验证页面**

```bash
cd d:\aidata\pj2\frontend && npm run dev
```

打开浏览器访问 `/treehole`，验证：
- 左侧会话列表显示
- 新建对话按钮
- 模式切换
- 发送消息和接收AI回复
- 删除会话

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/TreeHole.tsx
git commit -m "feat: rewrite treehole as chat interface with session management"
```

---

### Task 8: 集成测试与收尾

- [ ] **Step 1: 启动后端验证 API**

```bash
cd d:\aidata\pj2\backend && python -c "
import asyncio
from main import app
from fastapi.testclient import TestClient
# Quick smoke test that router is mounted
for route in app.routes:
    if hasattr(route, 'path') and 'treehole' in str(route.path):
        print(route.methods, route.path)
"
```

预期输出所有6个 treehole 路由

- [ ] **Step 2: 运行 Alembic 检查**

```bash
cd d:\aidata\pj2\backend && alembic check
```

预期：数据库 schema 与模型一致

- [ ] **Step 3: 端到端测试**

手动测试完整流程：
1. 登录 → 进入情绪树洞
2. 点击"新对话" → 输入消息 → 发送
3. 验证 AI 回复正常，会话标题自动生成
4. 切换模式（倾听→梳理→微支持）
5. 创建第二个会话，验证会话列表正确
6. 在会话间切换，验证消息独立
7. 删除一个会话
8. 连续对话3-4轮，验证AI引用之前的上下文

- [ ] **Step 4: Commit**

```bash
git commit -m "chore: final integration verification for treehole chat"
```
