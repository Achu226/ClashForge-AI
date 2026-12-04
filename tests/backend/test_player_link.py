"""Account link: the backend proxies the official Clash of Clans API (faked here) and summarizes the player."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api.routes import player as player_route
from app.core.config import get_settings

PLAYER = {
    "tag": "#2PP", "name": "kavi", "townHallLevel": 17, "expLevel": 192, "trophies": 5412, "bestTrophies": 5630,
    "warStars": 1500, "role": "coLeader", "leagueTier": {"name": "P.E.K.K.A League 23"}, "clan": {"tag": "#CLAN", "name": "Dragons"},
    "heroes": [{"name": "Archer Queen", "level": 90, "maxLevel": 105, "village": "home"},
               {"name": "Barbarian King", "level": 100, "maxLevel": 105, "village": "home"},
               {"name": "Battle Machine", "level": 30, "maxLevel": 35, "village": "builderBase"}],
    "troops": [{"name": "Barbarian", "level": 12, "maxLevel": 12, "village": "home"},
               {"name": "Super Barbarian", "level": 12, "maxLevel": 12, "village": "home"},
               {"name": "Dragon", "level": 9, "maxLevel": 12, "village": "home"},
               {"name": "Unicorn", "level": 5, "maxLevel": 10, "village": "home"},
               {"name": "Wall Wrecker", "level": 5, "maxLevel": 5, "village": "home"}],
    "spells": [{"name": "Rage Spell", "level": 6, "maxLevel": 6, "village": "home"}],
    "heroEquipment": [{"name": "Giant Gauntlet", "level": 18, "maxLevel": 27, "village": "home"}],
}
WAR = {"state": "inWar", "attacksPerMember": 2, "teamSize": 15, "endTime": "29990101T000000.000Z",
       "clan": {"members": [{"tag": "#2PP", "attacks": [{"stars": 3, "destructionPercentage": 100, "defenderTag": "#E1"}]}]},
       "opponent": {"name": "Rivals", "members": [{"tag": "#E1", "name": "enemy one", "townhallLevel": 16}]}}


@pytest.fixture()
def coc_api(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        path = request.url.raw_path.decode()
        if path.endswith("/players/%232PP"):
            return httpx.Response(200, json=PLAYER)
        if path.endswith("/clans/%23CLAN/currentwar"):
            return httpx.Response(200, json=WAR)
        if path.endswith("/players/%23BADIP"):
            return httpx.Response(403, json={"reason": "accessDenied.invalidIp"})
        return httpx.Response(404, json={"reason": "notFound"})

    monkeypatch.setenv("COC_API_TOKEN", "test-token")
    get_settings.cache_clear()
    monkeypatch.setattr(player_route, "transport", httpx.MockTransport(handler))
    yield calls
    get_settings.cache_clear()


def test_player_summary(client: TestClient, coc_api) -> None:
    r = client.get("/api/v1/player/2pp")  # lower case, no # : still the same player
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "kavi" and body["town_hall"] == 17 and body["role"] == "Co-Leader"
    assert body["league"] == "P.E.K.K.A League 23"
    g = body["groups"]
    assert [h["name"] for h in g["heroes"]["items"]] == ["Archer Queen", "Barbarian King"]  # builder base hero dropped
    assert [t["name"] for t in g["troops"]["items"]] == ["Barbarian", "Dragon"]  # no super troop, pet or siege
    assert g["pets"]["level"] == 5 and g["sieges"]["pct"] == 100 and g["equipment"]["max"] == 27
    assert body["progress"]["level"] == 90 + 100 + 12 + 9 + 5 + 5 + 6 + 18
    assert body["tasks"][0] == "Builder: upgrade Archer Queen (90/105)"
    assert body["tasks"][1] == "Builder: upgrade Barbarian King (100/105)"  # main upgrades: 2 heroes, then lab
    assert body["tasks"][2] == "Laboratory: research Dragon (9/12)"
    assert coc_api[0].headers["Authorization"] == "Bearer test-token"


def test_war_attacks_left(client: TestClient, coc_api) -> None:
    body = client.get("/api/v1/player/%232PP/war").json()
    assert body["state"] == "inWar" and body["attacks_left"] == 1 and body["opponent"] == "Rivals"
    assert body["hours_left"] > 0
    assert body["my_attacks"] == [{"stars": 3, "destruction": 100, "defender": "enemy one", "defender_th": 16}]


def test_errors_are_clear(client: TestClient, coc_api) -> None:
    assert client.get("/api/v1/player/BADIP").json()["code"] == "COC_KEY_WRONG_IP"
    assert client.get("/api/v1/player/9999").status_code == 404
    assert client.get("/api/v1/player/bad-tag!").json()["code"] == "BAD_PLAYER_TAG"


def test_second_key_used_when_first_is_for_another_network(client: TestClient, coc_api, monkeypatch) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.headers["Authorization"] == "Bearer home-wifi":
            return httpx.Response(403, json={"reason": "accessDenied.invalidIp"})
        return httpx.Response(200, json=PLAYER)

    monkeypatch.setenv("COC_API_TOKEN", "home-wifi, hotspot")
    get_settings.cache_clear()
    monkeypatch.setattr(player_route, "transport", httpx.MockTransport(handler))
    assert client.get("/api/v1/player/2PP").json()["name"] == "kavi"


def test_no_token_means_link_off(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("COC_API_TOKEN", "")  # beats the real key in .env
    get_settings.cache_clear()
    r = client.get("/api/v1/player/2PP")
    assert r.status_code == 503 and r.json()["code"] == "COC_API_TOKEN_MISSING"


def test_linked_accounts_are_shared_by_phone_and_web(client: TestClient, coc_api) -> None:
    assert client.get("/api/v1/player").json() == []
    with client.websocket_connect("/ws/live") as live:
        client.get("/api/v1/player/2pp")  # linking on one device...
        assert live.receive_json() == {"type": "accounts"}
        linked = client.get("/api/v1/player").json()  # ...shows on the other, without an API call
        assert [a["tag"] for a in linked] == ["#2PP"] and linked[0]["town_hall"] == 17
        assert client.delete("/api/v1/player/%232PP").status_code == 204
        assert live.receive_json() == {"type": "accounts"}
    assert client.get("/api/v1/player").json() == []
    assert client.get("/api/v1/player/BADIP").status_code == 403
    assert client.get("/api/v1/player").json() == []  # a failed link saves nothing
