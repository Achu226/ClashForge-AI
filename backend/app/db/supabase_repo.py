"""Each user's War Room data in Supabase (tables: backend/supabase/schema.sql), read and written over its REST API.

Same methods as the SQLite WarRoomRepository; rows belong to the signed-in user (app.core.auth.current_user).
Screenshots and their metadata stay on the laptop (SQLite + data/uploads): only results go to Supabase.
"""

from datetime import UTC, datetime
from pathlib import Path

import httpx

from app.core.auth import LOCAL_USER, current_user
from app.db.database import WarRoomRepository, empty_village_profile
from app.schemas.battle import BattleAnalysisResponse, BattleHistoryItem
from app.schemas.screen import AttackReviewRecord, VillageHudRecord
from app.schemas.village import VillagePlanResponse, VillageProfile


class SupabaseRepository(WarRoomRepository):
    def __init__(self, db_path: Path, url: str, secret_key: str, transport: httpx.BaseTransport | None = None) -> None:
        super().__init__(db_path)
        headers = {"apikey": secret_key}
        if secret_key.startswith("eyJ"):  # legacy service_role key (a JWT) goes in Authorization too
            headers["Authorization"] = f"Bearer {secret_key}"
        # shortcut: a blocking client (calls take ~0.2 s from the laptop), like the SQLite calls it replaces; go async if it shows up in timings
        self.http = httpx.Client(base_url=url.rstrip("/") + "/rest/v1/", headers=headers, timeout=15, transport=transport)
        self._known: set[str] = set()

    # ---- users
    def ensure_user(self, claims: dict) -> None:
        """Create the user row on first sight (per run of the backend) and stamp the login time."""
        uid = claims["sub"]
        if uid in self._known:
            return
        row = {"id": uid, "email": claims.get("email"), "name": claims.get("name"), "photo_url": claims.get("picture"),
               "last_login_at": datetime.now(UTC).isoformat()}
        self._send("POST", "app_users", json=row, upsert=True)
        self._known.add(uid)

    def _uid(self) -> str:
        uid = current_user.get()
        if uid == LOCAL_USER:
            self.ensure_user({"sub": LOCAL_USER, "name": "Laptop website (no login)"})
        return uid

    # ---- REST helpers
    def _send(self, method: str, table: str, *, json=None, params: dict | None = None, upsert: bool = False) -> list[dict]:
        prefer = "resolution=merge-duplicates," if upsert else ""
        r = self.http.request(method, table, json=json, params=params,
                              headers={"Prefer": prefer + ("return=minimal" if method != "GET" else "count=none")})
        r.raise_for_status()
        return r.json() if method == "GET" else []

    def _rows(self, table: str, select: str = "payload", order: str = "created_at.desc", limit: int = 20, **eq) -> list[dict]:
        params = {"select": select, "user_id": f"eq.{self._uid()}", "order": order, "limit": str(limit)}
        params.update({k: f"eq.{v}" for k, v in eq.items()})
        return self._send("GET", table, params=params)

    def _put(self, table: str, row: dict) -> None:
        self._send("POST", table, json={"user_id": self._uid(), **row}, upsert=True)

    # ---- battle plans
    def save_battle_run(self, response: BattleAnalysisResponse) -> None:
        upload = self.get_upload(response.upload_id)
        self._put("battle_runs", {"run_id": response.run_id, "filename": upload.filename if upload else "",
                                  "payload": response.model_dump(mode="json"), "created_at": response.created_at.isoformat()})

    def get_battle_run(self, run_id: str) -> BattleAnalysisResponse | None:
        rows = self._rows("battle_runs", limit=1, run_id=run_id)
        return BattleAnalysisResponse.model_validate(rows[0]["payload"]) if rows else None

    def list_battle_history(self, limit: int = 20) -> list[BattleHistoryItem]:
        out = []
        for row in self._rows("battle_runs", select="filename,payload", limit=limit):
            r = BattleAnalysisResponse.model_validate(row["payload"])
            out.append(BattleHistoryItem(
                run_id=r.run_id, upload_id=r.upload_id, filename=row["filename"],
                estimated_town_hall=r.scout_report.estimated_town_hall,
                strategy_name=r.final_blueprint.approved_strategy.strategy_name,
                confidence_level=r.final_blueprint.confidence.level, is_mock=r.is_mock, created_at=r.created_at))
        return out

    def recent_battle_runs(self, limit: int = 20) -> list[BattleAnalysisResponse]:
        return [BattleAnalysisResponse.model_validate(r["payload"]) for r in self._rows("battle_runs", limit=limit)]

    # ---- attack reviews
    def save_review(self, review: AttackReviewRecord) -> None:
        self._put("attack_reviews", {"review_id": review.review_id, "payload": review.model_dump(mode="json"),
                                     "created_at": review.created_at.isoformat()})

    def list_reviews(self, limit: int = 20) -> list[AttackReviewRecord]:
        return [AttackReviewRecord.model_validate(r["payload"]) for r in self._rows("attack_reviews", limit=limit)]

    # ---- village readings
    def save_hud(self, hud: VillageHudRecord) -> None:
        self._put("village_huds", {"upload_id": hud.upload_id, "payload": hud.model_dump(mode="json"),
                                   "created_at": hud.created_at.isoformat()})

    def list_huds(self, limit: int = 100) -> list[VillageHudRecord]:
        return [VillageHudRecord.model_validate(r["payload"]) for r in reversed(self._rows("village_huds", limit=limit))]

    def latest_hud(self) -> VillageHudRecord | None:
        rows = self._rows("village_huds", limit=1)
        return VillageHudRecord.model_validate(rows[0]["payload"]) if rows else None

    # ---- linked Clash of Clans accounts (with the player data last fetched for them)
    def save_account(self, account: dict) -> None:
        self._put("linked_accounts", {"tag": account["tag"], "payload": account, "updated_at": datetime.now(UTC).isoformat()})

    def list_accounts(self) -> list[dict]:
        return [r["payload"] for r in self._rows("linked_accounts", order="updated_at.desc", limit=100)]

    def delete_account(self, tag: str) -> None:
        self._send("DELETE", "linked_accounts", params={"user_id": f"eq.{self._uid()}", "tag": f"eq.{tag}"})

    # ---- village profile and plans
    def get_or_seed_village_profile(self, profile_id: str = "default") -> VillageProfile:
        rows = self._rows("village_profiles", order="updated_at.desc", limit=1, profile_id=profile_id)
        if rows:
            return VillageProfile.model_validate(rows[0]["payload"])
        return self.save_village_profile(empty_village_profile(profile_id))

    def save_village_profile(self, profile: VillageProfile) -> VillageProfile:
        self._put("village_profiles", {"profile_id": profile.profile_id, "payload": profile.model_dump(mode="json"),
                                       "updated_at": profile.updated_at.isoformat()})
        return profile

    def save_village_run(self, plan: VillagePlanResponse) -> None:
        self._put("village_runs", {"run_id": plan.run_id, "profile_id": plan.profile_id,
                                   "payload": plan.model_dump(mode="json"), "created_at": plan.created_at.isoformat()})

    def list_village_runs(self, profile_id: str = "default", limit: int = 10) -> list[VillagePlanResponse]:
        return [VillagePlanResponse.model_validate(r["payload"])
                for r in self._rows("village_runs", limit=limit, profile_id=profile_id)]
