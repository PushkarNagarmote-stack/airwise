"""FastAPI application entrypoint for AirWise."""

import logging
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.rate_limit import SlidingWindowRateLimiter
from app.routers.air import router as air_router
from app.routers.chat import router as chat_router
from app.routers.health import router as health_router
from app.routers.plan import router as plan_router
from app.services.air_client import AirQualityService
from app.services.gemini import GeminiAdvisor

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    resolved_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
        logger.info(
            "%s v%s started. Gemini model: %s. CORS origins: %s.",
            resolved_settings.app_name,
            resolved_settings.app_version,
            resolved_settings.gemini_model,
            resolved_settings.allowed_origins,
        )
        yield
        logger.info("%s shutting down.", resolved_settings.app_name)

    application = FastAPI(
        title=resolved_settings.app_name,
        version=resolved_settings.app_version,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    # Restrict CORS to configured frontend origin(s) without wildcard credentials.
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @application.middleware("http")
    async def add_security_headers(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        """Attach baseline HTTP security headers to all API responses."""
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=()")
        return response

    application.state.settings = resolved_settings
    application.state.rate_limiter = SlidingWindowRateLimiter(
        max_requests=resolved_settings.rate_limit_per_minute,
        window_seconds=60,
    )
    application.state.air_service = AirQualityService(resolved_settings)
    application.state.gemini_advisor = GeminiAdvisor(resolved_settings)

    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(air_router)
    application.include_router(plan_router)
    application.include_router(chat_router)

    return application


app = create_app()
