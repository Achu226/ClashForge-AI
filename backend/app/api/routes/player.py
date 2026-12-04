"""Player account link: reads the user's own account from the official Clash of Clans API.

The API key is IP-locked to this laptop, so the phone asks the backend instead of calling Supercell itself.
"""

from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends

from app.api.deps import get_repository
from app.core.config import get_settings
from app.core.errors import AppError
from app.db.database import WarRoomRepository
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/v1/player", tags=["player"])

PETS = {"L.A.S.S.I", "Electro Owl", "Mighty Yak", "Unicorn", "Frosty", "Diggy", "Poison Lizard", "Phoenix",
        "Spirit Fox", "Angry Jelly", "Sneezy", "Greedy Raven"}
SIEGES = {"Wall Wrecker", "Battle Blimp", "Stone Slammer", "Siege Barracks", "Log Launcher", "Flame Flinger",
          "Battle Drill", "Troop Launcher"}
# Super troops share levels with their base troop, so they would count twice.
SUPER_TROOPS = {"Super Barbarian", "Super Archer", "Super Giant", "Sneaky Goblin", "Super Wall Breaker",
                "Rocket Balloon", "Super Wizard", "Super Dragon", "Inferno Dragon", "Super Minion", "Super Valkyrie",
                "Super Witch", "Ice Hound", "Super Bowler", "Super Miner", "Super Hog Rider", "Super Yeti"}
ROLES = {"member": "Member", "admin": "Elder", "coLeader": "Co-Leader", "leader": "Leader"}

transport: httpx.AsyncBaseTransport | None = None  # tests swap in a MockTransport


def _tag(raw: str) -> str:
    tag = raw.strip().upper().lstrip("#").replace("O", "0")  # tags never contain the letter O
    if not tag or not tag.isalnum() or len(tag) > 12:
        raise AppError(422, "BAD_PLAYER_TAG", "Player tag looks wrong. Copy it from your in-game profile, e.g. #2PP.")
    return "#" + tag


async def _get(path: str) -> dict[str, Any]:
    settings = get_settings()
    # Several keys (comma-separated), one per network the laptop uses (home Wi-Fi, phone hotspot): the first whose IP matches wins.
    tokens = [t.strip() for t in settings.coc_api_token.get_secret_value().split(",") if t.strip()] if settings.coc_api_token else []
    if not tokens:
        raise AppError(503, "COC_API_TOKEN_MISSING",
                       "Account link is off: add COC_API_TOKEN to .env (key from developer.clashofclans.com).")
    # IPv4 first (home Wi-Fi: one fixed IP, IPv6 exits elsewhere), then IPv6. Phone hotspots (carrier NAT) reach
    # Supercell from a changing IPv4 that differs from what IP-lookup sites show, while over IPv6 the key worked.
    routes = [transport] if transport else [httpx.AsyncHTTPTransport(local_address="0.0.0.0"),
                                            httpx.AsyncHTTPTransport(local_address="::")]
    resp: httpx.Response | None = None
    reason, error = "", None
    for route in routes:
        async with httpx.AsyncClient(base_url=settings.coc_api_url, timeout=15.0, transport=route) as client:
            for token in tokens:
                try:
                    r = await client.get(path, headers={"Authorization": f"Bearer {token}"})
                except httpx.HTTPError as exc:
                    error = exc
                    break  # this route does not work here (e.g. no IPv6 on this network): try the next one
                resp = r
                is_json = r.headers.get("content-type", "").startswith("application/json")
                reason = r.json().get("reason", "") if is_json and r.status_code != 200 else ""
                if reason != "accessDenied.invalidIp":
                    break
        if resp is not None and reason != "accessDenied.invalidIp":
            break
    if resp is None:
        raise AppError(502, "COC_API_UNREACHABLE", f"Could not reach the Clash of Clans API: {error}") from error
    if resp.status_code == 200:
        return resp.json()
    if resp.status_code == 404:
        raise AppError(404, "NOT_FOUND", "No player with that tag.")
    if resp.status_code == 403 and reason == "accessDenied.invalidIp":
        raise AppError(403, "COC_KEY_WRONG_IP", "The API key is locked to a different IP. Make a new key for this laptop's IP.")
    if resp.status_code == 403 and reason == "accessDenied":
        raise AppError(403, "PRIVATE", "Access denied (private war log or bad key).")
    raise AppError(502, "COC_API_ERROR", f"Clash of Clans API answered {resp.status_code} {reason}".strip())


