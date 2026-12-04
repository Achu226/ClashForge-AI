"""One bubble tap: the screen decides the job (home village -> builders/resources, result -> review, base -> plan)."""

import json
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.ai.mock_service import MockAIService
from app.ai.screen import BATTLE_BUTTON, BUILD_BUTTON, is_home_village


def _screen(yellow_buttons: bool) -> bytes:
    w, h = 2392, 1080
    img = Image.new("RGB", (w, h), (60, 120, 40))  # grass
    if yellow_buttons:
        draw = ImageDraw.Draw(img)
        for box in (BATTLE_BUTTON, BUILD_BUTTON):
            draw.rectangle([box[0] * w, box[1] * h, box[2] * w, box[3] * h], fill=(250, 200, 30))
    buf = BytesIO()
    img.save(buf, "JPEG")
    return buf.getvalue()


def _tap(client: TestClient, image: bytes) -> list[dict]:
    upload_id = client.post("/api/v1/battle/upload", files={"file": ("s.jpg", image, "image/jpeg")}).json()["upload_id"]
    body = {"upload_id": upload_id, "attacker_town_hall": 17, "available_heroes": ["Archer Queen"]}
    r = client.post("/api/v1/battle/analyze?stream=true", json=body)
    return [json.loads(line) for line in r.text.splitlines() if line]


def test_home_village_check_by_pixels(tmp_path) -> None:
    (tmp_path / "home.jpg").write_bytes(_screen(True))
    (tmp_path / "other.jpg").write_bytes(_screen(False))
    assert is_home_village(str(tmp_path / "home.jpg"))
    assert not is_home_village(str(tmp_path / "other.jpg"))


def test_home_village_tap_reads_builders_and_resources(client: TestClient) -> None:
    assert client.get("/api/v1/village/hud").json() is None  # nothing read yet
    steps = _tap(client, _screen(True))
    assert [s["stage"] for s in steps] == ["village"]
    assert steps[0]["hud"]["builders_total"] == 6
    saved = client.get("/api/v1/village/hud").json()  # kept for the web dashboard
    assert saved["builders_total"] == 6 and saved["gold"] == steps[0]["hud"]["gold"] and saved["created_at"]


def test_result_screen_tap_reviews_the_attack(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def no_base(self, image_path):
        return []  # the detector sees no defenses: not an enemy base

    monkeypatch.setattr(MockAIService, "detect_defenses", no_base)
    steps = _tap(client, _screen(False))
    assert [s["stage"] for s in steps] == ["review"]
    assert steps[0]["review"]["mistakes"] and steps[0]["review"]["plan_run_id"] is None  # no recent plan
    assert client.get("/api/v1/battle/reviews").json()[0]["review_id"] == steps[0]["review"]["review_id"]

    async def not_result(self, image_path, plan):
        from app.schemas.screen import AttackReview
        return AttackReview(is_attack_result=False, stars=0, destruction_pct=0)

    monkeypatch.setattr(MockAIService, "review_attack", not_result)
    assert [s["stage"] for s in _tap(client, _screen(False))] == ["other"]


def test_web_hears_each_save_live_and_keeps_history(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    with client.websocket_connect("/ws/live") as live:
        _tap(client, _screen(True))  # home village
        assert live.receive_json() == {"type": "hud"}
        _tap(client, _screen(True))
        assert live.receive_json() == {"type": "hud"}
        history = client.get("/api/v1/village/hud/history").json()
        assert len(history) == 2 and history[0]["created_at"] <= history[1]["created_at"]  # oldest first

        steps = _tap(client, _screen(False))  # a base (mock detector finds defenses): a plan is saved
        assert steps[-1]["stage"] == "done"
        assert live.receive_json() == {"type": "battle"}
        planned = steps[-1]["result"]["final_blueprint"]["approved_strategy"]

        async def no_base(self, image_path):
            return []

        monkeypatch.setattr(MockAIService, "detect_defenses", no_base)
        review = _tap(client, _screen(False))[0]["review"]  # result screen right after: reviewed against that plan
        assert live.receive_json() == {"type": "review"}
        assert review["plan_expected_stars"] == planned["expected_stars"]
        assert review["plan_expected_pct"] == planned["expected_destruction_pct"]


def test_each_agent_is_timed(client: TestClient) -> None:
    done = _tap(client, _screen(False))[-1]["result"]  # a base: Scout -> Tactician -> Critic -> Chief
    assert set(done["agent_times"]) == {"scout", "battle_tactician", "critic", "chief_reviewer"}
    assert all(t >= 0 for t in done["agent_times"].values())
    assert set(client.post("/api/v1/village/analyze").json()["agent_times"]) == {"economy", "war_scheduler", "chief_reviewer"}
    agents = client.get("/api/v1/ai/agents").json()
    assert [a["name"] for a in agents] == ["Scout", "Tactician", "Critic", "Economy", "War Scheduler"]
    assert all(a["runs"] == 1 and a["last_s"] == a["avg_s"] for a in agents)


def test_layouts_list_and_picture(client):
    items = client.get("/api/v1/layouts").json()
    assert {x["town_hall"] for x in items} == set(range(5, 20))
    best = [x for x in items if x["best"]]
    assert len({x["town_hall"] for x in best}) == len(best)  # at most one best per Town Hall
    assert all(x["analysis"]["rated"] for x in best)
    th12 = client.get("/api/v1/layouts", params={"th": 12}).json()
    assert th12 and all(x["town_hall"] == 12 for x in th12) and th12[0]["best"]
    assert th12[0]["copy_link"].startswith("https://link.clashofclans.com/")
    pic = client.get("/api/v1/layouts/image/" + th12[0]["image"])
    if (Path(__file__).parents[2] / "data" / "layouts" / th12[0]["image"]).exists():  # pictures come with start.bat
        assert pic.status_code == 200 and pic.content[:2] == b"\xff\xd8"
    else:
        assert pic.status_code == 404
    assert client.get("/api/v1/layouts/image/th12/..%2F..%2F..%2F.env").status_code == 404


def test_layout_rating_rules() -> None:
    from app.schemas.battle import DefenseDetection
    from app.services.layout_service import rate

    def d(name, x, y):
        return DefenseDetection(name=name, confidence=0.9, box=[x - 5, y - 5, x + 5, y + 5], sector="core", category="point",
                                threat_level="high", evidence_note="test")

    ring = [d("Cannon", 500 + 300 * dx, 500 + 300 * dy) for dx, dy in [(0, -1), (1, 0), (0, 1), (-1, 0)] * 3]
    core = [d("Inferno Tower", 480, 500), d("X-Bow", 520, 500), d("Town Hall", 500, 500),
            *(d("Air Defense", 500 + 200 * dx, 500 + 200 * dy) for dx, dy in [(0, -1), (1, 0), (0, 1), (-1, 0)])]
    good = rate(ring + core, 12, "War")
    assert good["rated"] and good["score"] == 100 and not good["cons"]
    lopsided = [x for x in ring if x.box[0] < 700] + core  # nothing on the right side
    bad = rate(lopsided, 12, "War")
    assert bad["score"] < good["score"] and any("Weak side at 3" in c for c in bad["cons"])
    assert not rate(ring + core, 7, "War")["rated"]  # detector not trusted below TH9
