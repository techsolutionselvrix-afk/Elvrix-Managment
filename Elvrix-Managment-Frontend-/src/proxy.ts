import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Runs before every portal page: login and role check (architecture document,
// "Folder structure"). It sends people where AccountGate would, before any page
// code reaches the browser. The API and database still enforce every rule.
type Account = { role: "founder" | "member"; must_change_password: boolean };

async function account(token: string): Promise<Account | "closed" | null | undefined> {
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
  if (!api) return undefined;
  try {
    const r = await fetch(api + "/v1/me", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    if (r.ok) return (await r.json()) as Account;
    const code = (await r.json().catch(() => null))?.error?.code;
    if (code === "SITE_CLOSED") return "closed";
    if (["SESSION_REQUIRED", "PROFILE_MISSING", "INACTIVE"].includes(code)) return null;
  } catch {}
  // Unknown: let the page load and show its own error and retry state.
  return undefined;
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();
  const path = request.nextUrl.pathname;
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getUser() checks the token with Supabase Auth and refreshes the session cookies.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // Auth unreachable: let the page show its own error and retry state.
  if (error && error.name !== "AuthSessionMissingError" && ![400, 401, 403].includes(error.status ?? 0))
    return response;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const who = user && session ? await account(session.access_token) : null;
  if (who === undefined) return response;

  const founder = path.startsWith("/founder");
  const target =
    who === "closed"
      ? "/closed"
      : !who
        ? founder
          ? "/founder/login"
          : "/team/login"
        : who.must_change_password
          ? "/team/new-password"
          : who.role === "founder"
            ? "/founder"
            : "/team";
  const stay =
    target === path ||
    (target === "/team" && !founder && path !== "/team/new-password") ||
    (target === "/founder" && founder);
  if (stay) return response;
  const redirect = NextResponse.redirect(new URL(target, request.url));
  response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}

export const config = {
  // Portal pages only; the login pages and /closed stay public.
  matcher: ["/founder", "/founder/((?!login).*)", "/team", "/team/((?!login).*)"],
};