def _home(items: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    return [i for i in items or [] if i.get("village", "home") == "home"]


def _group(items: list[dict[str, Any]]) -> dict[str, Any]:
    level, top = sum(i["level"] for i in items), sum(i["maxLevel"] for i in items)
    return {"level": level, "max": top, "pct": round(100 * level / top) if top else 100,
            "items": [{"name": i["name"], "level": i["level"], "max": i["maxLevel"]} for i in items]}


def summarize(p: dict[str, Any]) -> dict[str, Any]:
    """Trim the raw player JSON to what the app shows, with progress per category (levels vs. game max)."""
    troops = _home(p.get("troops"))
    groups = {
        "heroes": _group(_home(p.get("heroes"))),
        "pets": _group([t for t in troops if t["name"] in PETS]),
        "troops": _group([t for t in troops if t["name"] not in PETS | SIEGES | SUPER_TROOPS]),
        "spells": _group(_home(p.get("spells"))),
        "sieges": _group([t for t in troops if t["name"] in SIEGES]),
        "equipment": _group(p.get("heroEquipment") or []),
    }
    level, top = sum(g["level"] for g in groups.values()), sum(g["max"] for g in groups.values())
    clan = p.get("clan") or {}
    return {
        "tag": p["tag"], "name": p["name"], "town_hall": p.get("townHallLevel", 1),
        "exp_level": p.get("expLevel", 0), "trophies": p.get("trophies", 0), "best_trophies": p.get("bestTrophies", 0),
        "war_stars": p.get("warStars", 0), "league": (p.get("leagueTier") or p.get("league") or {}).get("name"),  # leagueTier = ranked system (2025+)
        "clan": clan.get("name"), "clan_tag": clan.get("tag"), "role": ROLES.get(p.get("role", ""), p.get("role")),
        "progress": {"level": level, "max": top, "pct": round(100 * level / top) if top else 100},
        "groups": groups, "tasks": _tasks(groups),
    }


def _tasks(groups: dict[str, Any]) -> list[str]:
    """Main upgrades, least-upgraded first: 2 heroes (builder), 2 troops/spells/sieges (lab), 1 pet, 1 equipment.
    The official API has no building levels, so defenses and walls cannot be listed."""
    def lowest(items: list[dict[str, Any]], n: int) -> list[dict[str, Any]]:
        return sorted((i for i in items if i["level"] < i["max"]), key=lambda i: i["level"] / i["max"])[:n]

    lab = [i for g in ("troops", "spells", "sieges") for i in groups[g]["items"]]
    return ([f"Builder: upgrade {i['name']} ({i['level']}/{i['max']})" for i in lowest(groups["heroes"]["items"], 2)]
            + [f"Laboratory: research {i['name']} ({i['level']}/{i['max']})" for i in lowest(lab, 2)]
            + [f"Pet House: level up {i['name']} ({i['level']}/{i['max']})" for i in lowest(groups["pets"]["items"], 1)]
            + [f"Blacksmith: upgrade {i['name']} ({i['level']}/{i['max']})" for i in lowest(groups["equipment"]["items"], 1)])


def _parse_time(value: str | None) -> datetime | None:
    return datetime.strptime(value, "%Y%m%dT%H%M%S.%fZ").replace(tzinfo=timezone.utc) if value else None


@router.get("")
async def list_linked_accounts(repo: WarRoomRepository = Depends(get_repository)) -> list[dict[str, Any]]:
    """Every account linked on the phone or the website, last refreshed first (saved copies, no API call)."""
    return repo.list_accounts()


@router.get("/{tag}")
async def get_player(tag: str, repo: WarRoomRepository = Depends(get_repository)) -> dict[str, Any]:
    """The linked account: profile, progress per category and suggested next upgrades. Also saves it as linked."""
    account = summarize(await _get(f"/players/{quote(_tag(tag))}"))
    repo.save_account(account)
    await ws_manager.notify("accounts")
    return account


@router.delete("/{tag}", status_code=204)
async def unlink_account(tag: str, repo: WarRoomRepository = Depends(get_repository)) -> None:
    """Unlink on every device: the phone and the website both read the backend's list."""
    repo.delete_account(_tag(tag))
    await ws_manager.notify("accounts")


@router.get("/{tag}/war")
async def get_war(tag: str) -> dict[str, Any]:
    """Current clan war for the player's clan, with this player's attacks left."""
    player_tag = _tag(tag)
    player = await _get(f"/players/{quote(player_tag)}")
    clan_tag = (player.get("clan") or {}).get("tag")
    if not clan_tag:
        return {"state": "noClan"}
    try:
        war = await _get(f"/clans/{quote(clan_tag)}/currentwar")
    except AppError as exc:
        if exc.code == "PRIVATE":
            return {"state": "private"}  # clan war log is not public
        raise
    state = war.get("state", "notInWar")
    me = next((m for m in (war.get("clan") or {}).get("members", []) if m.get("tag") == player_tag), None)
    per_member = war.get("attacksPerMember", 2)
    ends = _parse_time(war.get("endTime") if state == "inWar" else war.get("startTime"))
    enemies = {m.get("tag"): m for m in (war.get("opponent") or {}).get("members", [])}
    return {
        "state": state, "opponent": (war.get("opponent") or {}).get("name"), "in_war": me is not None,
        "attacks_left": per_member - len(me.get("attacks", [])) if me else 0,
        "hours_left": round((ends - datetime.now(timezone.utc)).total_seconds() / 3600, 1) if ends else None,
        "team_size": war.get("teamSize"),
        # The API has no personal attack log; this war's attacks are the only real ones it gives.
        "my_attacks": [{"stars": a.get("stars", 0), "destruction": a.get("destructionPercentage", 0),
                        "defender": (enemies.get(a.get("defenderTag")) or {}).get("name", a.get("defenderTag")),
                        "defender_th": (enemies.get(a.get("defenderTag")) or {}).get("townhallLevel")}
                       for a in (me or {}).get("attacks", [])],
    }
