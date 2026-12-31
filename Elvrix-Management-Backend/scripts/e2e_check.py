"""Live end-to-end check of a running API against its real Supabase project.

    E2E_FOUNDER_EMAIL=... E2E_FOUNDER_PASSWORD=... python scripts/e2e_check.py --api http://127.0.0.1:8000

Signs in as the founder, creates a temporary group and member, walks the member
through first sign-in, check-in, a work update with a file, an idea and a
payment, checks what the founder sees, then deletes everything it created and
restores the schedule. Needs SUPABASE_SECRET_KEY in .env for the cleanup.
"""

import argparse
import os
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import get_settings  # noqa: E402

settings = get_settings()
step_no = 0


def step(text: str) -> None:
    global step_no
    step_no += 1
    print(f"{step_no:>2}. {text}")


def sign_in(email: str, password: str) -> str:
    r = httpx.post(
        f"{settings.base_url}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": settings.supabase_publishable_key},
        json={"email": email, "password": password},
        timeout=30,
    )
    if r.status_code != 200:
        sys.exit(f"Sign-in failed for {email}: {r.text}")
    return r.json()["access_token"]


def ok(r: httpx.Response, status: int = 200) -> dict | list | None:
    if r.status_code != status:
        raise SystemExit(f"{r.request.method} {r.request.url.path} -> {r.status_code}: {r.text}")
    return r.json() if r.content else None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    email, password = os.environ.get("E2E_FOUNDER_EMAIL"), os.environ.get("E2E_FOUNDER_PASSWORD")
    if not email or not password or not settings.supabase_secret_key:
        sys.exit("Set E2E_FOUNDER_EMAIL, E2E_FOUNDER_PASSWORD and SUPABASE_SECRET_KEY.")
    key = settings.supabase_secret_key
    service = httpx.Client(
        base_url=settings.base_url,
        headers={"apikey": key, **({} if key.startswith("sb_") else {"Authorization": f"Bearer {key}"})},
        timeout=30,
    )

    founder = httpx.Client(
        base_url=args.api, headers={"Authorization": f"Bearer {sign_in(email, password)}"}, timeout=60
    )
    created: dict[str, str] = {}
    original = ok(founder.get("/v1/settings"))
    try:
        step("Founder profile and dashboard")
        assert ok(founder.get("/v1/me"))["role"] == "founder"
        ok(founder.get("/v1/founder/dashboard"))

        step("Open the site for the test window")
        ok(
            founder.put(
                "/v1/settings",
                json={
                    **original,
                    "site_open": "00:00",
                    "checkin_start": "00:01",
                    "checkin_end": "23:57",
                    "finalize_at": "23:58",
                    "site_close": "23:59",
                    "working_days": [1, 2, 3, 4, 5, 6, 7],
                },
            )
        )

        step("Create a group and a member")
        group = ok(founder.post("/v1/groups", json={"name": f"E2E {int(time.time())}"}), 201)
        created["group"] = group["id"]
        member = ok(
            founder.post("/v1/members", json={"full_name": "E2E Member", "group_id": group["id"]}), 201
        )
        created["member"] = member["id"]

        step(f"Member {member['team_id']} signs in and sets a password")
        team_email = f"{member['team_id'].lower()}@{settings.team_email_domain}"
        m = httpx.Client(
            base_url=args.api,
            headers={"Authorization": f"Bearer {sign_in(team_email, member['password'])}"},
            timeout=60,
        )
        assert ok(m.get("/v1/me"))["must_change_password"] is True
        ok(m.post("/v1/me/password", json={"new_password": "E2E-new-password-1"}))
        assert ok(m.get("/v1/me"))["must_change_password"] is False

        step("Check-in marks attendance as waiting")
        assert ok(m.post("/v1/me/check-in"))["status"] == "pending"

        step("Upload a file and submit a work update")
        file = ok(m.post("/v1/updates/files", files={"file": ("e2e.csv", b"a,b\n1,2\n", "text/csv")}), 201)
        ok(m.post("/v1/updates", json={"title": "E2E update", "note": "Checks", "files": [file]}), 201)
        assert ok(m.get("/v1/me/dashboard"))["today_status"] == "present"

        step("Founder sees the update and can open the file")
        found = ok(founder.get("/v1/updates", params={"who": member["id"]}))["items"]
        assert found and found[0]["work_files"][0]["file_name"] == "e2e.csv"
        url = ok(founder.get("/v1/files/url", params={"bucket": "work-files", "path": file["path"]}))["url"]
        assert httpx.get(url, timeout=30).content == b"a,b\n1,2\n"

        step("Member shares an idea; founder sees it")
        idea = ok(
            m.post(
                "/v1/ideas",
                json={
                    "title": "E2E idea",
                    "description": "x" * 20,
                    "market_need": "y" * 20,
                    "profit_plan": "z" * 20,
                },
            ),
            201,
        )
        assert any(i["id"] == idea["id"] for i in ok(founder.get("/v1/ideas")))

        step("Founder corrects attendance with a reason")
        today = ok(founder.get("/v1/clock"))["now"][:10]
        ok(
            founder.put(
                "/v1/attendance",
                json={
                    "user_id": member["id"],
                    "day": today,
                    "status": "absent",
                    "reason": "E2E check",
                },
            )
        )
        assert ok(founder.get(f"/v1/attendance/changes/{member['id']}"))[0]["reason"] == "E2E check"

        step("Founder records a payout; member sees it")
        ok(
            founder.post(
                "/v1/payments",
                json={
                    "kind": "payout",
                    "amount": "105.25",
                    "day": today,
                    "user_id": member["id"],
                },
            ),
            201,
        )
        assert ok(m.get("/v1/me/dashboard"))["received"] == 105.25

        step("Members cannot use founder routes")
        assert m.get("/v1/founder/dashboard").status_code == 403

        step("Monthly CSV report includes the member")
        report = founder.get("/v1/attendance/report", params={"month": today[:7], "format": "csv"})
        assert "E2E Member" in report.text
        print("\nAll checks passed.")
    finally:
        step("Clean up")
        founder.put("/v1/settings", json=original)
        uid = created.get("member")
        if uid:
            for table, column in [
                ("work_updates", "user_id"),
                ("project_ideas", "author_id"),
                ("payouts", "user_id"),
                ("attendance_changes", "user_id"),
                ("attendance", "user_id"),
                ("profiles", "id"),
            ]:
                service.delete(f"/rest/v1/{table}", params={column: f"eq.{uid}"})
            files = service.post("/storage/v1/object/list/work-files", json={"prefix": uid, "limit": 100})
            for folder in files.json() if files.status_code == 200 else []:
                inner = service.post(
                    "/storage/v1/object/list/work-files", json={"prefix": f"{uid}/{folder['name']}"}
                )
                paths = [f"{uid}/{folder['name']}/{f['name']}" for f in inner.json()]
                service.request("DELETE", "/storage/v1/object/work-files", json={"prefixes": paths})
            service.delete(f"/auth/v1/admin/users/{uid}")
        if created.get("group"):
            service.delete("/rest/v1/groups", params={"id": f"eq.{created['group']}"})


if __name__ == "__main__":
    main()
