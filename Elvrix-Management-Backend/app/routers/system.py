from fastapi import APIRouter, Depends

from ..deps import supabase
from ..supabase import Supabase

router = APIRouter(tags=["system"])


@router.get("/health")
async def health() -> dict:
    return {"ok": True}


@router.get("/v1/clock")
async def clock(sb: Supabase = Depends(supabase)) -> dict:
    """Server time and today's schedule. Callable before sign-in."""
    return await sb.anon().rpc("get_clock")
