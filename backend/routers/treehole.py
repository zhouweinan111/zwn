import asyncio
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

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
