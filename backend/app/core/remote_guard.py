"""Remote access guard: a request from another device or through the internet tunnel must carry the War Room key.

The laptop itself (the website, the phone over USB via adb reverse) needs no key. The tunnel connects from the
laptop too, so a request is "remote" when it carries a proxy header (Cloudflare adds them; callers cannot strip them).
"""

import asyncio
import hmac
import json

import jwt

from app.core.auth import current_user, verify_firebase_token
from app.core.config import get_settings

LOOPBACK = {"127.0.0.1", "::1", "localhost", "testclient"}  # "testclient" = FastAPI's TestClient
PROXY_HEADERS = (b"cf-connecting-ip", b"cf-ray", b"x-forwarded-for")
KEY_HEADER = b"x-war-room-key"
OPEN_PATHS = {"/health"}  # the phone's "is the laptop there?" check, before it knows who is signed in


async def _deny(scope, send, status: int, detail: str) -> None:
    if scope["type"] == "websocket":
        await send({"type": "websocket.close", "code": 4000 + status})
        return
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json")]})
    await send({"type": "http.response.body", "body": json.dumps({"detail": detail}).encode()})


def is_remote(scope: dict) -> bool:
    headers = dict(scope.get("headers") or [])
    client = (scope.get("client") or ("", 0))[0]
    return client not in LOOPBACK or any(h in headers for h in PROXY_HEADERS)


class RemoteGuard:
    """ASGI middleware (plain, so WebSockets are covered too)."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] not in ("http", "websocket"):
            return await self.app(scope, receive, send)
        settings, headers = get_settings(), dict(scope["headers"])
        remote = is_remote(scope)
        if remote:
            key = settings.war_room_api_key  # no key set: remote access stays off
            given = headers.get(KEY_HEADER, b"").decode(errors="ignore")
            if key is None or not hmac.compare_digest(given, key.get_secret_value()):
                return await _deny(scope, send, 401, "War Room key missing or wrong. Pair the phone over USB once.")
        user = None
        project = settings.firebase_project_id
        token = headers.get(b"authorization", b"").decode(errors="ignore").removeprefix("Bearer ").strip()
        if project and token:
            try:
                claims = await asyncio.to_thread(verify_firebase_token, token, project)
            except (jwt.InvalidTokenError, jwt.PyJWKClientError):
                return await _deny(scope, send, 401, "Login expired or invalid: sign in again in the app.")
            from app.api.deps import get_repository  # here: deps imports the services, which import this module's package
            await asyncio.to_thread(get_repository().ensure_user, claims)
            user = claims["sub"]
        elif project and remote and scope["path"] not in OPEN_PATHS:
            return await _deny(scope, send, 401, "Sign in with Google in the ClashForge app.")
        reset = current_user.set(user) if user else None
        try:
            await self.app(scope, receive, send)
        finally:
            if reset:
                current_user.reset(reset)
