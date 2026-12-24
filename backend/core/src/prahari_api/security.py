"""Security middleware: body size limit, JSON content-type guard, rate limit, redacted errors."""

from __future__ import annotations

from collections import deque
import threading
import time
import uuid

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


def redacted_error(status_code: int, code: str, request_id: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error_code": code, "request_id": request_id},
    )


class SlidingWindowRateLimiter:
    def __init__(self, max_per_minute: int) -> None:
        self._max = max_per_minute
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - 60.0
        with self._lock:
            q = self._hits.setdefault(key, deque())
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= self._max:
                return False
            q.append(now)
            return True


class SecurityGuardMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, max_body_bytes: int, rate_limiter: SlidingWindowRateLimiter) -> None:
        super().__init__(app)
        self._max_body_bytes = max_body_bytes
        self._rate_limiter = rate_limiter

    async def dispatch(self, request: Request, call_next):
        request_id = uuid.uuid4().hex[:12]
        request.state.request_id = request_id

        caller_key = request.headers.get("authorization") or (request.client.host if request.client else "unknown")
        if not self._rate_limiter.allow(caller_key):
            return redacted_error(429, "rate_limited", request_id)

        if request.method in ("POST", "PUT", "PATCH"):
            ctype = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
            if ctype != "application/json":
                return redacted_error(415, "unsupported_media_type", request_id)

            cl_header = request.headers.get("content-length")
            if cl_header is not None:
                try:
                    if int(cl_header) > self._max_body_bytes:
                        return redacted_error(413, "payload_too_large", request_id)
                except ValueError:
                    return redacted_error(400, "invalid_content_length", request_id)

            body = await request.body()
            if len(body) > self._max_body_bytes:
                return redacted_error(413, "payload_too_large", request_id)

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response
