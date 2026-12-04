"""One bubble tap: the screen decides the job (home village -> builders/resources, result -> review, base -> plan)."""

import json
from io import BytesIO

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
    steps = _tap(client, _screen(True))
    assert [s["stage"] for s in steps] == ["village"]
    assert steps[0]["hud"]["builders_total"] == 6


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
