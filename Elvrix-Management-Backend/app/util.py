import re
import secrets
from datetime import date

from .errors import ApiError

MONTH = r"^\d{4}-(0[1-9]|1[0-2])$"
HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"
PAGE = 20

WORK_FILE_TYPES = {
    "pdf": "application/pdf",
    "xls": "application/vnd.ms-excel",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "csv": "text/csv",
}
PHOTO_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
WORK_FILE_LIMIT = 10 * 1024 * 1024
PHOTO_LIMIT = 2 * 1024 * 1024


def month_range(month: str) -> tuple[str, str]:
    year, number = (int(x) for x in month.split("-"))
    start = date(year, number, 1)
    end = date(year + number // 12, number % 12 + 1, 1)
    return start.isoformat(), end.isoformat()


def team_email(team_id: str, domain: str) -> str:
    value = re.sub(r"\s+", "", team_id).lower()
    if not re.fullmatch(r"elx-\d{3,}", value):
        raise ApiError("INVALID_INPUT", 422, "Use a Team ID like ELX-001.")
    return f"{value}@{domain}"


def temporary_password() -> str:
    """14 characters with at least one of each class, no look-alike characters."""
    sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%*-_"]
    every = "".join(sets)
    chars = [secrets.choice(s) for s in sets]
    chars += [secrets.choice(every) for _ in range(14 - len(chars))]
    for i in range(len(chars) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        chars[i], chars[j] = chars[j], chars[i]
    return "".join(chars)


def money(value: object) -> float:
    return round(float(value), 2)  # type: ignore[arg-type]
