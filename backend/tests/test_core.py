"""Unit tests for core caching, rate limiting, and structured error utilities."""

from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.core.cache import TTLStore
from app.core.errors import (
    AirWiseError,
    RateLimitError,
    StationNotFoundError,
    UpstreamServiceError,
    register_exception_handlers,
)
from app.core.rate_limit import SlidingWindowRateLimiter, get_client_ip


def test_ttl_store_get_set_len_and_clear() -> None:
    """TTLStore stores, retrieves, counts, and clears entries safely."""
    store: TTLStore[str] = TTLStore(maxsize=2, ttl_seconds=60)
    assert len(store) == 0
    assert store.get("missing") is None

    store.set("a", "alpha")
    store.set("b", "beta")
    assert len(store) == 2
    assert store.get("a") == "alpha"

    store.set("c", "gamma")
    assert len(store) == 2

    store.clear()
    assert len(store) == 0


def test_rate_limiter_enforces_window_and_resets() -> None:
    """SlidingWindowRateLimiter blocks above threshold and recovers after window."""
    now = 100.0
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=10, clock=lambda: now)

    allowed1, retry1 = limiter.check("1.2.3.4")
    allowed2, retry2 = limiter.check("1.2.3.4")
    allowed3, retry3 = limiter.check("1.2.3.4")

    assert allowed1 is True and retry1 == 0
    assert allowed2 is True and retry2 == 0
    assert allowed3 is False and retry3 >= 1

    now = 111.0
    allowed4, retry4 = limiter.check("1.2.3.4")
    assert allowed4 is True and retry4 == 0

    limiter.reset()
    allowed5, _ = limiter.check("1.2.3.4")
    assert allowed5 is True


def test_get_client_ip_prefers_forwarded_for() -> None:
    """get_client_ip extracts the first X-Forwarded-For IP when present."""
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": [(b"x-forwarded-for", b"203.0.113.5, 10.0.0.1")],
        "client": ("127.0.0.1", 12345),
    }
    request = Request(scope)
    assert get_client_ip(request) == "203.0.113.5"

    scope_no_xff = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": [],
        "client": ("192.0.2.10", 12345),
    }
    assert get_client_ip(Request(scope_no_xff)) == "192.0.2.10"


def test_error_classes_and_exception_handlers() -> None:
    """Structured exceptions map to expected HTTP status codes and JSON payloads."""
    assert RateLimitError(retry_after_seconds=0).headers == {"Retry-After": "1"}
    assert StationNotFoundError().status_code == 404
    assert UpstreamServiceError().status_code == 502

    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/custom-error")
    async def custom_error() -> None:
        raise AirWiseError("bad input", status_code=400, error_code="bad_input")

    client = TestClient(app)
    resp = client.get("/custom-error")
    assert resp.status_code == 400
    assert resp.json() == {"error": "bad_input", "detail": "bad input"}
