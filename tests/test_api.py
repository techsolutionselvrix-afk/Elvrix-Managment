import json

import httpx
import pytest

from app.errors import ApiError, from_response
from app.util import month_range, team_email, temporary_password

from .conftest import AUTH, BASE, FOUNDER, GROUP, MEMBER, MEMBER_AUTH, REST

# Helpers -----------------------------------------------------------------------


def test_team_email_normalises_and_rejects():
    assert team_email(" ELX-007 ", "team.example.com") == "elx-007@team.example.com"
    with pytest.raises(ApiError):
        team_email("founder@example.com", "team.example.com")


def test_temporary_password_has_every_class():
    for _ in range(50):
        p = temporary_password()
        assert len(p) == 14
        assert any(c.isupper() for c in p) and any(c.islower() for c in p)
        assert any(c.isdigit() for c in p) and any(c in "!@#$%*-_" for c in p)
        assert not set(p) & set("O0Il1")


def test_month_range_rolls_over_year():
    assert month_range("2026-12") == ("2026-12-01", "2027-01-01")
    assert month_range("2026-02") == ("2026-02-01", "2026-03-01")


@pytest.mark.parametrize(
    "body,code",
    [
        ({"message": "SITE_CLOSED", "code": "P0001"}, "SITE_CLOSED"),
        ({"code": "23505", "message": "duplicate key"}, "DUPLICATE"),
        ({"code": "23503", "message": "fk"}, "IN_USE"),
        ({"code": "PGRST301", "message": "JWT expired"}, "SESSION_REQUIRED"),
        ({"code": "XX000", "message": "boom"}, "UPSTREAM_ERROR"),
    ],
)
def test_database_errors_map_to_codes(body, code):
    assert from_response(httpx.Response(400, json=body)).code == code


# Auth -------------------------------------------------------------------------


def test_clock_is_public(client, mock):
    mock.post(REST + "/rpc/get_clock").respond(200, json={"is_open": True, "now": "x"})
    assert client.get("/v1/clock").json()["is_open"] is True


def test_protected_routes_need_a_valid_token(client):
    assert client.get("/v1/me").status_code == 401
    r = client.get("/v1/me", headers={"Authorization": "Bearer nope"})
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "SESSION_REQUIRED"


def test_founder_routes_reject_members(client):
    r = client.get("/v1/founder/dashboard", headers=MEMBER_AUTH)
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "FOUNDER_ONLY"


def test_me_reports_closed_site_for_hidden_member(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[])
    mock.post(REST + "/rpc/get_clock").respond(200, json={"is_open": False})
    r = client.get("/v1/me", headers=MEMBER_AUTH)
    assert r.status_code == 403 and r.json()["error"]["code"] == "SITE_CLOSED"


def test_me_flattens_group(client, mock):
    mock.get(REST + "/profiles").respond(
        200,
        json=[{"id": MEMBER, "is_active": True, "groups": {"name": "Design"}, "role": "member"}],
    )
    data = client.get("/v1/me", headers=MEMBER_AUTH).json()
    assert data["group_name"] == "Design" and "groups" not in data


def test_check_in_surfaces_site_closed(client, mock):
    mock.post(REST + "/rpc/check_in").respond(400, json={"code": "P0001", "message": "SITE_CLOSED"})
    r = client.post("/v1/me/check-in", headers=MEMBER_AUTH)
    assert r.status_code == 403
    assert r.json()["error"] == {"code": "SITE_CLOSED", "message": "The site is closed right now."}


@pytest.mark.parametrize(
    "rows,expected",
    [([{"checked_in_at": "2026-12-31T05:37:00+00:00"}], "2026-12-31T05:37:00+00:00"), ([], None)],
)
def test_dashboard_includes_check_in_time(client, mock, rows, expected):
    mock.post(REST + "/rpc/my_dashboard").respond(200, json={"today_status": "pending", "received": "10"})
    route = mock.get(REST + "/attendance").respond(200, json=rows)
    r = client.get("/v1/me/dashboard", headers=MEMBER_AUTH)
    assert r.status_code == 200 and r.json()["checked_in_at"] == expected
    assert route.calls.last.request.url.params["user_id"] == f"eq.{MEMBER}"


# Members ----------------------------------------------------------------------


def test_create_member_returns_one_time_password(client, mock):
    mock.get(REST + "/groups").respond(200, json=[{"id": GROUP}])
    mock.post(REST + "/rpc/next_team_id").respond(200, json="ELX-004")
    created = mock.post(BASE + "/auth/v1/admin/users").respond(200, json={"id": MEMBER})
    profile = mock.post(REST + "/profiles").respond(201, json=[{"id": MEMBER}])
    r = client.post(
        "/v1/members",
        headers=AUTH,
        json={"full_name": " Asha Rao ", "designation": "", "group_id": GROUP},
    )
    assert r.status_code == 201, r.text
    assert r.json()["team_id"] == "ELX-004" and len(r.json()["password"]) == 14
    sent = json.loads(created.calls.last.request.content)
    assert sent["email"] == "elx-004@team.elvrixtechsolutions.com" and sent["email_confirm"]
    assert created.calls.last.request.headers["apikey"] == "sb_secret_test"
    assert "authorization" not in created.calls.last.request.headers
    row = json.loads(profile.calls.last.request.content)
    assert row["full_name"] == "Asha Rao" and row["designation"] is None


