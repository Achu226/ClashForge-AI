"""Base layouts to copy (data/layouts, from scripts/fetch_layouts.py) with pros, cons and a best pick per Town Hall.

Rated from the Scout's defense detector (scripts/rate_layouts.py runs it once and stores the result), by rules a
player can check on the picture: is there a weak side, are the big defenses deep inside, do Air Defenses cover every
side, where is the Town Hall. Only TH9-17: the detector was trained on those; it misreads TH5-8 and barely sees
TH18-19, so those get no rating instead of a wrong one.
"""

import json
import math
from collections import Counter
from pathlib import Path

from app.schemas.battle import DefenseDetection

RATED_TH = range(9, 18)
UNLOCK_TH = {"Air Defense": 4, "Wizard Tower": 5, "Air Sweeper": 6, "Bomb Tower": 8, "X-Bow": 9,
             "Inferno Tower": 10, "Eagle Artillery": 11, "Scattershot": 13}  # earlier = a misread, dropped
BIG = {"Inferno Tower", "X-Bow", "Eagle Artillery", "Scattershot"}
SIDES = {11: 12, 12: 12, 1: 12, 2: 3, 3: 3, 4: 3, 5: 6, 6: 6, 7: 6, 8: 9, 9: 9, 10: 9}  # o'clock -> side


def rate(defenses: list[DefenseDetection], th: int, kind: str) -> dict:
    """Score 0-100 with pros and cons; {"rated": False, "note"} when the detector cannot be trusted here."""
    defs = [d for d in defenses if th >= UNLOCK_TH.get(d.name, 1) and d.box]
    if th not in RATED_TH or len(defs) < 12:
        return {"rated": False, "note": f"No AI rating for TH{th}: the Scout's detector is trained on TH9-17 bases."}
    pts = [((d.box[0] + d.box[2]) / 2, (d.box[1] + d.box[3]) / 2) for d in defs]  # type: ignore[index]
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    radius = max(math.hypot(x - cx, y - cy) for x, y in pts) or 1.0

    def depth(i: int) -> float:  # 0 = centre, 1 = edge
        return math.hypot(pts[i][0] - cx, pts[i][1] - cy) / radius

    def side(i: int) -> int:
        hour = round((math.degrees(math.atan2(pts[i][0] - cx, -(pts[i][1] - cy))) % 360) / 30) % 12 or 12
        return SIDES[hour]

    outer = [i for i in range(len(defs)) if depth(i) >= 0.25]
    per_side = Counter(side(i) for i in outer)
    counts = {s: per_side.get(s, 0) for s in (12, 3, 6, 9)}
    weak_side, weak_n = min(counts.items(), key=lambda kv: kv[1])
    balance = weak_n / (sum(counts.values()) / 4 or 1)
    big = [i for i, d in enumerate(defs) if d.name in BIG]
    deep = sum(depth(i) < 0.55 for i in big) / len(big) if big else 0.0
    ad_sides = {side(i) for i, d in enumerate(defs) if d.name == "Air Defense"}
    th_i = next((i for i, d in enumerate(defs) if d.name == "Town Hall"), None)
    farm = kind == "Farming"

    pros, cons = [], []
    if balance >= 0.6:
        pros.append(f"No easy side: the weakest side ({weak_side} o'clock) still has {weak_n} defenses.")
    else:
        cons.append(f"Weak side at {weak_side} o'clock: only {weak_n} defenses. Attackers will start there.")
    if big and deep >= 0.5:
        pros.append(f"{round(deep * 100)}% of the big defenses (Infernos, X-Bows, Eagle, Scattershots) sit deep inside.")
    elif big:
        cons.append(f"Only {round(deep * 100)}% of the big defenses are deep inside: heroes can snipe them from the edge.")
    if len(ad_sides) >= 3:
        pros.append(f"Air Defenses cover {len(ad_sides)} of 4 sides: strong against air attacks.")
    elif ad_sides:
        cons.append(f"Air Defenses only on {len(ad_sides)} side(s): air attacks come from the open side.")
    if th_i is None:
        th_ok = 0.5
    elif farm:
        th_ok = 1.0 if depth(th_i) >= 0.55 else 0.7
        (pros if th_ok == 1.0 else cons).append(
            "Town Hall outside: attackers take the free star and leave your loot." if th_ok == 1.0
            else "Town Hall inside a farming base: it guards the Town Hall, not the storages.")
    else:
        th_ok = 1.0 if depth(th_i) < 0.4 else 0.0
        (pros if th_ok else cons).append(
            "Town Hall protected in the core." if th_ok else "Town Hall near the edge: an easy star for attackers.")
    score = round(40 * min(balance, 1) + 25 * deep + 20 * min(len(ad_sides), 3) / 3 + 15 * th_ok)
    return {"rated": True, "score": score, "pros": pros, "cons": cons, "defenses_found": len(defs)}


def load(layouts_dir: Path, th: int | None = None) -> list[dict]:
    """Layouts (best first within each TH) with "best": True on the top-rated one of each Town Hall."""
    file = layouts_dir / "layouts.json"
    items = json.loads(file.read_text(encoding="utf-8")) if file.exists() else []
    if th is not None:
        items = [x for x in items if x["town_hall"] == th]
    items.sort(key=lambda x: (-x["town_hall"], -(x.get("analysis", {}).get("score") or -1)))
    seen: set[int] = set()
    for x in items:
        rated = x.get("analysis", {}).get("rated")
        x["best"] = bool(rated) and x["town_hall"] not in seen
        if rated:
            seen.add(x["town_hall"])
    return items
