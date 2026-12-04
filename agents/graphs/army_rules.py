"""Clash of Clans army rules used by the battle Chief Reviewer to check the Tactician's armies.

Numbers are from the Clash of Clans Fandom wiki (unit pages, Army Camp, Barracks, Dark Barracks, Spell Factory,
Dark Spell Factory, Super Troops), read in December 2026. Siege machines live in the Siege Workshop and use no army camp space.
"""

import re

from app.schemas.battle import AttackStrategy

TROOP_HOUSING = {
    "Barbarian": 1, "Archer": 1, "Giant": 5, "Goblin": 1, "Wall Breaker": 2, "Balloon": 5, "Wizard": 4,
    "Healer": 14, "Dragon": 20, "P.E.K.K.A": 25, "Baby Dragon": 10, "Miner": 6, "Electro Dragon": 30,
    "Yeti": 18, "Dragon Rider": 25, "Electro Titan": 32, "Root Rider": 20, "Thrower": 16,
    "Minion": 2, "Hog Rider": 5, "Valkyrie": 8, "Golem": 30, "Witch": 12, "Lava Hound": 30, "Bowler": 6,
    "Ice Golem": 15, "Headhunter": 6, "Apprentice Warden": 20, "Druid": 16, "Furnace": 18,
    "Meteor Golem": 40, "Ruin Witch": 26,
    # Super troops
    "Super Barbarian": 5, "Super Archer": 12, "Super Giant": 10, "Sneaky Goblin": 3, "Super Wall Breaker": 8,
    "Rocket Balloon": 8, "Super Wizard": 10, "Super Dragon": 40, "Inferno Dragon": 15, "Super Miner": 24,
    "Super Yeti": 35, "Super Minion": 12, "Super Hog Rider": 12, "Super Valkyrie": 20, "Super Witch": 40,
    "Ice Hound": 40, "Super Bowler": 30,
}
SPELL_HOUSING = {
    "Lightning": 1, "Healing": 2, "Rage": 2, "Jump": 2, "Freeze": 1, "Clone": 3, "Invisibility": 1,
    "Recall": 2, "Revive": 2, "Totem": 1, "Heroic": 2,
    "Poison": 1, "Earthquake": 1, "Haste": 1, "Skeleton": 1, "Bat": 1, "Overgrowth": 2, "Ice Block": 1,
    "Angry": 1,
}
# Town Hall that unlocks each unit (Barracks / Dark Barracks / Spell Factory level -> Town Hall required).
TROOP_TH = {
    "Barbarian": 1, "Archer": 1, "Giant": 1, "Goblin": 2, "Wall Breaker": 3, "Balloon": 4, "Wizard": 5,
    "Healer": 6, "Dragon": 7, "P.E.K.K.A": 8, "Baby Dragon": 9, "Miner": 10, "Electro Dragon": 11, "Yeti": 12,
    "Dragon Rider": 13, "Electro Titan": 14, "Root Rider": 15, "Thrower": 16, "Meteor Golem": 17,
    "Minion": 7, "Hog Rider": 7, "Valkyrie": 8, "Golem": 8, "Witch": 9, "Lava Hound": 9, "Bowler": 10,
    "Ice Golem": 11, "Headhunter": 12, "Apprentice Warden": 13, "Druid": 14, "Furnace": 15, "Ruin Witch": 16,
}
_SUPER_BASE = {
    "Super Barbarian": "Barbarian", "Super Archer": "Archer", "Super Giant": "Giant", "Sneaky Goblin": "Goblin",
    "Super Wall Breaker": "Wall Breaker", "Rocket Balloon": "Balloon", "Super Wizard": "Wizard",
    "Super Dragon": "Dragon", "Inferno Dragon": "Baby Dragon", "Super Miner": "Miner", "Super Yeti": "Yeti",
    "Super Minion": "Minion", "Super Hog Rider": "Hog Rider", "Super Valkyrie": "Valkyrie", "Super Witch": "Witch",
    "Ice Hound": "Lava Hound", "Super Bowler": "Bowler",
}
# shortcut: super troops also need a base-troop level that can mean a higher Town Hall; we use TH11 + base unlock.
TROOP_TH |= {sup: max(11, TROOP_TH[base]) for sup, base in _SUPER_BASE.items()}
SPELL_TH = {
    "Lightning": 5, "Healing": 6, "Rage": 7, "Jump": 9, "Freeze": 9, "Clone": 10, "Invisibility": 11, "Recall": 13,
    "Revive": 15, "Totem": 16, "Heroic": 17,
    "Poison": 8, "Earthquake": 8, "Haste": 9, "Skeleton": 9, "Bat": 10, "Overgrowth": 12, "Ice Block": 14,
    "Angry": 15,
}
assert TROOP_TH.keys() == TROOP_HOUSING.keys() and SPELL_TH.keys() == SPELL_HOUSING.keys()

