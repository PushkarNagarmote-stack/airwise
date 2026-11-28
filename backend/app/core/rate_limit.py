"""In-memory per-IP sliding-window rate limiter."""

import math
import time
from collections import defaultdict, deque
from collections.abc import Callable
from threading import Lock

from fastapi import Request

from app.core.errors import RateLimitError


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window rate limiter keyed by client identifier."""

    def __init__(
        self,
        max_requests: int = 20,
        window_seconds: int = 60,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if max_requests < 1:
            raise ValueError("max_requests must be at least 1")
        if window_seconds < 1:
            raise ValueError("window_seconds must be at least 1")
        self._max_requests = max_requests
        self._window_seconds = window_seconds
        self._clock = clock
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> tuple[bool, int]:
        """Record a hit if allowed.

        Returns `(allowed, retry_after_seconds)`.
        """
        now = self._clock()
        cutoff = now - self._window_seconds

        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self._max_requests:
                retry_after = max(1, math.ceil(bucket[0] + self._window_seconds - now))
                return False, retry_after

            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        with self._lock:
            self._hits.clear()


def get_client_ip(request: Request) -> str:
    """Extract client IP, preferring the first X-Forwarded-For entry for proxy setups."""
    forwarded_for = request.headers.get("x-forwarded-for", "").strip()
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client is not None and request.client.host:
        return request.client.host
    return "unknown"


def create_rate_limit_dependency(
    limiter: SlidingWindowRateLimiter,
) -> Callable[[Request], None]:
    """Build a FastAPI dependency that enforces the provided rate limiter."""

    def enforce_rate_limit(request: Request) -> None:
        client_ip = get_client_ip(request)
        allowed, retry_after = limiter.check(client_ip)
        if not allowed:
            raise RateLimitError(retry_after_seconds=retry_after)

    return enforce_rate_limit


def require_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing the app-level sliding-window rate limiter."""
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_ip = get_client_ip(request)
    allowed, retry_after = limiter.check(client_ip)
    if not allowed:
        raise RateLimitError(retry_after_seconds=retry_after)
