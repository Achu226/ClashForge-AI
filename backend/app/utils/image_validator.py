"""Image upload validation and safe disk persistence using Pillow."""

from io import BytesIO
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import UploadFile
from PIL import Image, UnidentifiedImageError

from app.core.errors import AppError
from app.schemas.battle import ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, BaseScreenshotMeta

_FORMAT_TO_MIME: dict[str, Literal["image/png", "image/jpeg", "image/webp"]] = {
    "PNG": "image/png",
    "JPEG": "image/jpeg",
    "WEBP": "image/webp",
}

_MIME_TO_EXT: dict[str, str] = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
}


def validate_and_save_image_bytes(
    raw_bytes: bytes,
    original_filename: str,
    declared_content_type: str | None,
    upload_dir: Path,
) -> BaseScreenshotMeta:
    """Validate raw image bytes via Pillow and persist safely to upload_dir."""
    if not raw_bytes:
        raise AppError(400, "EMPTY_FILE", "Uploaded screenshot file is empty.")

    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise AppError(
            413,
            "FILE_TOO_LARGE",
            f"Image exceeds maximum allowed size of {MAX_IMAGE_BYTES // (1024 * 1024)} MB.",
            {"max_bytes": MAX_IMAGE_BYTES, "received_bytes": len(raw_bytes)},
        )

    if declared_content_type and declared_content_type not in ALLOWED_IMAGE_TYPES:
        raise AppError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Only PNG, JPEG, and WEBP base screenshots are supported.",
            {"allowed": list(ALLOWED_IMAGE_TYPES), "received": declared_content_type},
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(BytesIO(raw_bytes)) as verified_img:
            fmt = (verified_img.format or "").upper()
            width, height = verified_img.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise AppError(
            400,
            "INVALID_IMAGE",
            "Uploaded file is not a valid or readable image.",
            {"reason": str(exc)},
        ) from exc

    mime_type = _FORMAT_TO_MIME.get(fmt)
    if mime_type is None:
        raise AppError(
            415,
            "UNSUPPORTED_IMAGE_FORMAT",
            "Decoded image format must be PNG, JPEG, or WEBP.",
            {"detected_format": fmt},
        )

    if width < 64 or height < 64:
        raise AppError(
            400,
            "IMAGE_TOO_SMALL",
            "Screenshot dimensions must be at least 64x64 pixels.",
            {"width": width, "height": height},
        )

    upload_dir.mkdir(parents=True, exist_ok=True)
    upload_id = uuid4().hex[:12]
    ext = _MIME_TO_EXT[mime_type]
    safe_name = Path(original_filename or f"base.{ext}").name
    stored_path = (upload_dir / f"{upload_id}.{ext}").resolve()
    stored_path.write_bytes(raw_bytes)

    return BaseScreenshotMeta(
        upload_id=upload_id,
        filename=safe_name,
        content_type=mime_type,
        size_bytes=len(raw_bytes),
        width=width,
        height=height,
        stored_path=str(stored_path),
    )


async def validate_and_save_upload(file: UploadFile, upload_dir: Path) -> BaseScreenshotMeta:
    """Read an incoming FastAPI UploadFile with size guard and validate it."""
    chunks: list[bytes] = []
    total = 0
    chunk_size = 1024 * 1024  # 1 MB
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_IMAGE_BYTES:
            raise AppError(
                413,
                "FILE_TOO_LARGE",
                f"Image exceeds maximum allowed size of {MAX_IMAGE_BYTES // (1024 * 1024)} MB.",
                {"max_bytes": MAX_IMAGE_BYTES},
            )
        chunks.append(chunk)

    return validate_and_save_image_bytes(
        raw_bytes=b"".join(chunks),
        original_filename=file.filename or "screenshot.png",
        declared_content_type=file.content_type,
        upload_dir=upload_dir,
    )
