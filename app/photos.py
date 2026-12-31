import uuid

from fastapi import UploadFile

from .errors import ApiError
from .supabase import Db
from .util import PHOTO_LIMIT, PHOTO_TYPES


async def store_photo(db: Db, owner_id: str, file: UploadFile) -> str:
    """Checks a profile photo and stores it in its owner's folder. Returns the path."""
    kind = (file.content_type or "").lower()
    extension = PHOTO_TYPES.get(kind)
    data = await file.read(PHOTO_LIMIT + 1)
    if not extension or not data or len(data) > PHOTO_LIMIT:
        raise ApiError("INVALID_PHOTO")
    path = f"{owner_id}/{uuid.uuid4()}.{extension}"
    await db.upload("avatars", path, data, kind)
    return path
