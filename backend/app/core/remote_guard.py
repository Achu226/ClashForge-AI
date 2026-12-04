"""Remote access guard: a request from another device or through the internet tunnel must carry the War Room key.

The laptop itself (the website, the phone over USB via adb reverse) needs no key. The tunnel connects from the
laptop too, so a request is "remote" when it carries a proxy header (Cloudflare adds them; callers cannot strip them).
"""

import hmac

from app.core.config import get_settings

LOOPBACK = {"127.0.0.1", "::1", "localhost", "testclient"}  # "testclient" = FastAPI's TestClient
PROXY_HEADERS = (b"cf-connecting-ip", b"cf-ray", b"x-forwarded-for")
KEY_HEADER = b"x-war-room-key"


def is_remote(scope: dict) -> bool:
    headers = dict(scope.get("headers") or [])
    client = (scope.get("client") or ("", 0))[0]
    return client not in LOOPBACK or any(h in headers for h in PROXY_HEADERS)


class RemoteGuard:
    """ASGI middleware (plain, so WebSockets are covered too)."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] in ("http", "websocket") and is_remote(scope):
            key = get_settings().war_room_api_key  # no key set: remote access stays off
            given = dict(scope["headers"]).get(KEY_HEADER, b"").decode(errors="ignore")
            if key is None or not hmac.compare_digest(given, key.get_secret_value()):
                if scope["type"] == "websocket":
                    await send({"type": "websocket.close", "code": 4401})
                    return
                await send({"type": "http.response.start", "status": 401,
                            "headers": [(b"content-type", b"application/json")]})
                await send({"type": "http.response.body",
                            "body": b'{"detail":"War Room key missing or wrong. Pair the phone over USB once."}'})
                return
        await self.app(scope, receive, send)
