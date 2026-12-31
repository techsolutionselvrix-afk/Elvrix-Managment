from dataclasses import dataclass

from fastapi import Depends, Header, Request

from .errors import ApiError
from .supabase import Db, Supabase


def supabase(request: Request) -> Supabase:
    return request.app.state.supabase


@dataclass
class Caller:
    id: str
    email: str | None
    token: str
    db: Db


async def caller(
    authorization: str | None = Header(default=None),
    sb: Supabase = Depends(supabase),
) -> Caller:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise ApiError("SESSION_REQUIRED")
    token = token.strip()
    user = await sb.user_for(token)
    return Caller(id=user["id"], email=user.get("email"), token=token, db=sb.as_user(token))


async def founder(who: Caller = Depends(caller)) -> Caller:
    if await who.db.rpc("is_founder") is not True:
        raise ApiError("FOUNDER_ONLY")
    return who
