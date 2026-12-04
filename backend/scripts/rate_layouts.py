"""Rate every downloaded base layout with the Scout's defense detector; stores pros/cons/score in layouts.json.

Run after fetch_layouts.py:  backend\\.venv\\Scripts\\python.exe backend\\scripts\\rate_layouts.py
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.ai.detector import detect, to_defenses  # noqa: E402
from app.services.layout_service import rate  # noqa: E402

LAYOUTS = ROOT / "data" / "layouts"
MODEL = ROOT / "models" / "coc_defenses.onnx"


def main() -> None:
    file = LAYOUTS / "layouts.json"
    items = json.loads(file.read_text(encoding="utf-8"))
    for x in items:
        defs = to_defenses(detect(str(MODEL), str(LAYOUTS / x["image"])))
        x["analysis"] = rate(defs, x["town_hall"], x["type"])
        a = x["analysis"]
        print(f"TH{x['town_hall']:>2} {x['type']:<8} {x['id']:<18} " + (f"score {a['score']}" if a["rated"] else "not rated"))
    file.write_text(json.dumps(items, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
