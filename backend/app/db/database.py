"""SQLite database initialization and repositories."""

import json
import sqlite3
from pathlib import Path

from app.schemas.battle import BaseScreenshotMeta, BattleAnalysisResponse, BattleHistoryItem
from app.schemas.screen import AttackReviewRecord, VillageHudRecord
from app.schemas.village import (
    BuilderSlot,
    HeroStatus,
    LabStatus,
    ResourceInventory,
    TroopSpellLevel,
    UpgradeCandidate,
    VillagePlanResponse,
    VillageProfile,
    WarScheduleEntry,
)


def empty_village_profile(profile_id: str = "default") -> VillageProfile:
    """First-run profile with no invented data: the player enters their own village."""
    return VillageProfile(
        profile_id=profile_id,
        player_name="My village",
        town_hall_level=1,
        lab=LabStatus(),
        # Storage capacity must be > 0 in the schema; 1 means "not entered yet".
        resources=ResourceInventory(
            gold=0, gold_capacity=1, elixir=0, elixir_capacity=1, dark_elixir=0, dark_elixir_capacity=1
        ),
    )


def example_village_profile(profile_id: str = "default") -> VillageProfile:
    """EXAMPLE TH15 village with made-up numbers, for demos and tests only (POST /village/profile/example)."""
    return VillageProfile(
        profile_id=profile_id,
        player_name="Example village (made-up data)",
        town_hall_level=15,
        heroes=[
            HeroStatus(name="Barbarian King", current_level=84, max_level_for_th=90, is_upgrading=False),
            HeroStatus(name="Archer Queen", current_level=88, max_level_for_th=90, is_upgrading=False),
            HeroStatus(name="Grand Warden", current_level=62, max_level_for_th=65, is_upgrading=True, remaining_hours=18.5),
            HeroStatus(name="Royal Champion", current_level=36, max_level_for_th=40, is_upgrading=False),
        ],
        troops_and_spells=[
            TroopSpellLevel(name="Root Rider", category="troop", current_level=2, max_level_for_th=2, war_relevance="core"),
            TroopSpellLevel(name="Balloon", category="troop", current_level=10, max_level_for_th=10, war_relevance="core"),
            TroopSpellLevel(name="Electro Titan", category="troop", current_level=3, max_level_for_th=3, war_relevance="core"),
            TroopSpellLevel(name="Valkyrie", category="dark_troop", current_level=10, max_level_for_th=10, war_relevance="core"),
            TroopSpellLevel(name="Heal Spell", category="spell", current_level=8, max_level_for_th=9, war_relevance="core"),
            TroopSpellLevel(name="Rage Spell", category="spell", current_level=6, max_level_for_th=6, war_relevance="core"),
            TroopSpellLevel(name="Freeze Spell", category="spell", current_level=7, max_level_for_th=7, war_relevance="core"),
            TroopSpellLevel(name="Overgrowth Spell", category="dark_spell", current_level=2, max_level_for_th=3, war_relevance="situational"),
        ],
        builders=[
            BuilderSlot(builder_id=1, status="busy", current_task="Grand Warden Lv.63", remaining_hours=18.5),
            BuilderSlot(builder_id=2, status="busy", current_task="Monolith Lv.2", remaining_hours=42.0),
            BuilderSlot(builder_id=3, status="idle"),
            BuilderSlot(builder_id=4, status="idle"),
            BuilderSlot(builder_id=5, status="busy", current_task="Spell Tower Lv.3", remaining_hours=9.0),
            BuilderSlot(builder_id=6, status="idle"),
        ],
        lab=LabStatus(is_busy=True, current_research="Rage Spell Lv.6", remaining_hours=6.0),
        resources=ResourceInventory(
            gold=14_500_000,
            gold_capacity=22_000_000,
            elixir=18_200_000,
            elixir_capacity=22_000_000,
            dark_elixir=215_000,
            dark_elixir_capacity=340_000,
        ),
        war_schedule=[
            WarScheduleEntry(
                event_name="CWL Round 1 Battle Day",
                starts_in_hours=14.0,
                duration_hours=24.0,
                priority="cwl",
            ),
            WarScheduleEntry(
                event_name="Weekend Clan War",
                starts_in_hours=72.0,
                duration_hours=24.0,
                priority="regular_war",
            ),
        ],
        upgrade_candidates=[
            UpgradeCandidate(
                item_name="Archer Queen",
                category="hero",
                target_level=89,
                resource_type="dark_elixir",
                cost=270_000,
                duration_hours=144.0,
            ),
            UpgradeCandidate(
                item_name="Royal Champion",
                category="hero",
                target_level=37,
                resource_type="dark_elixir",
                cost=205_000,
                duration_hours=132.0,
            ),
            UpgradeCandidate(
                item_name="Army Camp",
                category="offense",
                target_level=12,
                resource_type="elixir",
                cost=16_500_000,
                duration_hours=168.0,
            ),
            UpgradeCandidate(
                item_name="Scattershot",
                category="defense",
                target_level=4,
                resource_type="gold",
                cost=18_000_000,
                duration_hours=192.0,
            ),
            UpgradeCandidate(
                item_name="X-Bow",
                category="defense",
                target_level=10,
                resource_type="gold",
                cost=13_800_000,
                duration_hours=144.0,
            ),
            UpgradeCandidate(
                item_name="Heal Spell",
                category="lab",
                target_level=9,
                resource_type="elixir",
                cost=12_400_000,
                duration_hours=120.0,
                uses_lab=True,
            ),
        ],
    )


