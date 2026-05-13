from fastapi import APIRouter
from schemas import TreeHoleRequest
from services.ai_service import generate_tree_hole_reply

router = APIRouter(prefix="/api/treehole", tags=["treehole"])


@router.post("/")
async def tree_hole(data: TreeHoleRequest):
    """Safe emotional outlet for teachers — 3 modes: 倾听/梳理/微支持."""
    if data.mode not in ("倾听", "梳理", "微支持"):
        data.mode = "倾听"

    result = await generate_tree_hole_reply(
        mode=data.mode,
        content=data.content,
    )
    return result
