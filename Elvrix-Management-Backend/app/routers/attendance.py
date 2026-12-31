"""Founder attendance views, corrections and the monthly report."""

import asyncio
import csv
import io
from datetime import date, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

from ..config import ist_today
from ..deps import Caller, founder
from ..errors import ApiError
from ..util import MONTH, money, month_range

router = APIRouter(prefix="/v1", tags=["attendance"])


@router.get("/founder/dashboard")
async def dashboard(who: Caller = Depends(founder)) -> dict:
    data = await who.db.rpc("founder_dashboard")
    for key in ("my_received", "company_income", "company_expense", "paid_to_people", "company_balance"):
        data[key] = money(data.get(key, 0))
    data["today"] = data.get("today") or {}
    return data


@router.get("/attendance/day/{day}")
async def day(day: date, who: Caller = Depends(founder)) -> list[dict]:
    return await who.db.rpc("attendance_on", {"p_day": day.isoformat()})


@router.get("/attendance/changes/{user_id}")
async def changes(user_id: UUID, who: Caller = Depends(founder)) -> list[dict]:
    rows, _ = await who.db.select(
        "attendance_changes",
        [
            ("select", "id,work_date,old_status,new_status,reason,changed_at"),
            ("user_id", f"eq.{user_id}"),
            ("order", "changed_at.desc"),
            ("limit", "100"),
        ],
    )
    return rows


class Correction(BaseModel):
    user_id: UUID
    day: date
    status: Literal["present", "absent"]
    reason: str = Field(min_length=3, max_length=300)


@router.put("/attendance")
async def correct(body: Correction, who: Caller = Depends(founder)) -> dict:
    if body.day > ist_today():
        raise ApiError("FUTURE_DATE")
    await who.db.rpc(
        "set_attendance",
        {
            "p_user": str(body.user_id),
            "p_day": body.day.isoformat(),
            "p_status": body.status,
            "p_reason": body.reason.strip(),
        },
    )
    return {"ok": True}


SHORT = {"present": "P", "absent": "A", "pending": "W", "day_off": "Off", "not_marked": "-"}


async def month_matrix(who: Caller, month: str) -> tuple[list[str], list[dict]]:
    start, end = month_range(month)
    last = min(date.fromisoformat(end) - timedelta(days=1), ist_today())
    days = []
    current = date.fromisoformat(start)
    while current <= last:
        days.append(current.isoformat())
        current += timedelta(days=1)
    gate = asyncio.Semaphore(6)

    async def load(d: str) -> list[dict]:
        async with gate:
            return await who.db.rpc("attendance_on", {"p_day": d})

    results = await asyncio.gather(*(load(d) for d in days))
    people, _ = await who.db.select("profiles", [("select", "id,team_id")])
    team_ids = {p["id"]: p["team_id"] for p in people}
    rows: dict[str, dict] = {}
    for d, entries in zip(days, results, strict=True):
        for e in entries:
            row = rows.setdefault(
                e["user_id"],
                {
                    "user_id": e["user_id"],
                    "name": e["full_name"],
                    "team_id": team_ids.get(e["user_id"], ""),
                    "group": e["group_name"] or ("Founder" if e["role"] == "founder" else ""),
                    "days": {},
                },
            )
            row["days"][d] = e["status"]
    result = []
    for row in sorted(rows.values(), key=lambda r: (r["group"] != "Founder", r["name"].lower())):
        statuses = list(row["days"].values())
        row["present"] = statuses.count("present")
        row["absent"] = statuses.count("absent")
        result.append(row)
    return days, result


@router.get("/attendance/report")
async def report(
    month: Annotated[str, Query(pattern=MONTH)],
    format: Literal["json", "csv"] = "json",
    who: Caller = Depends(founder),
):
    """Monthly attendance for everyone, as JSON or a CSV for Excel."""
    days, rows = await month_matrix(who, month)
    if format == "json":
        return {"month": month, "days": days, "rows": rows}
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Name", "Team ID", "Group", *[d[8:] for d in days], "Present", "Absent"])
    for r in rows:
        writer.writerow(
            [
                r["name"],
                r["team_id"],
                r["group"],
                *[SHORT.get(r["days"].get(d, ""), "") for d in days],
                r["present"],
                r["absent"],
            ]
        )
    return Response(
        content="\ufeff" + out.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="elvrix-attendance-{month}.csv"'},
    )
