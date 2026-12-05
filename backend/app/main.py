"""FastAPI application entrypoint for Clash of Clans AI War Room."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.deps import get_repository
from app.api.routes import battle, health, layouts, player, village, ws
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.core.remote_guard import RemoteGuard
from app.services.battle_service import ensure_sample_base_image


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite repository and sample assets on startup."""
    settings = get_settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    ensure_sample_base_image(settings.samples_dir)
    repo = get_repository()
    repo.get_or_seed_village_profile("default")
    yield


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        # only what the website, phone app and bubble send
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-War-Room-Key"],
    )

    application.add_middleware(RemoteGuard)  # added last = runs first: no key, no access from outside the laptop
    register_exception_handlers(application)

    application.include_router(health.router)
    application.include_router(battle.router)
    application.include_router(village.router)
    application.include_router(player.router)
    application.include_router(ws.router)
    application.include_router(layouts.router)

    return application


app = create_app()
