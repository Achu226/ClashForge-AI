"""Phone away from USB: requests through the internet tunnel need the War Room key; the laptop itself does not."""

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings

TUNNEL = {"cf-connecting-ip": "203.0.113.7"}  # Cloudflare adds this to every request it forwards


def test_tunnel_needs_the_key_and_never_gets_it(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    assert client.get("/health").status_code == 200  # on the laptop: open
    assert client.get("/health", headers=TUNNEL).status_code == 401  # no key set: remote access is off

    monkeypatch.setenv("WAR_ROOM_API_KEY", "k" * 40)
    monkeypatch.setenv("WAR_ROOM_RELAY_TOPIC", "clashforge-test")
    get_settings.cache_clear()
    assert client.get("/health", headers=TUNNEL).status_code == 401
    assert client.get("/health", headers=TUNNEL | {"x-war-room-key": "wrong"}).status_code == 401
    assert client.get("/health", headers=TUNNEL | {"x-war-room-key": "k" * 40}).status_code == 200

    pair = client.get("/api/v1/connect").json()  # phone on USB: gets the key and relay topic
    assert pair["key"] == "k" * 40 and pair["relay_topic"] == "clashforge-test"
    # over the tunnel the key is never handed out, even to a caller that has it
    assert client.get("/api/v1/connect", headers=TUNNEL | {"x-war-room-key": "k" * 40}).status_code == 403
    with pytest.raises(Exception):
        with client.websocket_connect("/ws/live", headers=TUNNEL):
            pass


def test_cors_allows_only_the_headers_the_apps_send(client: TestClient) -> None:
    origin = get_settings().cors_origins[0]
    ask = {"origin": origin, "access-control-request-method": "POST"}
    ok = client.options("/api/v1/battle/upload", headers=ask | {"access-control-request-headers": "authorization"})
    assert ok.status_code == 200 and ok.headers["access-control-allow-origin"] == origin
    assert client.options("/api/v1/battle/upload", headers=ask | {"access-control-request-headers": "x-evil"}).status_code == 400
    bad = {"origin": "https://evil.example", "access-control-request-method": "GET"}
    assert client.options("/health", headers=bad).status_code == 400
