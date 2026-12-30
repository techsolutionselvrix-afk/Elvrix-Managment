"""Creates the one founder account. Run once per Supabase project.

    python scripts/create_founder.py --email you@company.com --name "Your Name"

Reads SUPABASE_URL and SUPABASE_SECRET_KEY from .env. Prints a generated
password once unless --password is given. The founder signs in with the email.
"""

import argparse
import getpass
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import get_settings  # noqa: E402
from app.util import temporary_password  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--ask-password", action="store_true", help="Type the password instead")
    args = parser.parse_args()

    settings = get_settings()
    key = settings.supabase_secret_key
    if not key:
        sys.exit("Set SUPABASE_SECRET_KEY in .env first.")
    headers = {"apikey": key}
    if not key.startswith("sb_"):
        headers["Authorization"] = f"Bearer {key}"
    password = (
        getpass.getpass("Founder password (10+ characters): ") if args.ask_password else temporary_password()
    )
    if len(password) < 10:
        sys.exit("Use at least 10 characters.")

    with httpx.Client(base_url=settings.base_url, headers=headers, timeout=30) as http:
        existing = http.get("/rest/v1/profiles", params={"select": "id", "role": "eq.founder"})
        existing.raise_for_status()
        if existing.json():
            sys.exit("A founder already exists in this project.")
        created = http.post(
            "/auth/v1/admin/users",
            json={"email": args.email.strip(), "password": password, "email_confirm": True},
        )
        if created.status_code >= 400:
            sys.exit(f"Could not create the login: {created.text}")
        user_id = created.json()["id"]
        profile = http.post(
            "/rest/v1/profiles",
            headers={"Prefer": "return=minimal"},
            json={
                "id": user_id,
                "team_id": "FOUNDER",
                "role": "founder",
                "full_name": args.name.strip(),
                "contact_email": args.email.strip(),
                "must_change_password": False,
            },
        )
        if profile.status_code >= 400:
            http.delete(f"/auth/v1/admin/users/{user_id}")
            sys.exit(f"Could not create the profile: {profile.text}")

    print(f"Founder created: {args.email}")
    if not args.ask_password:
        print(f"Password (shown once, change it in Profile after signing in): {password}")


if __name__ == "__main__":
    main()
