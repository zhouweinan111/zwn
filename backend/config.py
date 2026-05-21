import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/class_ai")
SYNC_DATABASE_URL = os.getenv("SYNC_DATABASE_URL", DATABASE_URL.replace("+asyncpg", "+psycopg2"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173")
ZHIPU_API_KEY = os.getenv("ZHIPU_API_KEY", "")
AI_MODEL = os.getenv("AI_MODEL", "glm-4-flash")
ZHIPU_BASE_URL = "https://open.bigmodel.cn/api/paas/v4/"
AUTH_TOKEN = os.getenv("AUTH_TOKEN", "")

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET 环境变量未设置，请设置一个至少32字符的随机密钥")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

# SMS provider: "console" (dev) or "aliyun" / "tencent"
SMS_PROVIDER = os.getenv("SMS_PROVIDER", "console")

# Redis / task queue (optional — concurrent mode used when unavailable)
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
REDIS_AVAILABLE = os.getenv("REDIS_URL") is not None  # explicit opt-in for production
