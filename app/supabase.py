"""Thin async access to Supabase over HTTP.

Every data call is made as the signed-in user (their access token), so the
row level security and SQL functions in the database stay the single source of
truth for who may see or change what. The secret key is only used for account
administration and file cleanup.
"""

import hashlib
import time
from typing import Any
from urllib.parse import quote

import httpx

from .config import Settings
from .errors import ApiError, from_response

Params = list[tuple[str, str]]


def _check(response: httpx.Response) -> httpx.Response:
    if response.status_code >= 400:
        raise from_response(response)
    return response


class Db:
    """PostgREST access acting as one caller."""

    def __init__(self, http: httpx.AsyncClient, base: str, headers: dict[str, str]):
        self.http = http
        self.rest = base + "/rest/v1"
        self.storage = base + "/storage/v1"
        self.headers = headers

    async def _send(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        headers = {**self.headers, **kwargs.pop("headers", {})}
        try:
            response = await self.http.request(method, url, headers=headers, **kwargs)
        except httpx.HTTPError as exc:
            raise ApiError("UPSTREAM_ERROR") from exc
        return _check(response)

    async def rpc(self, name: str, args: dict[str, Any] | None = None) -> Any:
        response = await self._send("POST", f"{self.rest}/rpc/{name}", json=args or {})
        return response.json() if response.content else None

    async def select(
        self, table: str, params: Params, *, count: bool = False
    ) -> tuple[list[dict], int | None]:
        headers = {"Prefer": "count=exact"} if count else {}
        response = await self._send("GET", f"{self.rest}/{table}", params=params, headers=headers)
        total = None
        if count:
            content_range = response.headers.get("content-range", "")
            tail = content_range.rsplit("/", 1)[-1]
            total = int(tail) if tail.isdigit() else None
        return response.json(), total

    async def insert(self, table: str, body: dict | list) -> list[dict]:
        response = await self._send(
            "POST",
            f"{self.rest}/{table}",
            json=body,
            headers={"Prefer": "return=representation"},
        )
        return response.json()

    async def update(self, table: str, filters: Params, body: dict) -> list[dict]:
        response = await self._send(
            "PATCH",
            f"{self.rest}/{table}",
            params=filters,
            json=body,
            headers={"Prefer": "return=representation"},
        )
        return response.json()

    async def delete(self, table: str, filters: Params) -> list[dict]:
        response = await self._send(
            "DELETE",
            f"{self.rest}/{table}",
            params=filters,
            headers={"Prefer": "return=representation"},
        )
        return response.json()

    async def upload(self, bucket: str, path: str, content: bytes, content_type: str) -> None:
        await self._send(
            "POST",
            f"{self.storage}/object/{bucket}/{quote(path)}",
            content=content,
            headers={"Content-Type": content_type, "x-upsert": "false"},
        )

    async def signed_url(self, bucket: str, path: str, expires: int = 300) -> str:
        response = await self._send(
            "POST",
            f"{self.storage}/object/sign/{bucket}/{quote(path)}",
            json={"expiresIn": expires},
        )
        signed = response.json().get("signedURL") or response.json().get("signedUrl")
        if not signed:
            raise ApiError("NOT_FOUND")
        return self.storage + signed

    async def remove(self, bucket: str, paths: list[str]) -> None:
        if paths:
            await self._send("DELETE", f"{self.storage}/object/{bucket}", json={"prefixes": paths})


class Supabase:
    def __init__(self, http: httpx.AsyncClient, settings: Settings):
        self.http = http
        self.settings = settings
        self.base = settings.base_url
        self._users: dict[str, tuple[float, dict]] = {}

    # Headers --------------------------------------------------------------
    def _key_headers(self, key: str) -> dict[str, str]:
        headers = {"apikey": key}
        # Legacy keys are JWTs and may also be sent as a bearer token.
        # New sb_ keys must only travel in the apikey header.
        if not key.startswith("sb_"):
            headers["Authorization"] = f"Bearer {key}"
        return headers

    def _secret(self) -> dict[str, str]:
        if not self.settings.supabase_secret_key:
            raise ApiError("SERVICE_UNAVAILABLE")
        return self._key_headers(self.settings.supabase_secret_key)

    # Database clients -----------------------------------------------------
    def as_user(self, token: str) -> Db:
        return Db(
            self.http,
            self.base,
            {"apikey": self.settings.supabase_publishable_key, "Authorization": f"Bearer {token}"},
        )

    def anon(self) -> Db:
        return Db(self.http, self.base, self._key_headers(self.settings.supabase_publishable_key))

    def service(self) -> Db:
        return Db(self.http, self.base, self._secret())

    @property
    def has_service(self) -> bool:
        return bool(self.settings.supabase_secret_key)

    # Auth -----------------------------------------------------------------
    async def user_for(self, token: str) -> dict:
        """Verifies an access token with Supabase Auth, cached for 30 seconds."""
        key = hashlib.sha256(token.encode()).hexdigest()
        cached = self._users.get(key)
        now = time.monotonic()
        if cached and cached[0] > now:
            return cached[1]
        try:
            response = await self.http.get(
                f"{self.base}/auth/v1/user",
                headers={
                    "apikey": self.settings.supabase_publishable_key,
                    "Authorization": f"Bearer {token}",
                },
            )
        except httpx.HTTPError as exc:
            raise ApiError("UPSTREAM_ERROR") from exc
        if response.status_code in (401, 403):
            raise ApiError("SESSION_REQUIRED")
        user = _check(response).json()
        if not user.get("id"):
            raise ApiError("SESSION_REQUIRED")
        if len(self._users) > 2000:
            self._users = {k: v for k, v in self._users.items() if v[0] > now}
        self._users[key] = (now + 30, user)
        return user

    def forget(self, token: str) -> None:
        self._users.pop(hashlib.sha256(token.encode()).hexdigest(), None)

    async def password_ok(self, email: str, password: str) -> bool:
        try:
            response = await self.http.post(
                f"{self.base}/auth/v1/token",
                params={"grant_type": "password"},
                headers={"apikey": self.settings.supabase_publishable_key},
                json={"email": email, "password": password},
            )
        except httpx.HTTPError as exc:
            raise ApiError("UPSTREAM_ERROR") from exc
        if response.status_code == 200:
            return True
        if response.status_code in (400, 401, 422):
            return False
        raise ApiError("UPSTREAM_ERROR")

    async def set_own_password(self, token: str, password: str) -> None:
        try:
            response = await self.http.put(
                f"{self.base}/auth/v1/user",
                headers={
                    "apikey": self.settings.supabase_publishable_key,
                    "Authorization": f"Bearer {token}",
                },
                json={"password": password},
            )
        except httpx.HTTPError as exc:
            raise ApiError("UPSTREAM_ERROR") from exc
        if response.status_code >= 400:
            code = ""
            try:
                code = str(response.json().get("error_code") or response.json().get("code") or "")
            except ValueError:
                pass
            if code == "same_password":
                raise ApiError("SAME_PASSWORD")
            if code == "weak_password":
                raise ApiError("WEAK_PASSWORD")
            if response.status_code in (401, 403):
                raise ApiError("SESSION_REQUIRED")
            raise ApiError("RESET_FAILED", 502)

    async def admin(self, method: str, path: str, json: dict | None = None) -> httpx.Response:
        try:
            return await self.http.request(
                method, f"{self.base}/auth/v1/admin{path}", headers=self._secret(), json=json
            )
        except httpx.HTTPError as exc:
            raise ApiError("UPSTREAM_ERROR") from exc