def test_create_member_rolls_back_login_when_profile_fails(client, mock):
    mock.get(REST + "/groups").respond(200, json=[{"id": GROUP}])
    mock.post(REST + "/rpc/next_team_id").respond(200, json="ELX-005")
    mock.post(BASE + "/auth/v1/admin/users").respond(200, json={"id": MEMBER})
    mock.post(REST + "/profiles").respond(409, json={"code": "23505"})
    removed = mock.delete(BASE + f"/auth/v1/admin/users/{MEMBER}").respond(200, json={})
    r = client.post("/v1/members", headers=AUTH, json={"full_name": "Asha", "group_id": GROUP})
    assert r.status_code == 502 and r.json()["error"]["code"] == "CREATE_FAILED"
    assert removed.called


def test_reset_password_reports_missing_login(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[{"team_id": "ELX-002", "must_change_password": False}])
    mock.get(BASE + f"/auth/v1/admin/users/{MEMBER}").respond(404, json={})
    r = client.post(f"/v1/members/{MEMBER}/reset-password", headers=AUTH)
    assert r.status_code == 409 and "ELX-002" in r.json()["error"]["message"]


def test_people_include_contact_details(client, mock):
    route = mock.get(REST + "/profiles").respond(200, json=[])
    assert client.get("/v1/people", headers=MEMBER_AUTH).status_code == 200
    assert {"contact_email", "phone"} <= set(route.calls.last.request.url.params["select"].split(","))


def test_founder_edits_member_contact_details(client, mock):
    saved = mock.patch(REST + "/profiles").respond(200, json=[{"id": MEMBER}])
    url = f"/v1/members/{MEMBER}"
    r = client.patch(url, headers=AUTH, json={"contact_email": " asha@example.com ", "phone": " "})
    assert r.status_code == 200, r.text
    assert json.loads(saved.calls.last.request.content) == {
        "contact_email": "asha@example.com",
        "phone": None,
    }
    assert client.patch(url, headers=AUTH, json={"contact_email": "nope"}).status_code == 422
    assert client.patch(url, headers=MEMBER_AUTH, json={"phone": "1"}).status_code == 403


def test_founder_replaces_member_photo(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[{"id": MEMBER}])
    stored = mock.post(url__startswith=BASE + "/storage/v1/object/avatars/").respond(200, json={})
    saved = mock.patch(REST + "/profiles").respond(200, json=[{"id": MEMBER}])
    url = f"/v1/members/{MEMBER}/avatar"
    r = client.post(url, headers=AUTH, files={"file": ("a.png", b"x", "image/png")})
    assert r.status_code == 200, r.text
    path = r.json()["path"]
    assert path.startswith(MEMBER + "/") and path.endswith(".png")
    assert str(stored.calls.last.request.url).endswith(path)
    assert json.loads(saved.calls.last.request.content) == {"avatar_path": path}
    bad = client.post(url, headers=AUTH, files={"file": ("a.gif", b"x", "image/gif")})
    assert bad.json()["error"]["code"] == "INVALID_PHOTO"
    assert (
        client.post(url, headers=MEMBER_AUTH, files={"file": ("a.png", b"x", "image/png")}).status_code == 403
    )


def test_photo_upload_needs_an_existing_member(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[])
    r = client.post(
        f"/v1/members/{FOUNDER}/avatar", headers=AUTH, files={"file": ("a.png", b"x", "image/png")}
    )
    assert r.status_code == 404


def test_member_patch_requires_a_change(client):
    r = client.patch(f"/v1/members/{MEMBER}", headers=AUTH, json={})
    assert r.status_code == 422


# Work updates -----------------------------------------------------------------


def test_update_rejects_someone_elses_file(client):
    r = client.post(
        "/v1/updates",
        headers=MEMBER_AUTH,
        json={"title": "Daily", "files": [{"path": f"{FOUNDER}/x.pdf", "file_name": "x.pdf"}]},
    )
    assert r.json()["error"]["code"] == "FILE_NOT_FOUND"


def test_rejected_update_cleans_up_files(client, mock):
    mock.post(REST + "/rpc/submit_work_update").respond(400, json={"code": "P0001", "message": "SITE_CLOSED"})
    removed = mock.delete(BASE + "/storage/v1/object/work-files").respond(200, json=[])
    path = f"{MEMBER}/2026-12-30/a.pdf"
    r = client.post(
        "/v1/updates",
        headers=MEMBER_AUTH,
        json={"title": "Daily", "files": [{"path": path, "file_name": "a.pdf"}]},
    )
    assert r.status_code == 403
    assert json.loads(removed.calls.last.request.content) == {"prefixes": [path]}


