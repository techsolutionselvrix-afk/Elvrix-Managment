from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, UploadFile
from pydantic import BaseModel, EmailStr, Field, field_validator

from ..config import ist_today
from ..deps import Caller, caller, supabase
from ..errors import ApiError
from ..photos import store_photo
from ..supabase import Supabase
from ..util import MONTH, PAGE, money, month_range

router = APIRouter(prefix="/v1/me", tags=["me"])

PROFILE = (
    "id,role,team_id,must_change_password,full_name,designation,contact_email,phone,"
    "avatar_path,group_id,groups(name),joined_on,is_active"
)


@router.get("")
async def me(who: Caller = Depends(caller), sb: Supabase = Depends(supabase)) -> dict:
    """The signed-in person's profile. Errors tell the client to sign out."""
    rows, _ = await who.db.select("profiles", [("select", PROFILE), ("id", f"eq.{who.id}")])
    if not rows:
        # Members cannot read profiles outside site hours.
        clock = await sb.anon().rpc("get_clock")
        raise ApiError("SITE_CLOSED" if clock and clock.get("is_open") is False else "PROFILE_MISSING")
    row = rows[0]
    if not row["is_active"]:
        raise ApiError("INACTIVE")
    group = row.pop("groups", None) or {}
    row["group_name"] = group.get("name")
    row["email"] = who.email
    return row


@router.post("/check-in")
async def check_in(who: Caller = Depends(caller)) -> dict:
    """Records the check-in inside the window. It cannot be undone; repeats change nothing.

    A member becomes present only after a work update. "not_marked" means the window is closed.
    """
    return {"status": await who.db.rpc("check_in")}


@router.get("/dashboard")
async def dashboard(who: Caller = Depends(caller)) -> dict:
    data = await who.db.rpc("my_dashboard")
    data["received"] = money(data.get("received", 0))
    rows, _ = await who.db.select(
        "attendance",
        [
            ("select", "checked_in_at"),
            ("user_id", f"eq.{who.id}"),
            ("work_date", f"eq.{ist_today().isoformat()}"),
        ],
    )
    data["checked_in_at"] = rows[0]["checked_in_at"] if rows else None
    return data


@router.get("/attendance")
async def attendance(
    month: Annotated[str, Query(pattern=MONTH)], who: Caller = Depends(caller)
) -> list[dict]:
    start, end = month_range(month)
    rows, _ = await who.db.select(
        "attendance",
        [
            ("select", "work_date,status"),
            ("user_id", f"eq.{who.id}"),
            ("work_date", f"gte.{start}"),
            ("work_date", f"lt.{end}"),
            ("order", "work_date"),
        ],
    )
    return rows


@router.get("/payouts")
async def payouts(offset: Annotated[int, Query(ge=0)] = 0, who: Caller = Depends(caller)) -> dict:
    rows, total = await who.db.select(
        "payouts",
        [
            ("select", "id,amount,paid_on,note"),
            ("user_id", f"eq.{who.id}"),
            ("order", "paid_on.desc,created_at.desc,id.desc"),
            ("offset", str(offset)),
            ("limit", str(PAGE)),
        ],
        count=True,
    )
    items = [{**r, "amount": money(r["amount"])} for r in rows]
    more = total is not None and offset + PAGE < total
    return {"items": items, "next_offset": offset + PAGE if more else None}


class ProfileIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    contact_email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=20)
    avatar_path: str | None = None

    @field_validator("full_name", "phone", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v

    @field_validator("contact_email", "phone", mode="before")
    @classmethod
    def empty(cls, v: object) -> object:
        return None if isinstance(v, str) and not v.strip() else v


@router.patch("/profile")
async def update_profile(body: ProfileIn, who: Caller = Depends(caller)) -> dict:
    if body.avatar_path and not body.avatar_path.startswith(who.id + "/"):
        raise ApiError("INVALID_PHOTO")
    await who.db.rpc(
        "update_my_profile",
        {
            "p_full_name": body.full_name,
            "p_contact_email": body.contact_email,
            "p_phone": body.phone,
            "p_avatar_path": body.avatar_path,
        },
    )
    return {"ok": True}


@router.post("/avatar")
async def upload_avatar(file: UploadFile = File(...), who: Caller = Depends(caller)) -> dict:
    """Stores a profile photo and returns its path for PATCH /v1/me/profile."""
    return {"path": await store_photo(who.db, who.id, file)}


class PasswordIn(BaseModel):
    current_password: str | None = None
    new_password: str = Field(min_length=10, max_length=72)


@router.post("/password")
async def change_password(
    body: PasswordIn, who: Caller = Depends(caller), sb: Supabase = Depends(supabase)
) -> dict:
    """First sign-in needs no current password; later changes do."""
    rows, _ = await who.db.select("profiles", [("select", "must_change_password"), ("id", f"eq.{who.id}")])
    if not rows:
        raise ApiError("PROFILE_MISSING")
    if not rows[0]["must_change_password"]:
        if not body.current_password or not who.email:
            raise ApiError("WRONG_PASSWORD")
        if not await sb.password_ok(who.email, body.current_password):
            raise ApiError("WRONG_PASSWORD")
    service = sb.service()
    await sb.set_own_password(who.token, body.new_password)
    # Only the server may clear this, so the temporary password cannot be kept.
    await service.update("profiles", [("id", f"eq.{who.id}")], {"must_change_password": False})
    return {"ok": True}
