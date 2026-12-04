"""Download base layouts (image + official copy link) for Town Hall 5-19 from clashofclans-layouts.com.

One war, one farming and one hybrid base per Town Hall (the newest on the site), into data/layouts/:
  data/layouts/th12/war_209.jpg ...  and  data/layouts/layouts.json (TH, type, title, copy link, source page).
Credit: the layouts and pictures belong to clashofclans-layouts.com and the players who built them; each entry keeps
its source page. Polite: one request per second. Run again to refresh (existing pictures are kept).

Run: backend\\.venv\\Scripts\\python.exe backend\\scripts\\fetch_layouts.py
"""

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

SITE = "https://clashofclans-layouts.com"
OUT = Path(__file__).resolve().parents[2] / "data" / "layouts"
TOWN_HALLS = range(5, 20)
KINDS = {"war": "War", "farm": "Farming", "hybrid": "Hybrid"}
UA = {"User-Agent": "ClashForge-AI layout fetcher (open-source fan project)"}


def get(url: str) -> bytes:
    time.sleep(1)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()


def shrink(file: Path, width: int = 1600) -> None:
    """~900 KB -> ~250 KB: still sharp on a phone, light enough for the repo and the internet tunnel."""
    from PIL import Image  # backend venv

    with Image.open(file) as im:
        if im.width <= width:
            return
        small = im.convert("RGB").resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    small.save(file, "JPEG", quality=82, optimize=True)


def first_layout(th: int, kind: str) -> str | None:
    """Newest layout page of this kind, e.g. /plans/th_12/war_209.html."""
    try:
        page = get(f"{SITE}/plans/th_{th}/{kind}/").decode("utf-8", "replace")
    except OSError:
        return None  # the site has no such list for this TH (e.g. no hybrid at TH5)
    m = re.search(rf'href="(/plans/th_{th}/[a-z_]+_\d+\.html)"', page)
    return m.group(1) if m else None


def layout(th: int, kind: str, path: str) -> dict | None:
    page = get(SITE + path).decode("utf-8", "replace")
    link = re.search(r'https://link\.clashofclans\.com/[^"\']+', page)
    img = re.search(rf'(/pics/th{th}_plans/[a-z_]+/original/[^"\']+\.(?:jpg|jpeg|png|webp))', page)
    title = re.search(r"<h1[^>]*>([^<]+)", page)
    if not (link and img):
        return None
    name = Path(urllib.parse.urlparse(img.group(1)).path).name
    file = OUT / f"th{th}" / name
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(get(SITE + img.group(1)))
    shrink(file)
    return {
        "id": file.stem, "town_hall": th, "type": KINDS[kind],
        "title": re.sub(r"\s+", " ", title.group(1)).strip() if title else f"TH{th} {KINDS[kind]} base",
        "copy_link": link.group(0).replace("&amp;", "&"),
        "image": f"th{th}/{name}", "source": SITE + path,
    }


def main() -> None:
    found = []
    for th in TOWN_HALLS:
        for kind in KINDS:
            path = first_layout(th, kind)
            item = layout(th, kind, path) if path else None
            print(f"TH{th} {kind}: {item['id'] if item else 'none'}")
            if item and all(f["id"] != item["id"] for f in found):  # the hybrid list can repeat the farm base
                found.append(item)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "layouts.json").write_text(json.dumps(found, indent=1), encoding="utf-8")
    print(f"{len(found)} layouts in {OUT}")


if __name__ == "__main__":
    main()
