"""Trained YOLO defense detector (ONNX) used by the Scout: the LLM describes the base, this counts the defenses.

Model: models/coc_defenses.onnx, trained in E:/coc-detector (YOLO11s, 1024 px). Output [1, 4 + classes, boxes].
"""

import ast
import math
from functools import lru_cache

import numpy as np
import onnxruntime as ort
from PIL import Image

from app.schemas.battle import DefenseDetection

CONF_THRESHOLD = 0.35
IOU_THRESHOLD = 0.7  # same default as ultralytics predict, so counts match the training-side detect.py

# class id -> (display name, category, threat)
CLASS_INFO: dict[str, tuple[str, str, str]] = {
    "ad": ("Air Defense", "air", "medium"),
    "airsweeper": ("Air Sweeper", "air", "low"),
    "bombtower": ("Bomb Tower", "splash", "medium"),
    "canon": ("Cannon", "point", "low"),
    "clancastle": ("Clan Castle", "clan_castle", "medium"),
    "eagle": ("Eagle Artillery", "core", "high"),
    "inferno": ("Inferno Tower", "point", "high"),
    "kingpad": ("Barbarian King", "hero", "medium"),
    "mortar": ("Mortar", "splash", "low"),
    "queenpad": ("Archer Queen", "hero", "high"),
    "rcpad": ("Royal Champion", "hero", "medium"),
    "scattershot": ("Scattershot", "splash", "high"),
    "th13": ("Town Hall", "core", "high"),
    "townhall": ("Town Hall", "core", "high"),
    "wardenpad": ("Grand Warden", "hero", "medium"),
    "wizztower": ("Wizard Tower", "splash", "medium"),
    "xbow": ("X-Bow", "point", "high"),
}
COMPASS = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"]


@lru_cache(maxsize=2)
def _load(path: str) -> tuple[ort.InferenceSession, list[str], int]:
    session = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
    meta = session.get_modelmeta().custom_metadata_map
    names = ast.literal_eval(meta["names"])  # "{0: 'ad', ...}" written by ultralytics export
    size = int(ast.literal_eval(meta.get("imgsz", "[1024, 1024]"))[0])
    return session, [names[i] for i in range(len(names))], size


