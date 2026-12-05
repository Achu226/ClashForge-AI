"""Google login (Firebase ID tokens) and each user's data in Supabase, without the network."""

import json
import time
from datetime import UTC, datetime
from urllib.parse import parse_qsl

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.core import remote_guard
from app.core.auth import current_user, verify_firebase_token
from app.core.config import get_settings
from app.db.supabase_repo import SupabaseRepository
from app.schemas.screen import VillageHudRecord

PROJECT = "clashforge-test"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class FakeKeys:  # stands in for Google's public key list
    def get_signing_key_from_jwt(self, _token):
        return type("K", (), {"key": KEY.public_key()})()


def token(**over) -> str:
    now = int(time.time())
    claims = {"iss": f"https://securetoken.google.com/{PROJECT}", "aud": PROJECT, "sub": "uid-1", "iat": now,
              "exp": now + 3600, "email": "player@example.com", "name": "Player"} | over
    return jwt.encode(claims, KEY, algorithm="RS256")


def test_firebase_token_checks() -> None:
    assert verify_firebase_token(token(), PROJECT, FakeKeys())["sub"] == "uid-1"
    for bad in (token(aud="other-project"), token(iss="https://evil.example"), token(exp=int(time.time()) - 10), token(sub="")):
        with pytest.raises(jwt.InvalidTokenError):
            verify_firebase_token(bad, PROJECT, FakeKeys())
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)  # signed by someone else
    with pytest.raises(jwt.InvalidTokenError):
        verify_firebase_token(jwt.encode({"sub": "x", "aud": PROJECT}, other, algorithm="RS256"), PROJECT, FakeKeys())


def test_tunnel_needs_login_when_firebase_is_on(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WAR_ROOM_API_KEY", "k" * 40)
    monkeypatch.setenv("FIREBASE_PROJECT_ID", PROJECT)
    get_settings.cache_clear()
    monkeypatch.setattr(remote_guard, "verify_firebase_token", lambda t, p: verify_firebase_token(t, p, FakeKeys()))
    tunnel = {"cf-connecting-ip": "203.0.113.7", "x-war-room-key": "k" * 40}
    assert client.get("/health", headers=tunnel).status_code == 200  # "is the laptop there?" stays open
    assert client.get("/api/v1/player", headers=tunnel).status_code == 401  # no login
    assert client.get("/api/v1/player", headers=tunnel | {"authorization": "Bearer junk"}).status_code == 401
    assert client.get("/api/v1/player", headers=tunnel | {"authorization": f"Bearer {token()}"}).status_code == 200
    assert client.get("/api/v1/player").status_code == 200  # the laptop's own website: no login needed


class FakeSupabase:
    """Just enough PostgREST: upsert by primary key, eq filters, order desc, limit, delete."""

    KEYS = {"app_users": ("id",), "linked_accounts": ("user_id", "tag"), "village_huds": ("user_id", "upload_id")}

    def __init__(self) -> None:
        self.tables: dict[str, list[dict]] = {}

    def __call__(self, req: httpx.Request) -> httpx.Response:
        table = req.url.path.rsplit("/", 1)[-1]
        rows = self.tables.setdefault(table, [])
        q = dict(parse_qsl(req.url.query.decode()))
        eq = {k: v[3:] for k, v in q.items() if v.startswith("eq.")}
        match = [r for r in rows if all(str(r.get(k)) == v for k, v in eq.items())]
        if req.method == "POST":
            row, key = json.loads(req.content), self.KEYS.get(table, ())
            rows[:] = [r for r in rows if not key or any(r[k] != row[k] for k in key)] + [row]
            return httpx.Response(201)
        if req.method == "DELETE":
            rows[:] = [r for r in rows if r not in match]
            return httpx.Response(204)
        col, _ = q["order"].split(".")
        match.sort(key=lambda r: r[col], reverse=True)
        return httpx.Response(200, json=[{c: r[c] for c in q["select"].split(",")} for r in match[: int(q["limit"])]])


def test_each_user_sees_only_their_data(tmp_path) -> None:
    fake = FakeSupabase()
    repo = SupabaseRepository(tmp_path / "db.sqlite", "https://x.supabase.co", "sb_secret_test", httpx.MockTransport(fake))
    repo.ensure_user({"sub": "uid-1", "email": "a@example.com", "picture": "https://p"})
    repo.ensure_user({"sub": "uid-2"})
    for uid, tag in (("uid-1", "#AAA"), ("uid-2", "#BBB")):
        reset = current_user.set(uid)
        repo.save_account({"tag": tag, "name": uid})
        repo.save_account({"tag": tag, "name": uid + " again"})  # same account fetched again: replaced, not added
        repo.save_hud(VillageHudRecord(upload_id=f"u-{uid}", created_at=datetime.now(UTC), gold=5, elixir=5, dark_elixir=1,
                                       gems=1, builders_free=1, builders_total=6))
        current_user.reset(reset)

    reset = current_user.set("uid-1")
    assert repo.list_accounts() == [{"tag": "#AAA", "name": "uid-1 again"}]
    assert [h.upload_id for h in repo.list_huds()] == ["u-uid-1"]
    repo.delete_account("#AAA")
    assert repo.list_accounts() == []
    current_user.reset(reset)
    reset = current_user.set("uid-2")
    assert [a["tag"] for a in repo.list_accounts()] == ["#BBB"]  # uid-1's delete did not touch uid-2
    current_user.reset(reset)
    assert {u["id"] for u in fake.tables["app_users"]} == {"uid-1", "uid-2"}
    assert fake.tables["app_users"][0]["email"] == "a@example.com"
