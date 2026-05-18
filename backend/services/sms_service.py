"""SMS verification code service. Provider-agnostic interface."""

import os
import random
import logging
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from config import SMS_PROVIDER

logger = logging.getLogger(__name__)

LOG_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), "sms_codes.log")


class SmsProvider(ABC):
    @abstractmethod
    async def send(self, phone: str, code: str) -> bool:
        ...


class ConsoleSmsProvider(SmsProvider):
    async def send(self, phone: str, code: str) -> bool:
        logger.info(f"[SMS] To: {phone} | Code: {code}")
        banner = (
            f"\n{'='*50}\n"
            f"  [DEV] SMS Code\n"
            f"  Phone: {phone}\n"
            f"  Code:  {code}\n"
            f"{'='*50}\n"
        )
        try:
            print(banner)
        except UnicodeEncodeError:
            print(banner.encode('ascii', errors='replace').decode('ascii'))
        # Also write to log file for easy access
        try:
            with open(LOG_FILE, "a", encoding="utf-8") as f:
                f.write(f"{datetime.utcnow().isoformat()} | Phone: {phone} | Code: {code}\n")
        except Exception:
            pass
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
