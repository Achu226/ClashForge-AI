"""What a Clash of Clans screenshot shows, by pixels (no LLM), and crops of its HUD for the vision model.

The vision LLM guessed "home village" (with made-up numbers) for the Supercell loading screen, so the screen type is
decided here: the home village always shows two big yellow buttons, Battle (bottom-left) and Build (bottom-right).
Boxes are fractions of a landscape screen; measured on 20:9 phone captures (home ~0.65 yellow, other screens 0.0).
"""

import base64
import io

import numpy as np
from PIL import Image

BATTLE_BUTTON = (0.05, 0.80, 0.13, 0.97)
BUILD_BUTTON = (0.875, 0.80, 0.95, 0.97)
RESOURCE_BARS = (0.80, 0.02, 0.96, 0.29)  # gold, elixir, dark elixir, gems (top-right)
BUILDER_COUNTER = (0.87, 0.71, 0.955, 0.81)  # "free/total" under the builder's face


def _yellow(a: np.ndarray, box: tuple[float, float, float, float]) -> float:
    h, w = a.shape[:2]
    r = a[int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)].astype(int)
    if r.size == 0:
        return 0.0
    return float(((r[..., 0] > 200) & (r[..., 1] > 150) & (r[..., 2] < 90) & (r[..., 0] - r[..., 2] > 140)).mean())


def is_home_village(image_path: str) -> bool:
    a = np.asarray(Image.open(image_path).convert("RGB"))
    if a.shape[1] < a.shape[0]:  # the game runs in landscape; a portrait shot is another app
        return False
    return _yellow(a, BATTLE_BUTTON) > 0.3 and _yellow(a, BUILD_BUTTON) > 0.3


def crop_jpeg(image_path: str, box: tuple[float, float, float, float], scale: float = 1.0) -> str:
    """Base64 JPEG of one HUD region (the model reads digits far better from a crop than from the full screen)."""
    img = Image.open(image_path).convert("RGB")
    w, h = img.size
    c = img.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    if scale != 1.0:
        c = c.resize((int(c.width * scale), int(c.height * scale)))
    buf = io.BytesIO()
    c.save(buf, "JPEG", quality=90)
    return base64.b64encode(buf.getvalue()).decode("ascii")