def _bilinear(a: np.ndarray, nw: int, nh: int) -> np.ndarray:
    """OpenCV INTER_LINEAR (no antialiasing). PIL's resize antialiases and changed detections on 10 of 16 test images."""
    h, w = a.shape[:2]

    def axis(n: int, src: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        s = np.clip((np.arange(n) + 0.5) * (src / n) - 0.5, 0, src - 1)
        i0 = np.floor(s).astype(np.int64)
        wt = np.rint((s - i0) * 2048).astype(np.int64)  # OpenCV fixed-point weights (11 bits)
        return i0, np.minimum(i0 + 1, src - 1), wt

    x0, x1, wx = axis(nw, w)
    y0, y1, wy = axis(nh, h)
    a = a.astype(np.int64)
    cols = a[:, x0] * (2048 - wx)[None, :, None] + a[:, x1] * wx[None, :, None]  # horizontal pass first
    out = ((2048 - wy)[:, None, None] * (cols[y0] >> 4) >> 16) + (wy[:, None, None] * (cols[y1] >> 4) >> 16)
    return ((out + 2) >> 2).astype(np.uint8)


def _letterbox(img: Image.Image, size: int) -> tuple[np.ndarray, float, int, int]:
    """Same letterbox as ultralytics: scale to fit, pad centred with grey 114."""
    w, h = img.size
    r = min(size / w, size / h)
    nw, nh = round(w * r), round(h * r)
    left, top = round((size - nw) / 2 - 0.1), round((size - nh) / 2 - 0.1)
    canvas = np.full((size, size, 3), 114, np.uint8)
    canvas[top:top + nh, left:left + nw] = _bilinear(np.asarray(img), nw, nh)
    return canvas.transpose(2, 0, 1)[None].astype(np.float32) / 255.0, r, left, top


def _nms(boxes: np.ndarray, scores: np.ndarray, iou: float) -> list[int]:
    order, keep = scores.argsort()[::-1], []
    area = (boxes[:, 2] - boxes[:, 0]) * (boxes[:, 3] - boxes[:, 1])
    while order.size:
        i, rest = order[0], order[1:]
        keep.append(int(i))
        xx1 = np.maximum(boxes[i, 0], boxes[rest, 0])
        yy1 = np.maximum(boxes[i, 1], boxes[rest, 1])
        xx2 = np.minimum(boxes[i, 2], boxes[rest, 2])
        yy2 = np.minimum(boxes[i, 3], boxes[rest, 3])
        inter = np.clip(xx2 - xx1, 0, None) * np.clip(yy2 - yy1, 0, None)
        order = rest[inter / (area[i] + area[rest] - inter + 1e-9) <= iou]
    return keep


@lru_cache(maxsize=8)  # the bubble checks "is this a base?" before the Scout runs: detect once per screenshot
def detect(model_path: str, image_path: str) -> list[dict]:
    """Return boxes in original-image pixels: [{label, score, box: (x1, y1, x2, y2)}]."""
    session, names, size = _load(model_path)
    img = Image.open(image_path).convert("RGB")
    x, r, left, top = _letterbox(img, size)
    pred = session.run(None, {session.get_inputs()[0].name: x})[0][0].T  # [boxes, 4 + classes]
    cls = pred[:, 4:].argmax(1)
    score = pred[:, 4:].max(1)
    m = score >= CONF_THRESHOLD
    pred, cls, score = pred[m], cls[m], score[m]
    cx, cy, w, h = pred[:, 0], pred[:, 1], pred[:, 2], pred[:, 3]
    boxes = np.stack([cx - w / 2 - left, cy - h / 2 - top, cx + w / 2 - left, cy + h / 2 - top], 1) / r
    out = []
    for c in np.unique(cls):
        idx = np.where(cls == c)[0]
        for k in _nms(boxes[idx], score[idx], IOU_THRESHOLD):
            i = idx[k]
            out.append({"label": names[int(c)], "score": float(score[i]), "box": tuple(float(v) for v in boxes[i])})
    return sorted(out, key=lambda d: -d["score"])


def _sector(px: float, py: float, cx: float, cy: float, radius: float) -> str:
    dx, dy = px - cx, py - cy
    if math.hypot(dx, dy) < 0.25 * radius:
        return "Center Core"
    angle = math.degrees(math.atan2(dx, -dy)) % 360  # 0 = up (12 o'clock), clockwise
    hour = round(angle / 30) % 12 or 12
    return f"{hour} o'clock / {COMPASS[round(angle / 45) % 8]}"


def to_defenses(detections: list[dict]) -> list[DefenseDetection]:
    """Map detector boxes to the Scout schema; sectors are relative to the centre of the detected base."""
    if not detections:
        return []
    # A base has one Town Hall and one Eagle: keep the surest box (live TH17 run read a decoration as a 2nd Town Hall).
    best: dict[str, dict] = {}
    for d in detections:
        name = CLASS_INFO.get(d["label"], (d["label"],))[0]
        if name in ("Town Hall", "Eagle Artillery") and (name not in best or d["score"] > best[name]["score"]):
            best[name] = d
    detections = [d for d in detections
                  if CLASS_INFO.get(d["label"], (d["label"],))[0] not in best or d is best[CLASS_INFO[d["label"]][0]]]
    centres = [((d["box"][0] + d["box"][2]) / 2, (d["box"][1] + d["box"][3]) / 2) for d in detections]
    cx = sum(p[0] for p in centres) / len(centres)
    cy = sum(p[1] for p in centres) / len(centres)
    radius = max(math.hypot(p[0] - cx, p[1] - cy) for p in centres) or 1.0
    out = []
    for d, (px, py) in zip(detections, centres):
        name, category, threat = CLASS_INFO.get(d["label"], (d["label"], "point", "medium"))
        x1, y1, x2, y2 = (round(v) for v in d["box"])
        out.append(DefenseDetection(
            name=name, category=category, sector=_sector(px, py, cx, cy, radius), threat_level=threat,
            confidence=round(d["score"], 2), evidence_note=f"YOLO detector box ({x1},{y1})-({x2},{y2}) px", box=[x1, y1, x2, y2],
        ))
    return out


def summary(defenses: list[DefenseDetection]) -> str:
    counts: dict[str, int] = {}
    for d in defenses:
        counts[d.name] = counts.get(d.name, 0) + 1
    return ", ".join(f"{n} x{c}" for n, c in sorted(counts.items())) or "no defenses detected"
