from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


# --- Student ---
class StudentCreate(BaseModel):
    name: str
    gender: str = ""
    role: str = ""
    character_tags: list[str] = []
    interests: list[str] = []
    learning_profile: dict = {}
    social_tags: list[str] = []
    behavior_notes: str = ""
    special_needs: str = ""


class StudentUpdate(BaseModel):
    gender: Optional[str] = None
    role: Optional[str] = None
    character_tags: Optional[list[str]] = None
    interests: Optional[list[str]] = None
    learning_profile: Optional[dict] = None
    social_tags: Optional[list[str]] = None
    behavior_notes: Optional[str] = None
    special_needs: Optional[str] = None


class StudentOut(BaseModel):
    id: int
    name: str
    gender: str
    role: str
    character_tags: list
    interests: list
    learning_profile: dict
    social_tags: list
    behavior_notes: str
    special_needs: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# --- Parent ---
class ParentCreate(BaseModel):
    student_id: int
    name: str = ""  # 姓名+关系，如"张三妈妈"
    relation_type: str = ""
    education_style: str = ""
    communication_notes: str = ""
    availability: list[str] = []


class ParentUpdate(BaseModel):
    name: Optional[str] = None
    relation_type: Optional[str] = None
    education_style: Optional[str] = None
    communication_notes: Optional[str] = None
    availability: Optional[list[str]] = None


class ParentOut(BaseModel):
    id: int
    student_id: int
    name: str
    relation_type: str
    education_style: str
    communication_notes: str
    availability: list
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ParentWithStudentOut(ParentOut):
    student_name: str = ""


# --- ClassInfo ---
class ClassInfoCreate(BaseModel):
    grade: int
    student_count: int = 0
    class_name: str = ""
    class_style_keywords: list[str] = []
    development_goals: str = ""
    resources: str = ""


class ClassInfoUpdate(BaseModel):
    grade: Optional[int] = None
    student_count: Optional[int] = None
    class_name: Optional[str] = None
    class_style_keywords: Optional[list[str]] = None
    development_goals: Optional[str] = None
    resources: Optional[str] = None


class ClassInfoOut(BaseModel):
    id: int
    grade: int
    student_count: int
    class_name: str
    class_style_keywords: list
    development_goals: str
    resources: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# --- Event ---
class EventCreate(BaseModel):
    student_id: Optional[int] = None
    parent_id: Optional[int] = None
    event_type: str
    event_nature: str  # ✨亮点 / ⚠️需关注 / 📝日常 / 📞家长沟通 / ⚖️纠纷调解 / 📋纪律管理
    description: str = ""
    severity: str = ""
    related_student_ids: list[int] = []


class EventOut(BaseModel):
    id: int
    student_id: Optional[int]
    parent_id: Optional[int]
    event_type: str
    event_nature: str
    description: str
    severity: str
    related_student_ids: list
    created_at: datetime

    model_config = {"from_attributes": True}


# --- AI generation requests ---
class CommentRequest(BaseModel):
    student_id: int
    style: str = "温暖鼓励型"
    custom_instruction: Optional[str] = None


class BatchCommentRequest(BaseModel):
    student_ids: list[int]
    style: str = "温暖鼓励型"


class CommunicationRequest(BaseModel):
    parent_id: Optional[int] = None
    student_id: Optional[int] = None
    incoming_message: str
    context_notes: Optional[str] = None


class ActiveCommunicationRequest(BaseModel):
    student_id: int
    parent_id: Optional[int] = None
    message_type: str  # 报喜型 / 提醒型 / 邀请型
    topic: str = ""
    custom_notes: Optional[str] = None


# --- Activity Design ---
class ActivityRequest(BaseModel):
    activity_type: str  # 班会 / 家长会 / 节日活动 / 运动会 / 社会实践 / 德育活动
    topic: str = ""
    custom_notes: Optional[str] = None


class ActivityPlan(BaseModel):
    activity_type: str
    topic: str
    plan: str  # full markdown plan text


# --- Mediation & Discipline ---
class MediationRequest(BaseModel):
    step: int  # 1-5
    involved_student_ids: list[int]
    dispute_type: str = ""  # 文具/物品争执、游戏规则分歧、言语冲突、肢体冲突、排挤孤立、其他
    severity: str = ""  # 轻微、一般、较重、严重
    description: str = ""
    witness_student_ids: list[int] = []
    is_first_time: bool = True
    occurred_during: str = ""  # 课堂、课间
    previous_step_data: Optional[dict] = None  # carries data from previous steps

class MediationResponse(BaseModel):
    step: int
    step_name: str
    guidance: str
    suggested_actions: list[str] = []
    template_text: Optional[str] = None  # printable agreement, parent notification, etc.

class DisciplineRequest(BaseModel):
    student_id: int
    behavior_type: str = ""  # 课堂纪律、课间安全、作业相关、人际行为、破坏公物
    description: str = ""
    frequency: str = "首次"  # 首次、偶发、频发
    severity: str = ""  # 轻微、一般、较重、严重

class DisciplineResponse(BaseModel):
    allowed_measures: list[str]  # 可为清单
    forbidden_measures: list[str]  # 不可为红线
    educational_supplements: list[str]  # 教育配套措施
    behavior_plan: Optional[str] = None  # 行为改进计划
    parent_notification: Optional[str] = None  # 家长通报文本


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


# --- Psychological Observation ---
class ObservationRequest(BaseModel):
    student_id: int
    observation_type: str = ""  # 行为观察 / 情绪观察 / 社交观察 / 学习状态 / 其他
    description: str = ""


class ObservationAnalysis(BaseModel):
    student_id: int
    student_pinyin: str
    concern_events_count: int
    concern_events: list[dict]
    pattern_summary: str = ""
    talk_strategies: str = ""
    warning_level: str = ""  # 正常 / 关注 / 重点关注


# --- Knowledge Base ---
class KnowledgeEntryCreate(BaseModel):
    category: str  # "parent_type" or "common_scenario"
    entry_key: str = ""
    field_1: str = ""
    field_2: str = ""


class KnowledgeEntryUpdate(BaseModel):
    entry_key: Optional[str] = None
    field_1: Optional[str] = None
    field_2: Optional[str] = None
    sort_order: Optional[int] = None


class KnowledgeEntryOut(BaseModel):
    id: int
    category: str
    entry_key: str
    field_1: str
    field_2: str
    sort_order: int
    created_at: datetime

    model_config = {"from_attributes": True}

# ── Auth schemas ──

class LoginRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11)
    password: str = Field(..., min_length=6, max_length=128)

class RegisterRequest(BaseModel):
    phone: str = Field(..., min_length=11, max_length=11)
    password: str = Field(..., min_length=6, max_length=128)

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
