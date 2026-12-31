"""Work updates, their files, and project ideas."""

import logging
import uuid
from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, UploadFile
from pydantic import BaseModel, Field, field_validator

from ..config import ist_today
from ..deps import Caller, caller, supabase
from ..errors import ApiError
from ..supabase import Supabase
from ..util import PAGE, WORK_FILE_LIMIT, WORK_FILE_TYPES

router = APIRouter(prefix="/v1", tags=["work"])
log = logging.getLogger("elvrix.work")

UPDATE = (
    "id,user_id,work_date,title,note,follow_up_on,follow_up_note,created_at,"
    "work_files(path,file_name),profiles!inner(full_name,avatar_path,group_id)"
)


@router.get("/updates")
async def updates(
    who_id: Annotated[UUID | None, Query(alias="who")] = None,
    group: UUID | None = None,
    day: Annotated[date | None, Query(alias="date")] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    caller_: Caller = Depends(caller),
) -> dict:
    params = [("select", UPDATE)]
    if who_id:
        params.append(("user_id", f"eq.{who_id}"))
    if group:
        params.append(("profiles.group_id", f"eq.{group}"))
    if day:
        params.append(("work_date", f"eq.{day.isoformat()}"))
    params += [
        ("order", "created_at.desc,id.desc"),
        ("offset", str(offset)),
        ("limit", str(PAGE)),
    ]
    rows, _ = await caller_.db.select("work_updates", params)
    return {"items": rows, "next_offset": offset + PAGE if len(rows) == PAGE else None}


@router.post("/updates/files", status_code=201)
async def upload_work_file(file: UploadFile = File(...), who: Caller = Depends(caller)) -> dict:
    """Stores one attachment. Send the returned path with POST /v1/updates."""
    name = (file.filename or "").strip().replace("/", "_").replace("\\", "_")[:150]
    extension = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if extension not in WORK_FILE_TYPES:
        raise ApiError("FILE_TYPE")
    data = await file.read(WORK_FILE_LIMIT + 1)
    if len(data) > WORK_FILE_LIMIT:
        raise ApiError("FILE_TOO_LARGE", 413)
    if not data:
        raise ApiError("FILE_NOT_FOUND")
    path = f"{who.id}/{ist_today().isoformat()}/{uuid.uuid4()}.{extension}"
    await who.db.upload("work-files", path, data, WORK_FILE_TYPES[extension])
    return {"path": path, "file_name": name}


class FileRef(BaseModel):
    path: str = Field(min_length=1, max_length=300)
    file_name: str = Field(min_length=1, max_length=150)


class UpdateIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    note: str | None = Field(default=None, max_length=5000)
    follow_up_on: date | None = None
    follow_up_note: str | None = Field(default=None, max_length=300)
    files: list[FileRef] = Field(default_factory=list, max_length=5)

    @field_validator("title", "note", "follow_up_note", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        if isinstance(v, str):
            v = v.strip()
            return v or None
        return v


@router.post("/updates", status_code=201)
async def submit_update(
    body: UpdateIn, who: Caller = Depends(caller), sb: Supabase = Depends(supabase)
) -> dict:
    """Saves the update and confirms today's pending attendance."""
    paths = [f.path for f in body.files]
    if any(not p.startswith(who.id + "/") for p in paths):
        raise ApiError("FILE_NOT_FOUND")
    if not body.note and not body.files:
        raise ApiError("NOTE_OR_FILE_REQUIRED")
    if body.follow_up_on and body.follow_up_on < ist_today():
        raise ApiError("PAST_DATE")
    try:
        update_id = await who.db.rpc(
            "submit_work_update",
            {
                "p_title": body.title,
                "p_note": body.note,
                "p_follow_up_on": body.follow_up_on.isoformat() if body.follow_up_on else None,
                "p_follow_up_note": body.follow_up_note,
                "p_files": [f.model_dump() for f in body.files],
            },
        )
    except ApiError as e:
        # A rejected update must not leave its uploaded files behind.
        if e.status < 500 and paths and sb.has_service:
            try:
                await sb.service().remove("work-files", paths)
            except ApiError:
                log.warning("could not remove %d orphaned files", len(paths))
        raise
    return {"id": update_id}


@router.get("/files/url")
async def file_url(
    bucket: Literal["work-files", "avatars"], path: str, who: Caller = Depends(caller)
) -> dict:
    """A five minute link. Storage policies decide whether the caller may read it."""
    return {"url": await who.db.signed_url(bucket, path, 300)}


# Ideas -----------------------------------------------------------------------


class IdeaIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=20, max_length=5000)
    market_need: str = Field(min_length=20, max_length=5000)
    profit_plan: str = Field(min_length=20, max_length=5000)

    @field_validator("*", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v


@router.get("/ideas")
async def ideas(only_founder: bool = False, who: Caller = Depends(caller)) -> list[dict]:
    return await who.db.rpc("list_ideas", {"p_only_founder": only_founder})


@router.post("/ideas", status_code=201)
async def add_idea(body: IdeaIn, who: Caller = Depends(caller)) -> dict:
    rows = await who.db.insert("project_ideas", body.model_dump())
    return {"id": rows[0]["id"]}


@router.patch("/ideas/{idea_id}")
async def edit_idea(idea_id: UUID, body: IdeaIn, who: Caller = Depends(caller)) -> dict:
    rows = await who.db.update("project_ideas", [("id", f"eq.{idea_id}")], body.model_dump())
    if not rows:
        raise ApiError("NOT_FOUND")
    return {"id": rows[0]["id"]}


@router.delete("/ideas/{idea_id}", status_code=204)
async def delete_idea(idea_id: UUID, who: Caller = Depends(caller)) -> None:
    rows = await who.db.delete("project_ideas", [("id", f"eq.{idea_id}")])
    if not rows:
        raise ApiError("NOT_FOUND")
