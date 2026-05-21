"""Global middleware: rate limiting and request-id injection."""

import uuid
import time
from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
import logging

logger = logging.getLogger("middleware")

# Global rate limiter — default 100 req/min per IP, override per-route
limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Inject X-Request-ID into every request and response."""

    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4())[:8])
        request.state.request_id = request_id
        start = time.monotonic()

        response: Response = await call_next(request)

        response.headers["X-Request-ID"] = request_id
        elapsed_ms = int((time.monotonic() - start) * 1000)
        logger.info(
            "%s %s %s %dms",
            request.method,
            request.url.path,
            request_id,
            elapsed_ms,
        )
        return response