HEROES = ["Barbarian King", "Archer Queen", "Grand Warden", "Royal Champion", "Minion Prince", "Dragon Duke"]

# Army Camp level -> (capacity, Town Hall required); camps owned per Town Hall.
_CAMP_LEVELS = [(20, 1), (30, 2), (35, 3), (40, 4), (45, 5), (50, 6), (55, 9), (60, 10), (65, 11), (70, 12),
                (75, 13), (80, 15), (85, 17), (88, 18)]
_SPELL_FACTORY = [(2, 5), (4, 6), (6, 7), (8, 9), (10, 10)]  # capacity, Town Hall required
_DARK_SPELL_FACTORY_TH = 8  # adds 1 spell slot once built


def troop_capacity(th: int) -> int:
    camps = 1 if th <= 2 else 2 if th <= 4 else 3 if th <= 6 else 4
    return camps * max(cap for cap, req in _CAMP_LEVELS if req <= th)


def spell_capacity(th: int) -> int:
    base = max((cap for cap, req in _SPELL_FACTORY if req <= th), default=0)
    return base + (1 if th >= _DARK_SPELL_FACTORY_TH else 0)


def _key(name: str) -> str:
    return re.sub(r"[^a-z]", "", name.lower().replace("spell", ""))


_TROOPS = {_key(n): n for n in TROOP_HOUSING}
_SPELLS = {_key(n): n for n in SPELL_HOUSING} | {"heal": "Healing"}
_HEROES = {_key(n): n for n in HEROES}


def _lookup(name: str, table: dict[str, str]) -> str | None:
    k = _key(name)
    return table.get(k) or (table.get(k[:-1]) if k.endswith("s") else None)  # "Dragons" -> "Dragon"


def army_limits(th: int) -> dict:
    """Facts handed to the Tactician: capacities and only the units this Town Hall has unlocked."""
    return {
        "troop_capacity": troop_capacity(th),
        "spell_capacity": spell_capacity(th),
        "troop_housing": {n: h for n, h in TROOP_HOUSING.items() if TROOP_TH[n] <= th},
        "spell_housing": {n: h for n, h in SPELL_HOUSING.items() if SPELL_TH[n] <= th},
    }


def army_violations(strategy: AttackStrategy, th: int, available_heroes: list[str]) -> list[str]:
    """Every rule the strategy breaks, with exact numbers. Empty list = valid army."""
    problems: list[str] = []
    if not strategy.army_composition:
        problems.append("The army has no troops.")
    housing = 0
    for slot in strategy.army_composition:
        if _lookup(slot.name, _HEROES):
            problems.append(f"Hero '{slot.name}' is in army_composition; heroes belong in hero_roles.")
        elif troop := _lookup(slot.name, _TROOPS):
            if TROOP_TH[troop] > th:
                problems.append(f"'{troop}' unlocks at TH{TROOP_TH[troop]}; the attacker is TH{th}.")
            else:
                housing += TROOP_HOUSING[troop] * slot.count
        else:
            problems.append(f"'{slot.name}' is not a Clash of Clans troop.")
    cap = troop_capacity(th)
    if housing > cap:
        problems.append(f"Troops use {housing} housing space; TH{th} army camps hold {cap}.")
    elif strategy.army_composition and housing < 0.8 * cap:  # live runs proposed 90/280: a war attack fills camps
        problems.append(f"Troops use only {housing} of {cap} housing space; fill the army camps "
                        f"(at least {int(0.8 * cap + 0.999)}).")

    spells = 0
    for slot in strategy.spells:
        if spell := _lookup(slot.name, _SPELLS):
            if SPELL_TH[spell] > th:
                problems.append(f"'{spell} Spell' unlocks at TH{SPELL_TH[spell]}; the attacker is TH{th}.")
            else:
                spells += SPELL_HOUSING[spell] * slot.count
        else:
            problems.append(f"'{slot.name}' is not a Clash of Clans spell.")
    scap = spell_capacity(th)
    if spells > scap:
        problems.append(f"Spells use {spells} spell space; TH{th} spell factories hold {scap}.")

    available = {_key(h) for h in available_heroes}
    used = {h for role in strategy.hero_roles for k, h in _HEROES.items() if k in _key(role)}
    for hero in sorted(used):
        if _key(hero) not in available:
            problems.append(f"Hero '{hero}' is used in hero_roles but is not available.")
    return problems


def locked_mentions(text: str, th: int, available_heroes: list[str]) -> list[str]:
    """Troops, spells and heroes named in free text (a Critic note) that this attacker cannot use."""
    t = text.lower()
    out = [n for n, req in TROOP_TH.items() if req > th and re.search(rf"\b{re.escape(n.lower())}s?\b", t)]
    out += [f"{n} Spell" for n, req in SPELL_TH.items() if req > th and re.search(rf"\b{n.lower()}\b", t)]
    have = {_key(h) for h in available_heroes}
    t = t.replace("apprentice warden", "")  # a troop, not the hero
    out += [h for h in HEROES if _key(h) not in have and re.search(rf"\b{h.split()[-1].lower()}\b", t)]
    return out


