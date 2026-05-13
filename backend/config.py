import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./class_ai.db")
ZHIPU_API_KEY = os.getenv("ZHIPU_API_KEY", "")
AI_MODEL = os.getenv("AI_MODEL", "glm-4-flash")
ZHIPU_BASE_URL = "https://open.bigmodel.cn/api/paas/v4/"
AUTH_TOKEN = os.getenv("AUTH_TOKEN", "")