def test_work_file_upload_checks_type(client):
    r = client.post(
        "/v1/updates/files",
        headers=MEMBER_AUTH,
        files={"file": ("virus.exe", b"MZ", "application/octet-stream")},
    )
    assert r.json()["error"]["code"] == "FILE_TYPE"


def test_work_file_upload_stores_under_owner(client, mock):
    stored = mock.post(url__startswith=BASE + "/storage/v1/object/work-files/").respond(200, json={})
    r = client.post(
        "/v1/updates/files",
        headers=MEMBER_AUTH,
        files={"file": ("report.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert r.status_code == 201, r.text
    assert r.json()["path"].startswith(MEMBER + "/") and r.json()["file_name"] == "report.pdf"
    assert stored.calls.last.request.headers["authorization"] == "Bearer token-member"


# Payments and settings --------------------------------------------------------


def test_payout_requires_person(client):
    r = client.post(
        "/v1/payments", headers=AUTH, json={"kind": "payout", "amount": "10", "day": "2026-01-02"}
    )
    assert r.status_code == 422 and r.json()["error"]["message"] == "Choose the person who was paid."


def test_retry_of_saved_entry_is_idempotent(client, mock):
    entry = "44444444-4444-4444-4444-444444444444"
    mock.post(REST + "/company_transactions").respond(409, json={"code": "23505"})
    mock.get(REST + "/company_transactions").respond(
        200,
        json=[{"id": entry, "kind": "income", "amount": 1050.5, "happened_on": "2026-01-02", "note": "Fee"}],
    )
    r = client.post(
        "/v1/payments",
        headers=AUTH,
        json={"id": entry, "kind": "income", "amount": "1050.50", "day": "2026-01-02", "note": "Fee"},
    )
    assert r.status_code == 201 and r.json()["amount"] == 1050.5


def test_amount_precision_is_enforced(client):
    r = client.post(
        "/v1/payments",
        headers=AUTH,
        json={"kind": "income", "amount": "10.555", "day": "2026-01-02", "note": "x"},
    )
    assert r.status_code == 422


def test_settings_must_stay_in_order(client):
    r = client.put(
        "/v1/settings",
        headers=AUTH,
        json={
            "site_open": "10:30",
            "site_close": "20:00",
            "checkin_start": "12:00",
            "checkin_end": "11:30",
            "finalize_at": "19:30",
            "working_days": [1, 2, 3],
            "idea_cycle_days": 14,
        },
    )
    assert r.status_code == 422
    assert "in order" in r.json()["error"]["message"]


def test_attendance_report_csv(client, mock):
    mock.post(REST + "/rpc/attendance_on").respond(
        200,
        json=[
            {
                "user_id": MEMBER,
                "full_name": "Asha",
                "role": "member",
                "group_name": "Design",
                "status": "present",
            }
        ],
    )
    mock.get(REST + "/profiles").respond(200, json=[{"id": MEMBER, "team_id": "ELX-001"}])
    r = client.get("/v1/attendance/report?month=2026-01&format=csv", headers=AUTH)
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    lines = r.text.lstrip("\ufeff").splitlines()
    assert lines[0].startswith("Name,Team ID,Group,01,02")
    assert lines[1].startswith("Asha,ELX-001,Design,P,P") and lines[1].endswith(",31,0")


def test_password_change_checks_current_password(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[{"must_change_password": False}])
    mock.post(BASE + "/auth/v1/token").respond(400, json={"error_code": "invalid_credentials"})
    r = client.post(
        "/v1/me/password",
        headers=MEMBER_AUTH,
        json={"current_password": "wrong-one-123", "new_password": "a-new-password-1"},
    )
    assert r.json()["error"]["code"] == "WRONG_PASSWORD"


def test_first_password_needs_no_current_one(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[{"must_change_password": True}])
    changed = mock.put(BASE + "/auth/v1/user").respond(200, json={"id": MEMBER})
    done = mock.patch(REST + "/profiles").respond(200, json=[{"id": MEMBER}])
    r = client.post("/v1/me/password", headers=MEMBER_AUTH, json={"new_password": "a-new-password-1"})
    assert r.status_code == 200, r.text
    assert changed.called
    # The flag is cleared by the server, never with the member's own access.
    sent = done.calls.last.request
    assert json.loads(sent.content) == {"must_change_password": False}
    assert sent.url.params["id"] == f"eq.{MEMBER}"
    assert sent.headers["apikey"] == "sb_secret_test" and "authorization" not in sent.headers


def test_rejected_password_keeps_the_first_password_rule(client, mock):
    mock.get(REST + "/profiles").respond(200, json=[{"must_change_password": True}])
    mock.put(BASE + "/auth/v1/user").respond(422, json={"error_code": "same_password"})
    cleared = mock.patch(REST + "/profiles").respond(200, json=[])
    r = client.post("/v1/me/password", headers=MEMBER_AUTH, json={"new_password": "a-new-password-1"})
    assert r.json()["error"]["code"] == "SAME_PASSWORD" and not cleared.called
