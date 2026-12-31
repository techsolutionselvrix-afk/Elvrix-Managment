"""Founder-only member administration. Uses the secret key for Auth."""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from ..deps import Caller, founder, supabase
from ..errors import ApiError
from ..photos import store_photo
from ..supabase import Supabase
from ..util import team_email, temporary_password

router = APIRouter(prefix="/v1/members", tags=["members"])
log = logging.getLogger("elvrix.members")


class MemberIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    designation: str | None = Field(default=None, max_length=80)
    group_id: UUID

    @field_validator("full_name", "designation", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v


class MemberPatch(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=80)
    designation: str | None = Field(default=None, max_length=80)
    group_id: UUID | None = None
    is_active: bool | None = None
    contact_email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("contact_email", "phone", mode="before")
    @classmethod
    def blank(cls, v: object) -> object:
        return (v.strip() or None) if isinstance(v, str) else v

    @model_validator(mode="after")
    def something(self) -> "MemberPatch":
        if not self.model_fields_set:
            raise ValueError("Nothing to change.")
        return self


@router.post("", status_code=201)
async def create_member(
    body: MemberIn, who: Caller = Depends(founder), sb: Supabase = Depends(supabase)
) -> dict:
    """Creates the login and profile. The password is shown once and never stored."""
    service = sb.service()
    groups, _ = await who.db.select("groups", [("select", "id"), ("id", f"eq.{body.group_id}")])
    if not groups:
        raise ApiError("NOT_FOUND", message="Choose an existing group.")
    team_id = await service.rpc("next_team_id")
    if not isinstance(team_id, str):
        raise ApiError("CREATE_FAILED", 502)
    password = temporary_password()
    created = await sb.admin(
        "POST",
        "/users",
        {
            "email": team_email(team_id, sb.settings.team_email_domain),
            "password": password,
            "email_confirm": True,
        },
    )
    if created.status_code >= 400:
        log.warning("auth create failed for %s: %s", team_id, created.status_code)
        raise ApiError("CREATE_FAILED", 502)
    user_id = created.json().get("id") or created.json().get("user", {}).get("id")
    try:
        await service.insert(
            "profiles",
            {
                "id": user_id,
                "team_id": team_id,
                "role": "member",
                "full_name": body.full_name,
                "designation": body.designation or None,
                "group_id": str(body.group_id),
                "must_change_password": True,
            },
        )
    except ApiError as e:
        # Do not leave a login without a profile behind.
        await sb.admin("DELETE", f"/users/{user_id}")
        raise ApiError("CREATE_FAILED", 502) from e
    return {"id": user_id, "team_id": team_id, "password": password}


@router.patch("/{member_id}")
async def update_member(member_id: UUID, body: MemberPatch, who: Caller = Depends(founder)) -> dict:
    changes = body.model_dump(exclude_unset=True, mode="json")
    if "designation" in changes:
        changes["designation"] = (changes["designation"] or "").strip() or None
    if "full_name" in changes and changes["full_name"]:
        changes["full_name"] = changes["full_name"].strip()
    rows = await who.db.update("profiles", [("id", f"eq.{member_id}"), ("role", "eq.member")], changes)
    if not rows:
        raise ApiError("NOT_FOUND")
    return {"ok": True}


@router.post("/{member_id}/avatar")
async def upload_member_avatar(
    member_id: UUID,
    file: UploadFile = File(...),
    who: Caller = Depends(founder),
    sb: Supabase = Depends(supabase),
) -> dict:
    """Replaces a member's photo. It is stored in the member's own folder."""
    member = [("id", f"eq.{member_id}"), ("role", "eq.member")]
    rows, _ = await who.db.select("profiles", [("select", "id"), *member])
    if not rows:
        raise ApiError("NOT_FOUND")
    # Storage lets people write only to their own folder, so the server does it.
    path = await store_photo(sb.service(), str(member_id), file)
    await who.db.update("profiles", member, {"avatar_path": path})
    return {"path": path}


@router.post("/{member_id}/reset-password")
async def reset_password(
    member_id: UUID, who: Caller = Depends(founder), sb: Supabase = Depends(supabase)
) -> dict:
    service = sb.service()
    rows, _ = await service.select(
        "profiles",
        [
            ("select", "team_id,must_change_password"),
            ("id", f"eq.{member_id}"),
            ("role", "eq.member"),
        ],
    )
    if not rows:
        raise ApiError("NOT_FOUND")
    member = rows[0]
    team_id = str(member["team_id"])
    found = await sb.admin("GET", f"/users/{member_id}")
    if found.status_code == 404:
        raise ApiError("AUTH_MISSING", 409, f"No login exists for {team_id}. No account was recreated.")
    if found.status_code >= 400:
        raise ApiError("RESET_FAILED", 502)
    email = (found.json().get("email") or "").lower()
    if email != team_email(team_id, sb.settings.team_email_domain):
        raise ApiError("RESET_FAILED", 409)
    password = temporary_password()
    # Require a change at next sign-in before issuing the temporary password.
    await service.update("profiles", [("id", f"eq.{member_id}")], {"must_change_password": True})
    updated = await sb.admin("PUT", f"/users/{member_id}", {"password": password})
    if updated.status_code >= 400:
        if not member["must_change_password"]:
            await service.update("profiles", [("id", f"eq.{member_id}")], {"must_change_password": False})
        raise ApiError("RESET_FAILED", 502)
    return {"id": str(member_id), "team_id": team_id, "password": password}
