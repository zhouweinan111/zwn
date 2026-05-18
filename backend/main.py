from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db
from config import CORS_ORIGINS
from routers import students, parents, class_info, events, comments, communication, archive, import_export, activities, mediation, treehole, observations, semesters, auth, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="瀛怀朝夕 — 班主任AI助手",
    description="瀛怀纳山海，朝夕伴师行 — 一个有记忆、会成长的AI班主任助手",
    version="0.1.0",
    lifespan=lifespan,
)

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
    return {"message": "小学班主任AI助手 API", "version": "0.1.0"}
