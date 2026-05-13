from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db
from routers import students, parents, class_info, events, comments, communication, archive, import_export, activities, mediation, treehole, observations


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="小学班主任AI助手",
    description="一个有记忆、会成长的AI班主任助手",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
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


@app.get("/")
async def root():
    return {"message": "小学班主任AI助手 API", "version": "0.1.0"}
