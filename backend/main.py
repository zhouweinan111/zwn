import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from database import init_db
from config import CORS_ORIGINS
from middleware import limiter, RequestIDMiddleware
from logging_config import setup_logging
from routers import students, parents, class_info, events, comments, communication, archive, import_export, activities, mediation, treehole, observations, semesters, auth, admin

_log_json = os.getenv("LOG_JSON", "").lower() in ("1", "true", "yes")
logger = setup_logging(json_output=_log_json)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield
    from services.queue_service import close_redis
    await close_redis()


app = FastAPI(
    title="瀛怀朝夕 — 班主任AI助手",
    description="瀛怀纳山海，朝夕伴师行 — 一个有记忆、会成长的AI班主任助手",
    version="0.2.0",
    lifespan=lifespan,
)

# Rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Request-ID middleware (must be added before other middleware for correct timing)
app.add_middleware(RequestIDMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(students.router)
app.include_router(parents.router)
app.include_router(class_info.router)
app.include_router(events.router)
app.include_router(comments.router)
app.include_router(communication.router)
app.include_router(archive.router)
app.include_router(import_export.router)
app.include_router(activities.router)
app.include_router(mediation.router)
app.include_router(treehole.router)
app.include_router(observations.router)
app.include_router(semesters.router)
app.include_router(auth.router)
app.include_router(admin.router)


@app.get("/")
async def root():
    return {"message": "小学班主任AI助手 API", "version": "0.2.0"}


@app.get("/health")
async def health(request: Request):
    """Health check endpoint for load balancers and monitoring."""
    return {
        "status": "ok",
        "version": "0.2.0",
        "request_id": getattr(request.state, "request_id", ""),
    }


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception: %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "服务器内部错误", "request_id": getattr(request.state, "request_id", "")},
    )