class WarRoomRepository:
    """Thread-safe SQLite repository for War Room state and run history."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=15.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def init_schema(self) -> None:
        """Create tables if they do not exist."""
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS uploads (
                    upload_id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    content_type TEXT NOT NULL,
                    size_bytes INTEGER NOT NULL,
                    width INTEGER NOT NULL,
                    height INTEGER NOT NULL,
                    stored_path TEXT NOT NULL,
                    uploaded_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS battle_runs (
                    run_id TEXT PRIMARY KEY,
                    upload_id TEXT NOT NULL,
                    estimated_town_hall INTEGER,
                    strategy_name TEXT NOT NULL,
                    confidence_level TEXT NOT NULL,
                    is_mock INTEGER NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (upload_id) REFERENCES uploads(upload_id)
                );

                CREATE TABLE IF NOT EXISTS village_profiles (
                    profile_id TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS attack_reviews (
                    review_id TEXT PRIMARY KEY,
                    upload_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS linked_accounts (
                    tag TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS village_huds (
                    upload_id TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS village_runs (
                    run_id TEXT PRIMARY KEY,
                    profile_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS users (
                    user_id TEXT PRIMARY KEY,
                    full_name TEXT NOT NULL,
                    username TEXT NOT NULL UNIQUE,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT,
                    account_type TEXT NOT NULL DEFAULT 'registered',
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    google_sub TEXT UNIQUE,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS password_reset_tokens (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    used INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    token_hash TEXT PRIMARY KEY,
                    revoked_at TEXT NOT NULL
                );
                """
            )

    def ensure_user(self, claims: dict) -> None:
        """Signed-in users live in Supabase (SupabaseRepository); the local database keeps no user list."""

    def check_ready(self) -> bool:
        """Verify SQLite connection and schema health."""
        try:
            with self._connect() as conn:
                conn.execute("SELECT 1;").fetchone()
            return True
        except sqlite3.Error:
            return False

    def save_upload(self, meta: BaseScreenshotMeta) -> None:
        """Persist validated upload metadata."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO uploads (
                    upload_id, filename, content_type, size_bytes, width, height, stored_path, uploaded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    meta.upload_id,
                    meta.filename,
                    meta.content_type,
                    meta.size_bytes,
                    meta.width,
                    meta.height,
                    meta.stored_path,
                    meta.uploaded_at.isoformat(),
                ),
            )

    def get_upload(self, upload_id: str) -> BaseScreenshotMeta | None:
        """Fetch uploaded screenshot metadata by ID."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM uploads WHERE upload_id = ?",
                (upload_id,),
            ).fetchone()
        if row is None:
            return None
        return BaseScreenshotMeta(
            upload_id=row["upload_id"],
            filename=row["filename"],
            content_type=row["content_type"],
            size_bytes=row["size_bytes"],
            width=row["width"],
            height=row["height"],
            stored_path=row["stored_path"],
            uploaded_at=row["uploaded_at"],
        )

    def save_battle_run(self, response: BattleAnalysisResponse) -> None:
        """Persist a completed Battle Intelligence run."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO battle_runs (
                    run_id, upload_id, estimated_town_hall, strategy_name,
                    confidence_level, is_mock, payload_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    response.run_id,
                    response.upload_id,
                    response.scout_report.estimated_town_hall,
                    response.final_blueprint.approved_strategy.strategy_name,
                    response.final_blueprint.confidence.level,
                    int(response.is_mock),
                    response.model_dump_json(),
                    response.created_at.isoformat(),
                ),
            )

    def get_battle_run(self, run_id: str) -> BattleAnalysisResponse | None:
        """Fetch full Battle Intelligence run by ID."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM battle_runs WHERE run_id = ?",
                (run_id,),
            ).fetchone()
        if row is None:
            return None
        return BattleAnalysisResponse.model_validate_json(row["payload_json"])

    def list_battle_history(self, limit: int = 20) -> list[BattleHistoryItem]:
        """List recent Battle Intelligence runs joined with upload filename."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT b.run_id, b.upload_id, u.filename, b.estimated_town_hall,
                       b.strategy_name, b.confidence_level, b.is_mock, b.created_at
                FROM battle_runs b
                JOIN uploads u ON b.upload_id = u.upload_id
                ORDER BY b.created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [
            BattleHistoryItem(
                run_id=row["run_id"],
                upload_id=row["upload_id"],
                filename=row["filename"],
                estimated_town_hall=row["estimated_town_hall"],
                strategy_name=row["strategy_name"],
                confidence_level=row["confidence_level"],
                is_mock=bool(row["is_mock"]),
                created_at=row["created_at"],
            )
            for row in rows
        ]

    def latest_battle_run(self) -> BattleAnalysisResponse | None:
        runs = self.recent_battle_runs(1)
        return runs[0] if runs else None

    def recent_battle_runs(self, limit: int = 20) -> list[BattleAnalysisResponse]:
        with self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM battle_runs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
        return [BattleAnalysisResponse.model_validate_json(r["payload_json"]) for r in rows]

    def save_review(self, review: AttackReviewRecord) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO attack_reviews (review_id, upload_id, payload_json, created_at) VALUES (?, ?, ?, ?)",
                (review.review_id, review.upload_id, review.model_dump_json(), review.created_at.isoformat()),
            )

    def list_reviews(self, limit: int = 20) -> list[AttackReviewRecord]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT payload_json FROM attack_reviews ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
        return [AttackReviewRecord.model_validate_json(r["payload_json"]) for r in rows]

    def save_hud(self, hud: VillageHudRecord) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO village_huds (upload_id, payload_json, created_at) VALUES (?, ?, ?)",
                (hud.upload_id, hud.model_dump_json(), hud.created_at.isoformat()),
            )

    def list_huds(self, limit: int = 100) -> list[VillageHudRecord]:
        """Recent readings, oldest first (for the resource history chart)."""
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT payload_json FROM village_huds ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
        return [VillageHudRecord.model_validate_json(r["payload_json"]) for r in reversed(rows)]

    def save_account(self, account: dict) -> None:
        """Linked account summary (the backend's /player answer), shared by the phone and the website."""
        with self._connect() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO linked_accounts (tag, payload_json, updated_at) VALUES (?, ?, datetime('now'))",
                (account["tag"], json.dumps(account)),
            )

    def list_accounts(self) -> list[dict]:
        with self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM linked_accounts ORDER BY updated_at DESC").fetchall()
        return [json.loads(r["payload_json"]) for r in rows]

    def delete_account(self, tag: str) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM linked_accounts WHERE tag = ?", (tag,))

    def latest_hud(self) -> VillageHudRecord | None:
        with self._connect() as conn:
            row = conn.execute("SELECT payload_json FROM village_huds ORDER BY created_at DESC LIMIT 1").fetchone()
        return VillageHudRecord.model_validate_json(row["payload_json"]) if row else None

    def get_or_seed_village_profile(self, profile_id: str = "default") -> VillageProfile:
        """Return stored village profile or seed an empty one on first access."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM village_profiles WHERE profile_id = ?",
                (profile_id,),
            ).fetchone()
        if row is not None:
            return VillageProfile.model_validate_json(row["payload_json"])

        seeded = empty_village_profile(profile_id)
        self.save_village_profile(seeded)
        return seeded

    def save_village_profile(self, profile: VillageProfile) -> VillageProfile:
        """Upsert a player village profile."""
        payload = profile.model_dump_json()
        updated = profile.updated_at.isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO village_profiles (profile_id, payload_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(profile_id) DO UPDATE SET
                    payload_json = excluded.payload_json,
                    updated_at = excluded.updated_at
                """,
                (profile.profile_id, payload, updated),
            )
        return profile

    def save_village_run(self, plan: VillagePlanResponse) -> None:
        """Persist a completed Village Intelligence plan."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO village_runs (run_id, profile_id, payload_json, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    plan.run_id,
                    plan.profile_id,
                    plan.model_dump_json(),
                    plan.created_at.isoformat(),
                ),
            )

    def list_village_runs(self, profile_id: str = "default", limit: int = 10) -> list[VillagePlanResponse]:
        """List recent Village Intelligence runs for a profile."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT payload_json FROM village_runs
                WHERE profile_id = ?
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (profile_id, limit),
            ).fetchall()
        return [VillagePlanResponse.model_validate_json(json.loads(json.dumps(r["payload_json"]))) for r in rows]

    # ===== User Authentication & Session Persistence =====

    def create_user(
        self,
        *,
        user_id: str,
        full_name: str,
        username: str,
        email: str,
        password_hash: str | None,
        account_type: str = "registered",
        is_demo: bool = False,
        google_sub: str | None = None,
        now_iso: str,
    ) -> dict:
        """Insert a new user record and return it as a dict."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO users (
                    user_id, full_name, username, email, password_hash,
                    account_type, is_demo, google_sub, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    full_name,
                    username,
                    email.lower(),
                    password_hash,
                    account_type,
                    1 if is_demo else 0,
                    google_sub,
                    now_iso,
                    now_iso,
                ),
            )
            row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row)

    def get_user_by_email(self, email: str) -> dict | None:
        """Fetch user by case-insensitive email."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE LOWER(email) = LOWER(?)", (email.strip(),)
            ).fetchone()
        return dict(row) if row else None

    def get_user_by_username(self, username: str) -> dict | None:
        """Fetch user by case-insensitive username."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE LOWER(username) = LOWER(?)", (username.strip(),)
            ).fetchone()
        return dict(row) if row else None

    def get_user_by_id(self, user_id: str) -> dict | None:
        """Fetch user by primary ID."""
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row) if row else None

    def get_user_by_google_sub(self, google_sub: str) -> dict | None:
        """Fetch user by Google OAuth subject ID."""
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE google_sub = ?", (google_sub,)).fetchone()
        return dict(row) if row else None

    def update_user_password(self, user_id: str, password_hash: str, now_iso: str) -> None:
        """Update a user's hashed password."""
        with self._connect() as conn:
            conn.execute(
                "UPDATE users SET password_hash = ?, updated_at = ? WHERE user_id = ?",
                (password_hash, now_iso, user_id),
            )

    def get_or_create_demo_user(self, now_iso: str) -> dict:
        """Return the isolated predefined demo commander account."""
        existing = self.get_user_by_email("demo@clashforge.local")
        if existing:
            return existing
        return self.create_user(
            user_id="demo-commander",
            full_name="Demo Commander",
            username="demo_commander",
            email="demo@clashforge.local",
            password_hash=None,
            account_type="demo",
            is_demo=True,
            now_iso=now_iso,
        )

    def save_password_reset_token(
        self, token_hash: str, user_id: str, expires_at: str, now_iso: str
    ) -> None:
        """Persist a single-use password reset token hash."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, used, created_at)
                VALUES (?, ?, ?, 0, ?)
                """,
                (token_hash, user_id, expires_at, now_iso),
            )

    def consume_password_reset_token(self, token_hash: str) -> dict | None:
        """Return token row if valid and unused, marking it used atomically."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM password_reset_tokens WHERE token_hash = ?",
                (token_hash,),
            ).fetchone()
            if not row or row["used"]:
                return None
            conn.execute(
                "UPDATE password_reset_tokens SET used = 1 WHERE token_hash = ?",
                (token_hash,),
            )
            return dict(row)

    def revoke_token(self, token_hash: str, now_iso: str) -> None:
        """Record a revoked JWT token hash on logout."""
        with self._connect() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO revoked_tokens (token_hash, revoked_at) VALUES (?, ?)",
                (token_hash, now_iso),
            )

    def is_token_revoked(self, token_hash: str) -> bool:
        """Check whether a JWT token hash has been revoked."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT 1 FROM revoked_tokens WHERE token_hash = ?",
                (token_hash,),
            ).fetchone()
        return row is not None
