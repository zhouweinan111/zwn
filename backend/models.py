import uuid
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Boolean, Date, Index
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from database import Base


class Semester(Base):
    __tablename__ = "semesters"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    name = Column(String(100), nullable=False)  # e.g., "2026年春季学期"
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    is_active = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    name = Column(String(50), nullable=False)  # 学生姓名，与 user_id 联合唯一（见迁移 44a445741e51）
    gender = Column(String(10), default="")
    role = Column(String(50), default="")
    character_tags = Column(JSON, default=list)
    interests = Column(JSON, default=list)
    learning_profile = Column(JSON, default=dict)
    social_tags = Column(JSON, default=list)
    behavior_notes = Column(Text, default="")
    special_needs = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    parents = relationship("Parent", back_populates="student", cascade="all, delete-orphan")


class Parent(Base):
    __tablename__ = "parents"
    __table_args__ = (
        Index("ix_parents_student_id", "student_id"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    name = Column(String(30), default="")
    relation_type = Column(String(50), default="")
    education_style = Column(String(50), default="")
    communication_notes = Column(Text, default="")
    availability = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    student = relationship("Student", back_populates="parents")


class ClassInfo(Base):
    __tablename__ = "class_info"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    grade = Column(Integer, nullable=False)
    student_count = Column(Integer, default=0)
    class_name = Column(String(100), default="")
    class_style_keywords = Column(JSON, default=list)
    development_goals = Column(Text, default="")
    resources = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        Index("ix_events_student_id", "student_id"),
        Index("ix_events_semester_id", "semester_id"),
        Index("ix_events_semester_nature", "semester_id", "event_nature"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    semester_id = Column(Integer, ForeignKey("semesters.id"), nullable=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=True)
    parent_id = Column(Integer, ForeignKey("parents.id"), nullable=True)
    event_type = Column(String(50), nullable=False)
    event_nature = Column(String(50), nullable=False)
    description = Column(Text, default="")
    severity = Column(String(20), default="")
    related_student_ids = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)


class CommentHistory(Base):
    __tablename__ = "comments_history"
    __table_args__ = (
        Index("ix_comments_history_student_id", "student_id"),
        Index("ix_comments_history_semester_id", "semester_id"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    semester_id = Column(Integer, ForeignKey("semesters.id"), nullable=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    content = Column(Text, default="")
    style = Column(String(50), default="")
    generated_at = Column(DateTime, default=datetime.utcnow)
    starred = Column(Boolean, default=False)


class CommunicationLog(Base):
    __tablename__ = "communication_log"
    __table_args__ = (
        Index("ix_communication_log_student_id", "student_id"),
        Index("ix_communication_log_parent_id", "parent_id"),
        Index("ix_communication_log_semester_id", "semester_id"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    semester_id = Column(Integer, ForeignKey("semesters.id"), nullable=True)
    parent_id = Column(Integer, ForeignKey("parents.id"), nullable=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=True)
    incoming_message = Column(Text, default="")
    message_type = Column(String(50), default="")
    reply_strategies = Column(JSON, default=list)
    selected_reply = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    starred = Column(Boolean, default=False)


class ActivityPlan(Base):
    __tablename__ = "activity_plans"
    __table_args__ = (
        Index("ix_activity_plans_semester_id", "semester_id"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    semester_id = Column(Integer, ForeignKey("semesters.id"), nullable=True)
    activity_type = Column(String(50), nullable=False)
    topic = Column(String(200), default="")
    plan = Column(Text, default="")
    generated_at = Column(DateTime, default=datetime.utcnow)
    starred = Column(Boolean, default=False)


class KnowledgeEntry(Base):
    __tablename__ = "knowledge_entries"
    __table_args__ = (
        Index("ix_knowledge_entries_category", "category"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    category = Column(String(50), nullable=False, default="")  # "parent_type" or "common_scenario"
    entry_key = Column(String(100), default="")
    field_1 = Column(Text, default="")  # description or scenario
    field_2 = Column(Text, default="")  # tips or principle
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone = Column(String(11), unique=True, nullable=False, index=True)
    hashed_password = Column(String(128), nullable=True)  # bcrypt hash, nullable for migration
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
