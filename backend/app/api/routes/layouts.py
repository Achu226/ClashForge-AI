"""Base layouts to copy, TH5-19, with the AI's pros/cons and best pick (data/layouts, see scripts/fetch_layouts.py)."""

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.core.config import PROJECT_ROOT
from app.core.errors import AppError
from app.services.layout_service import load

router = APIRouter(prefix="/api/v1/layouts", tags=["layouts"])
LAYOUTS = PROJECT_ROOT / "data" / "layouts"


@router.get("")
async def list_layouts(th: int | None = None) -> list[dict]:
    return load(LAYOUTS, th)


@router.get("/image/{th_dir}/{name}")
async def layout_image(th_dir: str, name: str) -> FileResponse:
    file = (LAYOUTS / th_dir / name).resolve()
    if not file.is_relative_to(LAYOUTS.resolve()) or not file.is_file():
        raise AppError(404, "LAYOUT_NOT_FOUND", "No such layout picture.")
    return FileResponse(file, media_type="image/jpeg", headers={"Cache-Control": "max-age=86400"})