def _fit(slots: list, housing: dict[str, int], table: dict[str, str], cap: int, unlock: dict[str, int], th: int) -> list:
    """Scale slot counts so total housing fills `cap` as closely as possible, keeping the LLM's mix."""
    kept = {}
    for slot in slots:  # canonical names, duplicates merged
        name = _lookup(slot.name, table)
        if name and housing[name] <= cap and unlock[name] <= th:
            if name in kept:
                kept[name].count += slot.count
            else:
                kept[name] = slot.model_copy(update={"name": name})
    out = list(kept.values())
    if not out:
        return out
    total = sum(housing[s.name] * s.count for s in out)
    if total != cap:  # scale the whole mix up or down evenly (filling only the main unit gave 15 Healers)
        for s in out:
            s.count = max(1, s.count * cap // total)
    while sum(housing[s.name] * s.count for s in out) > cap:  # still over (min 1 each): shrink the biggest
        big = max(out, key=lambda s: housing[s.name] * s.count)
        if big.count > 1:
            big.count -= 1
        else:
            out.remove(big)
    # Fill what is left, main unit first (the one using the most space), then the others.
    for s in sorted(out, key=lambda s: -housing[s.name] * s.count):
        free = cap - sum(housing[x.name] * x.count for x in out)
        s.count += free // housing[s.name]
    return out


def complete_plan(strategy: AttackStrategy, available_heroes: list[str]) -> tuple[AttackStrategy, list[str]]:
    """Every available hero gets a role, and stars agree with destruction (3 stars only at 100%, 2 need 50%+).

    Live run: TH17 with 5 heroes got 1 hero role and "1 star at 95%" (95% always takes the Town Hall: 2 stars).
    """
    fixed = strategy.model_copy(deep=True)
    notes: list[str] = []
    used = {h for role in fixed.hero_roles for k, h in _HEROES.items() if k in _key(role)}
    missing = [h for h in dict.fromkeys(_lookup(n, _HEROES) for n in available_heroes) if h and h not in used]
    if missing:
        fixed.hero_roles += [f"{h}: deploy behind the main push (no role was planned for this hero)" for h in missing]
        notes.append(f"Added roles for unused heroes: {', '.join(missing)}.")
    stars, pct = fixed.expected_stars, fixed.expected_destruction_pct
    if pct == 100:
        stars = 3
    elif stars == 3:
        pct = 100
    elif stars == 2 and pct < 50:
        stars = 1
    elif stars == 1 and pct >= 90:
        stars = 2
    if (stars, pct) != (fixed.expected_stars, fixed.expected_destruction_pct):
        notes.append(f"Projection {fixed.expected_stars} star(s) at {fixed.expected_destruction_pct}% is impossible; "
                     f"corrected to {stars} star(s) at {pct}%.")
        fixed.expected_stars, fixed.expected_destruction_pct = stars, pct
    return fixed, notes


def fit_army(strategy: AttackStrategy, th: int, available_heroes: list[str]) -> tuple[AttackStrategy, list[str]]:
    """Code computes the counts: the LLM picks units and roles, this makes the army legal and full.

    Returns the fixed strategy and one line per change, with exact numbers (for the Chief's claim audit).
    """
    fixed = strategy.model_copy(deep=True)
    notes = army_violations(strategy, th, available_heroes)
    if not notes:
        return fixed, []
    before = sum(TROOP_HOUSING[t] * s.count for s in strategy.army_composition if (t := _lookup(s.name, _TROOPS)))
    fixed.army_composition = _fit(strategy.army_composition, TROOP_HOUSING, _TROOPS, troop_capacity(th), TROOP_TH, th)
    fixed.spells = _fit(strategy.spells, SPELL_HOUSING, _SPELLS, spell_capacity(th), SPELL_TH, th)
    available = {_key(h) for h in available_heroes}
    fixed.hero_roles = [r for r in strategy.hero_roles
                        if all(k in available for k in _HEROES if k in _key(r))]
    after = sum(TROOP_HOUSING[s.name] * s.count for s in fixed.army_composition)
    army = ", ".join(f"{s.count} {s.name}" for s in fixed.army_composition) or "none"
    spells = ", ".join(f"{s.count} {s.name}" for s in fixed.spells) or "none"
    notes.append(f"Recomputed by code: troops {before} -> {after}/{troop_capacity(th)} housing ({army}); "
                 f"spells -> {sum(SPELL_HOUSING[s.name] * s.count for s in fixed.spells)}/{spell_capacity(th)} "
                 f"({spells}).")
    return fixed, notes
