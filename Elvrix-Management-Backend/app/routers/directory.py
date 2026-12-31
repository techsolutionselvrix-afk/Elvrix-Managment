"""People, groups, holidays and schedule settings."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator, model_validator

from ..deps import Caller, caller, founder
from ..errors import ApiError, rename
from ..util import HHMM

router = APIRouter(prefix="/v1", tags=["directory"])

PERSON = "id,full_name,team_id,designation,is_active,role,group_id,avatar_path,joined_on,contact_email,phone"


@router.get("/people")
async def people(who: Caller = Depends(caller)) -> list[dict]:
    """Everyone the caller may see: the founder sees all, members their group."""
    rows: list[dict] = []
    while True:
        batch, _ = await who.db.select(
            "profiles",
            [
                ("select", PERSON),
                ("order", "full_name,id"),
                ("offset", str(len(rows))),
                ("limit", "1000"),
            ],
        )
        rows += batch
        if len(batch) < 1000:
            return rows


@router.get("/groups")
async def groups(who: Caller = Depends(caller)) -> list[dict]:
    rows, _ = await who.db.select("groups", [("select", "id,name,description"), ("order", "name")])
    return rows


class GroupIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str | None = Field(default=None, max_length=500)

    @field_validator("name", "description", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v


GROUP_ERRORS = {"DUPLICATE": "DUPLICATE_GROUP", "IN_USE": "GROUP_IN_USE"}


@router.post("/groups", status_code=201)
async def create_group(body: GroupIn, who: Caller = Depends(founder)) -> dict:
    try:
        rows = await who.db.insert("groups", body.model_dump())
    except ApiError as e:
        raise rename(e, GROUP_ERRORS) from e
    return rows[0]


@router.patch("/groups/{group_id}")
async def update_group(body: GroupIn, group_id: UUID, who: Caller = Depends(founder)) -> dict:
    try:
        rows = await who.db.update("groups", [("id", f"eq.{group_id}")], body.model_dump())
    except ApiError as e:
        raise rename(e, GROUP_ERRORS) from e
    if not rows:
        raise ApiError("NOT_FOUND")
    return rows[0]


@router.delete("/groups/{group_id}", status_code=204)
async def delete_group(group_id: UUID, who: Caller = Depends(founder)) -> None:
    try:
        rows = await who.db.delete("groups", [("id", f"eq.{group_id}")])
    except ApiError as e:
        raise rename(e, GROUP_ERRORS) from e
    if not rows:
        raise ApiError("NOT_FOUND")


@router.get("/holidays")
async def holidays(who: Caller = Depends(caller)) -> list[dict]:
    rows, _ = await who.db.select("holidays", [("select", "day,name"), ("order", "day")])
    return rows


class HolidayIn(BaseModel):
    day: date
    name: str = Field(min_length=1, max_length=80)


@router.post("/holidays", status_code=201)
async def add_holiday(body: HolidayIn, who: Caller = Depends(founder)) -> dict:
    try:
        rows = await who.db.insert("holidays", {"day": body.day.isoformat(), "name": body.name.strip()})
    except ApiError as e:
        raise rename(e, {"DUPLICATE": "DUPLICATE_HOLIDAY"}) from e
    return rows[0]


@router.delete("/holidays/{day}", status_code=204)
async def remove_holiday(day: date, who: Caller = Depends(founder)) -> None:
    rows = await who.db.delete("holidays", [("day", f"eq.{day.isoformat()}")])
    if not rows:
        raise ApiError("NOT_FOUND")


SETTINGS = "site_open,site_close,checkin_start,checkin_end,finalize_at,working_days,idea_cycle_days"


@router.get("/settings")
async def get_settings(who: Caller = Depends(founder)) -> dict:
    rows, _ = await who.db.select("settings", [("select", SETTINGS), ("id", "eq.true")])
    if not rows:
        raise ApiError("NOT_FOUND")
    row = rows[0]
    for key in ("site_open", "site_close", "checkin_start", "checkin_end", "finalize_at"):
        row[key] = row[key][:5]
    return row


class SettingsIn(BaseModel):
    site_open: str = Field(pattern=HHMM)
    site_close: str = Field(pattern=HHMM)
    checkin_start: str = Field(pattern=HHMM)
    checkin_end: str = Field(pattern=HHMM)
    finalize_at: str = Field(pattern=HHMM)
    working_days: list[int] = Field(min_length=1, max_length=7)
    idea_cycle_days: int = Field(ge=1, le=365)

    @field_validator("working_days")
    @classmethod
    def days(cls, v: list[int]) -> list[int]:
        if any(d < 1 or d > 7 for d in v):
            raise ValueError("Days are 1 (Monday) to 7 (Sunday).")
        return sorted(set(v))

    @model_validator(mode="after")
    def order(self) -> "SettingsIn":
        if not (
            self.site_open <= self.checkin_start < self.checkin_end < self.finalize_at <= self.site_close
        ):
            raise ValueError("Keep attendance and deadline in order within opening hours.")
        return self


@router.put("/settings")
async def save_settings(body: SettingsIn, who: Caller = Depends(founder)) -> dict:
    rows = await who.db.update("settings", [("id", "eq.true")], body.model_dump())
    if not rows:
        raise ApiError("NOT_FOUND")
    return await get_settings(who)
