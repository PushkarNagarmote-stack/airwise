"""Stage 1 tests: health check, config, CORS, error handling, cache, and rate limiting."""

from fastapi import Depends
from fastapi.testclient import TestClient

from app.config import Settings
from app.core.cache import TTLStore
from app.core.errors import StationNotFoundError
from app.core.rate_limit import SlidingWindowRateLimiter, require_rate_limit
from app.main import create_app


class FakeClock:
    """Deterministic monotonic clock for unit testing time windows."""

    def __init__(self, initial: float = 100.0) -> None:
        self.now = initial

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


def test_health_endpoint_returns_ok() -> None:
    app = create_app(Settings())
    client = TestClient(app)

    response = client.get("/api/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "version" in data
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "strict-origin-when-cross-origin"


def test_cors_allows_configured_origin_and_blocks_others() -> None:
    settings = Settings(allowed_origin="https://airwise.example.com, http://localhost:5173")
    app = create_app(settings)
    client = TestClient(app)

    allowed_res = client.get(
        "/api/health",
        headers={"Origin": "https://airwise.example.com"},
    )
    assert allowed_res.status_code == 200
    assert allowed_res.headers.get("access-control-allow-origin") == "https://airwise.example.com"

    disallowed_res = client.get(
        "/api/health",
        headers={"Origin": "https://evil.example.com"},
    )
    assert disallowed_res.status_code == 200
    assert "access-control-allow-origin" not in disallowed_res.headers


def test_settings_allowed_origins_fallback_when_blank() -> None:
    settings = Settings(allowed_origin="   ")
    assert settings.allowed_origins == ["http://localhost:5173"]


def test_sliding_window_rate_limiter_enforces_and_resets() -> None:
    clock = FakeClock(initial=1000.0)
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60, clock=clock)

    assert limiter.check("1.2.3.4") == (True, 0)
    clock.advance(10.0)
    assert limiter.check("1.2.3.4") == (True, 0)

    allowed, retry_after = limiter.check("1.2.3.4")
    assert allowed is False
    assert retry_after == 50

    # Different IP has an independent bucket.
    assert limiter.check("5.6.7.8") == (True, 0)

    # Once first request expires after 60s, a new slot opens.
    clock.advance(51.0)
    assert limiter.check("1.2.3.4") == (True, 0)


def test_rate_limit_dependency_returns_429_with_retry_after() -> None:
    app = create_app(Settings(rate_limit_per_minute=2))

    @app.get("/api/test-limited", dependencies=[Depends(require_rate_limit)])
    async def limited_route() -> dict[str, bool]:
        return {"ok": True}

    client = TestClient(app)
    headers = {"X-Forwarded-For": "203.0.113.10, 10.0.0.1"}

    assert client.get("/api/test-limited", headers=headers).status_code == 200
    assert client.get("/api/test-limited", headers=headers).status_code == 200

    blocked = client.get("/api/test-limited", headers=headers)
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) >= 1
    assert blocked.json() == {
        "error": "rate_limited",
        "detail": "Too many requests, try again in a minute.",
    }


def test_error_handlers_map_domain_and_unexpected_errors() -> None:
    app = create_app(Settings())

    @app.get("/api/test-no-station")
    async def no_station_route() -> None:
        raise StationNotFoundError()

    @app.get("/api/test-crash")
    async def crash_route() -> None:
        raise RuntimeError("sensitive internal trace")

    client = TestClient(app, raise_server_exceptions=False)

    not_found = client.get("/api/test-no-station")
    assert not_found.status_code == 404
    assert not_found.json()["error"] == "no_station"

    crash = client.get("/api/test-crash")
    assert crash.status_code == 500
    assert crash.json() == {
        "error": "internal_error",
        "detail": "Something went wrong on our side. Please try again.",
    }
    assert "sensitive internal trace" not in crash.text


def test_ttl_store_stores_and_retrieves_values() -> None:
    store: TTLStore[str] = TTLStore(maxsize=4, ttl_seconds=60)
    assert store.get("missing") is None

    store.set("delhi", "reading")
    assert store.get("delhi") == "reading"
    assert len(store) == 1

    store.clear()
    assert store.get("delhi") is None
    assert len(store) == 0
