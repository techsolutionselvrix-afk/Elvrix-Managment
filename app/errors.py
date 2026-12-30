"""One error shape for every client: {"error": {"code": "...", "message": "..."}}."""

import httpx

MESSAGES: dict[str, str] = {
    "SITE_CLOSED": "The site is closed right now.",
    "SESSION_REQUIRED": "Sign in to access your account.",
    "FOUNDER_ONLY": "Only the founder can do this.",
    "FORBIDDEN": "You no longer have access to this.",
    "NOT_FOUND": "This item no longer exists or you cannot change it.",
    "PROFILE_MISSING": "This login has no Elvrix profile. Contact the founder.",
    "INACTIVE": "This account is inactive. Contact the founder.",
    "INVALID_INPUT": "Check the highlighted details and try again.",
    "TITLE_REQUIRED": "Add a title for this update.",
    "NOTE_OR_FILE_REQUIRED": "Write a note or attach a PDF or Excel file.",
    "FILE_NOT_FOUND": "One file did not finish uploading. Remove it and add it again.",
    "FILE_TYPE": "Choose a PDF, XLS, XLSX or CSV file.",
    "FILE_TOO_LARGE": "Each file must be 10 MB or smaller.",
    "INVALID_PHOTO": "Choose a JPEG, PNG or WebP up to 2 MB.",
    "NAME_REQUIRED": "Enter your name.",
    "REASON_REQUIRED": "Write a reason for this change.",
    "USE_PRESENT_OR_ABSENT": "Choose Present or Absent.",
    "FUTURE_DATE": "The date cannot be in the future.",
    "PAST_DATE": "Choose today or a later date.",
    "DUPLICATE_GROUP": "A group with this name already exists.",
    "GROUP_IN_USE": "Move everyone out of this group first.",
    "DUPLICATE_HOLIDAY": "A holiday already exists on that date.",
    "DUPLICATE_ENTRY": "This entry already exists. Check the list before retrying.",
    "DUPLICATE": "This already exists.",
    "IN_USE": "This is still in use.",
    "WRONG_PASSWORD": "The current password is incorrect.",
    "SAME_PASSWORD": "Choose a different password.",
    "WEAK_PASSWORD": "Choose a stronger password of at least 10 characters.",
    "CREATE_FAILED": "The member was not created. Try again.",
    "RESET_FAILED": "The password was not changed. The old one still works.",
    "AUTH_MISSING": "No login exists for this member. No account was recreated.",
    "SERVICE_UNAVAILABLE": "Account administration is not configured on the server.",
    "UPSTREAM_ERROR": "Something went wrong. Try again in a minute.",
}

STATUS: dict[str, int] = {
    "SITE_CLOSED": 403,
    "SESSION_REQUIRED": 401,
    "FOUNDER_ONLY": 403,
    "FORBIDDEN": 403,
    "PROFILE_MISSING": 403,
    "INACTIVE": 403,
    "NOT_FOUND": 404,
    "DUPLICATE": 409,
    "IN_USE": 409,
    "SERVICE_UNAVAILABLE": 503,
    "UPSTREAM_ERROR": 502,
}


class ApiError(Exception):
    def __init__(self, code: str, status: int | None = None, message: str | None = None):
        super().__init__(code)
        self.code = code
        self.status = status or STATUS.get(code, 400)
        self.message = message or MESSAGES.get(code, MESSAGES["UPSTREAM_ERROR"])

    def body(self) -> dict:
        return {"error": {"code": self.code, "message": self.message}}


def from_response(response: httpx.Response) -> ApiError:
    """Turns a PostgREST, Storage or Auth error into an ApiError."""
    try:
        body = response.json()
    except ValueError:
        body = {}
    if not isinstance(body, dict):
        body = {}
    message = str(body.get("message") or body.get("msg") or body.get("error") or "")
    code = str(body.get("code") or body.get("error_code") or "")
    # Exceptions raised in SQL functions use their message as the code.
    if message in MESSAGES:
        return ApiError(message)
    if code == "23505":
        return ApiError("DUPLICATE")
    if code == "23503":
        return ApiError("IN_USE")
    if code == "42501":
        return ApiError("FORBIDDEN")
    if code == "PGRST116":
        return ApiError("NOT_FOUND")
    if code in {"22P02", "22007", "22008", "23514", "23502"}:
        return ApiError("INVALID_INPUT", 422)
    if response.status_code == 401 or code.startswith("PGRST30"):
        return ApiError("SESSION_REQUIRED")
    if response.status_code == 403:
        return ApiError("FORBIDDEN")
    return ApiError("UPSTREAM_ERROR")


def rename(error: ApiError, mapping: dict[str, str]) -> ApiError:
    """Gives a generic database error a screen-specific meaning."""
    if error.code in mapping:
        return ApiError(mapping[error.code], error.status)
    return error
