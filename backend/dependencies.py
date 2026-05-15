from fastapi import Query


async def pagination(
    page: int = Query(1, ge=1, description="页码，从1开始"),
    page_size: int = Query(50, ge=1, le=200, description="每页条数，最大200"),
) -> dict:
    """通用分页依赖。返回 limit/offset/page/page_size 字典。"""
    offset = (page - 1) * page_size
    return {"limit": page_size, "offset": offset, "page": page, "page_size": page_size}
