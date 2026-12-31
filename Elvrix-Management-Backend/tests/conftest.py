import os

os.environ.update(
    SUPABASE_URL="https://example.supabase.co",
    SUPABASE_PUBLISHABLE_KEY="sb_publishable_test",
    SUPABASE_SECRET_KEY="sb_secret_test",
    CORS_ORIGINS="http://localhost:3000",
)

import httpx  # noqa: E402
import pytest  # noqa: E402
import respx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.main import create_app  # noqa: E402

BASE = "https://example.supabase.co"
REST = BASE + "/rest/v1"
FOUNDER = "11111111-1111-1111-1111-111111111111"
MEMBER = "22222222-2222-2222-2222-222222222222"
GROUP = "33333333-3333-3333-3333-333333333333"
AUTH = {"Authorization": "Bearer token-founder"}
MEMBER_AUTH = {"Authorization": "Bearer token-member"}


def user_route(request: httpx.Request) -> httpx.Response:
    token = request.headers.get("authorization", "")
    if token == "Bearer token-founder":
        return httpx.Response(200, json={"id": FOUNDER, "email": "founder@elvrix.test"})
    if token == "Bearer token-member":
        return httpx.Response(200, json={"id": MEMBER, "email": "elx-001@team.elvrixtechsolutions.com"})
    return httpx.Response(401, json={"msg": "invalid JWT"})


def is_founder_route(request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json=request.headers.get("authorization") == "Bearer token-founder")


@pytest.fixture
def mock():
    with respx.mock(assert_all_called=False) as router:
        router.get(BASE + "/auth/v1/user").mock(side_effect=user_route)
        router.post(REST + "/rpc/is_founder").mock(side_effect=is_founder_route)
        yield router


@pytest.fixture
def client(mock):
    with TestClient(create_app()) as c:
        yield c
