"""Company income, expenses and money paid to people. Founder only.

Amounts travel as decimal rupees (e.g. 1050.5) and are stored as numeric(12,2).
"""

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, field_validator, model_validator

from ..config import ist_today
from ..deps import Caller, founder
from ..errors import ApiError
from ..util import MONTH, PAGE, money, month_range

router = APIRouter(prefix="/v1/payments", tags=["payments"])
Kind = Literal["income", "expense", "payout"]


def table(kind: str) -> tuple[str, str]:
    return ("payouts", "paid_on") if kind == "payout" else ("company_transactions", "happened_on")


def shape(row: dict, kind: str) -> dict:
    return {
        "id": row["id"],
        "kind": kind,
        "amount": money(row["amount"]),
        "day": row["paid_on"] if kind == "payout" else row["happened_on"],
        "note": row.get("note") or "",
        "user_id": row.get("user_id"),
    }


@router.get("")
async def list_entries(
    kind: Kind,
    month: Annotated[str | None, Query(pattern=MONTH)] = None,
    user_id: UUID | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    who: Caller = Depends(founder),
) -> dict:
    name, column = table(kind)
    params: list[tuple[str, str]] = [("select", "*")]
    if kind != "payout":
        params.append(("kind", f"eq.{kind}"))
    elif user_id:
        params.append(("user_id", f"eq.{user_id}"))
    if month:
        start, end = month_range(month)
        params += [(column, f"gte.{start}"), (column, f"lt.{end}")]
    params += [
        ("order", f"{column}.desc,created_at.desc,id.desc"),
        ("offset", str(offset)),
        ("limit", str(PAGE)),
    ]
    rows, total = await who.db.select(name, params, count=True)
    more = total is not None and offset + PAGE < total
    return {
        "items": [shape(r, kind) for r in rows],
        "total": total,
        "next_offset": offset + PAGE if more else None,
    }


class EntryIn(BaseModel):
    kind: Kind
    amount: Decimal = Field(gt=0, le=Decimal("9999999999.99"), decimal_places=2)
    day: date
    note: str | None = Field(default=None, max_length=300)
    user_id: UUID | None = None
    # Lets a client retry after a lost response without saving twice.
    id: UUID | None = None

    @field_validator("note", mode="before")
    @classmethod
    def strip(cls, v: object) -> object:
        return (v.strip() or None) if isinstance(v, str) else v

    @model_validator(mode="after")
    def rules(self) -> "EntryIn":
        if self.day > ist_today():
            raise ValueError("The date cannot be in the future.")
        if self.kind == "payout" and not self.user_id:
            raise ValueError("Choose the person who was paid.")
        if self.kind != "payout" and not self.note:
            raise ValueError("Enter a note.")
        return self

    def values(self) -> dict:
        common = {"amount": str(self.amount), "note": self.note}
        if self.kind == "payout":
            return {**common, "user_id": str(self.user_id), "paid_on": self.day.isoformat()}
        return {**common, "kind": self.kind, "happened_on": self.day.isoformat()}


@router.post("", status_code=201)
async def add_entry(body: EntryIn, who: Caller = Depends(founder)) -> dict:
    name, _ = table(body.kind)
    values = body.values()
    if body.id:
        values["id"] = str(body.id)
    try:
        rows = await who.db.insert(name, values)
    except ApiError as e:
        if e.code != "DUPLICATE" or not body.id:
            raise
        saved, _ = await who.db.select(name, [("select", "*"), ("id", f"eq.{body.id}")])
        if saved:
            existing = shape(saved[0], body.kind)
            if (
                Decimal(str(existing["amount"])) == body.amount
                and existing["day"] == body.day.isoformat()
                and (existing["note"] or None) == body.note
                and (body.kind != "payout" or existing["user_id"] == str(body.user_id))
            ):
                return existing
        raise ApiError("DUPLICATE_ENTRY", 409) from e
    return shape(rows[0], body.kind)


@router.patch("/{kind}/{entry_id}")
async def edit_entry(kind: Kind, entry_id: UUID, body: EntryIn, who: Caller = Depends(founder)) -> dict:
    if body.kind != kind:
        raise ApiError("INVALID_INPUT", 422, "An entry cannot change its type.")
    name, _ = table(kind)
    rows = await who.db.update(name, [("id", f"eq.{entry_id}")], body.values())
    if not rows:
        raise ApiError("NOT_FOUND")
    return shape(rows[0], kind)


@router.delete("/{kind}/{entry_id}", status_code=204)
async def delete_entry(kind: Kind, entry_id: UUID, who: Caller = Depends(founder)) -> None:
    name, _ = table(kind)
    rows = await who.db.delete(name, [("id", f"eq.{entry_id}")])
    if not rows:
        raise ApiError("NOT_FOUND")
