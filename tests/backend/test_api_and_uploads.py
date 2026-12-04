"""Backend API, image upload validation, SQLite persistence, and WebSocket tests."""

import json
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image


def _make_png_bytes(width: int = 256, height: int = 256) -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", (width, height), color=(15, 23, 42))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_ai_status(client: TestClient) -> None:
    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    body = health_resp.json()
    assert body["status"] == "ok"
    assert body["ai_mode"] == "mock"
    assert body["ai_provider_ready"] is True
    assert body["db_ready"] is True

    ai_resp = client.get("/api/v1/ai/status")
    assert ai_resp.status_code == 200
    assert ai_resp.json()["mode"] == "mock"


def test_upload_validation_rules(client: TestClient) -> None:
    # Valid PNG
    valid_bytes = _make_png_bytes(320, 240)
    resp = client.post(
        "/api/v1/battle/upload",
        files={"file": ("war_base.png", valid_bytes, "image/png")},
    )
    assert resp.status_code == 200
    meta = resp.json()
    assert meta["width"] == 320
    assert meta["height"] == 240
    assert meta["content_type"] == "image/png"

    # Serve uploaded preview
    img_resp = client.get(f"/api/v1/battle/uploads/{meta['upload_id']}/image")
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/png"

    # Unsupported MIME type
    bad_mime = client.post(
        "/api/v1/battle/upload",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_mime.status_code == 415
    assert bad_mime.json()["code"] == "UNSUPPORTED_MEDIA_TYPE"

    # Corrupted bytes with image/png header
    corrupt = client.post(
        "/api/v1/battle/upload",
        files={"file": ("fake.png", b"not-a-real-png-payload", "image/png")},
    )
    assert corrupt.status_code == 400
    assert corrupt.json()["code"] == "INVALID_IMAGE"

    # Dimensions too small (< 64x64)
    tiny = client.post(
        "/api/v1/battle/upload",
        files={"file": ("tiny.png", _make_png_bytes(32, 32), "image/png")},
    )
    assert tiny.status_code == 400
    assert tiny.json()["code"] == "IMAGE_TOO_SMALL"

    # Oversized (> 10 MB)
    oversized_bytes = b"0" * (10 * 1024 * 1024 + 1)
    too_big = client.post(
        "/api/v1/battle/upload",
        files={"file": ("huge.png", oversized_bytes, "image/png")},
    )
    assert too_big.status_code == 413
    assert too_big.json()["code"] == "FILE_TOO_LARGE"


def test_battle_end_to_end_and_websocket_trace(client: TestClient) -> None:
    sample_resp = client.post("/api/v1/battle/sample")
    assert sample_resp.status_code == 200
    upload_id = sample_resp.json()["upload_id"]

    custom_run_id = "bat_test_ws_001"
    analyze_resp = client.post(
        f"/api/v1/battle/analyze?run_id={custom_run_id}",
        json={
            "upload_id": upload_id,
            "attacker_town_hall": 15,
            "available_heroes": ["Barbarian King", "Archer Queen", "Grand Warden", "Royal Champion"],
            "preferred_playstyle": "ground",
        },
    )
    assert analyze_resp.status_code == 200
    data = analyze_resp.json()
    assert data["run_id"] == custom_run_id
    assert data["is_mock"] is True
    assert data["demo_banner"] is not None
    assert data["final_blueprint"]["approved_strategy"]["expected_stars"] == 3
    assert len(data["scout_report"]["defenses"]) >= 5

    # History & get run
    hist = client.get("/api/v1/battle/history")
    assert hist.status_code == 200
    assert len(hist.json()) == 1
    assert hist.json()[0]["run_id"] == custom_run_id

    fetched = client.get(f"/api/v1/battle/runs/{custom_run_id}")
    assert fetched.status_code == 200
    assert fetched.json()["run_id"] == custom_run_id

    # WebSocket replays buffered agent trace events for this run_id
    with client.websocket_connect(f"/ws/runs/{custom_run_id}") as ws:
        events = [ws.receive_json() for _ in range(8)]
    agents_seen = {e["agent"] for e in events}
    assert agents_seen == {"scout", "battle_tactician", "critic", "chief_reviewer"}


def test_village_profile_crud_and_analysis(client: TestClient) -> None:
    prof_resp = client.get("/api/v1/village/profile")
    assert prof_resp.status_code == 200
    empty = prof_resp.json()  # first run: no invented data
    assert empty["heroes"] == [] and empty["upgrade_candidates"] == [] and empty["resources"]["gold"] == 0

    example_resp = client.post("/api/v1/village/profile/example")
    assert example_resp.status_code == 200
    profile = example_resp.json()
    assert profile["town_hall_level"] == 15 and "made-up" in profile["player_name"]

    profile["player_name"] = "Chief Kael"
    put_resp = client.put("/api/v1/village/profile", json=profile)
    assert put_resp.status_code == 200
    assert put_resp.json()["player_name"] == "Chief Kael"

    plan_resp = client.post("/api/v1/village/analyze")
    assert plan_resp.status_code == 200
    plan = plan_resp.json()
    assert plan["is_mock"] is True
    assert any(w["conflict_type"] == "hero_down_for_war" for w in plan["warnings"])
    assert any(w["conflict_type"] == "lab_busy" for w in plan["warnings"])
    assert plan["prioritized_upgrades"][0]["action_window"] == "start_now"

    history_resp = client.get("/api/v1/village/history")
    assert history_resp.status_code == 200
    assert len(history_resp.json()) == 1


def test_battle_stream_sends_plan_before_result(client: TestClient) -> None:
    upload_id = client.post("/api/v1/battle/sample").json()["upload_id"]
    body = {"upload_id": upload_id, "attacker_town_hall": 15, "available_heroes": ["Archer Queen"]}
    with client.stream("POST", "/api/v1/battle/analyze?stream=true", json=body) as r:
        lines = [json.loads(line) for line in r.iter_lines() if line]
    assert [line["stage"] for line in lines] == ["plan", "done"]
    assert lines[0]["tactician_plan"]["primary_strategy"]["strategy_name"]
    assert lines[1]["result"]["final_blueprint"]["approved_strategy"]
    bad = client.post("/api/v1/battle/analyze?stream=true", json=body | {"upload_id": "nope"})
    assert [json.loads(x)["code"] for x in bad.text.splitlines()] == ["UPLOAD_NOT_FOUND"]
