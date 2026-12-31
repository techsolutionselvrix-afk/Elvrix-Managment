// In-browser stand-ins for Supabase Auth and the Elvrix API, following the
// API contract in Elvrix-Management-Backend. Used only by Playwright tests.
import type { Page, Request, Route } from "@playwright/test";

export const SUPABASE = "http://supabase.test";
export const API = "http://api.test";
export const FOUNDER = "00000000-0000-4000-8000-000000000001";
export const MEMBER = "00000000-0000-4000-8000-000000000002";
const GROUP = "00000000-0000-4000-8000-0000000000a1";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (sub: string, email: string) =>
  [
    b64({ alg: "HS256", typ: "JWT" }),
    b64({
      sub,
      email,
      aud: "authenticated",
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
    "signature",
  ].join(".");

export function createState() {
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(now);
  return {
    today,
    calls: [] as { method: string; path: string; body: unknown }[],
    passwordChanged: false,
    groups: [{ id: GROUP, name: "Design", description: "Interfaces" }],
    people: [
      {
        id: FOUNDER,
        full_name: "Riya Founder",
        team_id: "FOUNDER",
        designation: null,
        is_active: true,
        role: "founder",
        group_id: null,
        avatar_path: null,
        contact_email: null,
        phone: null,
        joined_on: "2026-01-01",
      },
      {
        id: MEMBER,
        full_name: "Asha Rao",
        team_id: "ELX-001",
        designation: "Designer",
        is_active: true,
        role: "member",
        group_id: GROUP,
        avatar_path: null,
        contact_email: "asha.rao@example.com",
        phone: "+91 98765 43210",
        joined_on: "2026-01-01",
      },
    ] as Record<string, unknown>[],
    status: { [FOUNDER]: "present", [MEMBER]: "not_marked" } as Record<string, string>,
    checkedIn: {} as Record<string, string>,
    updates: [] as Record<string, unknown>[],
    ideas: [] as Record<string, unknown>[],
    payments: [] as Record<string, unknown>[],
    changes: [] as Record<string, unknown>[],
    holidays: [] as Record<string, unknown>[],
    settings: {
      site_open: "00:00",
      site_close: "23:59",
      checkin_start: "00:01",
      checkin_end: "23:57",
      finalize_at: "23:58",
      working_days: [1, 2, 3, 4, 5, 6, 7],
      idea_cycle_days: 14,
    },
  };
}
type State = ReturnType<typeof createState>;

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*" },
    body: JSON.stringify(body),
  });

function caller(request: Request) {
  const token = request.headers()["authorization"]?.split(" ")[1];
  if (!token) return null;
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString())
    .sub as string;
}

export async function mockBackend(page: Page, state: State) {
  await page.route(SUPABASE + "/auth/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/token")) {
      const { email, password } = request.postDataJSON();
      const id = email.startsWith("elx-001") ? MEMBER : FOUNDER;
      if (password !== "correct-password-1" && !(id === MEMBER && state.passwordChanged))
        return json(route, { error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
      const user = { id, email, aud: "authenticated", role: "authenticated" };
      return json(route, {
        access_token: jwt(id, email),
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "refresh",
        user,
      });
    }
    if (path.endsWith("/logout")) return route.fulfill({ status: 204 });
    return json(route, {});
  });

  await page.route(API + "/**", async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "authorization,content-type",
          "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE",
        },
      });
    const url = new URL(request.url());
    const path = url.pathname;
    const q = url.searchParams;
    let body: Record<string, unknown> = {};
    try {
      body = request.postDataJSON() ?? {};
    } catch {}
    state.calls.push({ method, path, body });
    const who = caller(request);
    const person = (id: string) => state.people.find((p) => p.id === id)!;
    const founderOnly = () => who !== FOUNDER;

    if (path === "/v1/clock")
      return json(route, {
        now: new Date().toISOString(),
        is_open: true,
        site_open: "00:00:00",
        site_close: "23:59:00",
        checkin_start: "00:01:00",
        checkin_end: "23:57:00",
        finalize_at: "23:58:00",
        is_working_day: true,
      });
    if (!who)
      return json(route, { error: { code: "SESSION_REQUIRED", message: "Sign in." } }, 401);
    const me = person(who);
    const group = state.groups.find((g) => g.id === me.group_id);

    if (path === "/v1/me")
      return json(route, {
        ...me,
        must_change_password: who === MEMBER && !state.passwordChanged,
        group_name: group?.name ?? null,
      });
    if (path === "/v1/me/check-in") {
      if (state.status[who] === "not_marked") {
        state.status[who] = "pending";
        state.checkedIn[who] = new Date().toISOString();
      }
      return json(route, { status: state.status[who] });
    }
    if (path === "/v1/me/password") {
      state.passwordChanged = true;
      return json(route, { ok: true });
    }
    const paidTo = (id: string) =>
      state.payments.filter((p) => p.kind === "payout" && p.user_id === id);
    const sum = (rows: Record<string, unknown>[]) =>
      rows.reduce((t, r) => t + Number(r.amount), 0);
    if (path === "/v1/me/dashboard")
      return json(route, {
        group_name: group?.name,
        present_days: 4,
        absent_days: 1,
        today_status: state.status[who],
        checked_in_at: state.checkedIn[who] ?? null,
        work_updates: state.updates.filter((u) => u.user_id === who).length,
        ideas: state.ideas.filter((i) => i.author_id === who).length,
        received: sum(paidTo(who)),
        idea_due_on: "2027-01-10",
      });
    if (path === "/v1/me/attendance")
      return json(route, [{ work_date: state.today, status: state.status[who] }]);
    if (path === "/v1/me/payouts")
      return json(route, {
        items: paidTo(who).map((p) => ({ ...p, paid_on: p.day })),
        next_offset: null,
      });
    if (path === "/v1/me/profile") {
      Object.assign(me, { full_name: body.full_name });
      return json(route, { ok: true });
    }
    if (path === "/v1/people")
      return json(
        route,
        who === FOUNDER ? state.people : state.people.filter((p) => p.group_id === me.group_id),
      );
    if (path === "/v1/groups" && method === "GET") return json(route, state.groups);
    if (path === "/v1/groups" && method === "POST") {
      const g = { id: crypto.randomUUID(), name: body.name, description: body.description };
      state.groups.push(g as (typeof state.groups)[0]);
      return json(route, g, 201);
    }
    if (path === "/v1/holidays") return json(route, state.holidays);
    if (path === "/v1/settings") return json(route, state.settings);
    if (path === "/v1/files/url") return json(route, { url: API + "/file/" + q.get("path") });

    if (path === "/v1/updates/files")
      return json(route, { path: who + "/" + state.today + "/x.pdf", file_name: "report.pdf" }, 201);
    if (path === "/v1/updates" && method === "POST") {
      if (state.status[who] === "pending") state.status[who] = "present";
      state.updates.unshift({
        id: crypto.randomUUID(),
        user_id: who,
        work_date: state.today,
        title: body.title,
        note: body.note,
        follow_up_on: null,
        follow_up_note: null,
        created_at: new Date().toISOString(),
        work_files: body.files,
        profiles: { full_name: me.full_name, avatar_path: null, group_id: me.group_id },
      });
      return json(route, { id: "u1" }, 201);
    }
    if (path === "/v1/updates")
      return json(route, {
        items: state.updates.filter((u) => !q.get("who") || u.user_id === q.get("who")),
        next_offset: null,
      });
    if (path === "/v1/ideas" && method === "GET")
      return json(
        route,
        state.ideas.map((i) => ({ ...i, author_name: person(i.author_id as string).full_name })),
      );
    if (path === "/v1/ideas" && method === "POST") {
      state.ideas.unshift({
        ...body,
        id: crypto.randomUUID(),
        author_id: who,
        created_at: new Date().toISOString(),
      });
      return json(route, { id: "i1" }, 201);
    }

    // Founder only from here.
    if (founderOnly())
      return json(route, { error: { code: "FOUNDER_ONLY", message: "Only the founder can do this." } }, 403);
    if (path === "/v1/founder/dashboard") {
      const income = sum(state.payments.filter((p) => p.kind === "income"));
      const expense = sum(state.payments.filter((p) => p.kind === "expense"));
      const paid = sum(state.payments.filter((p) => p.kind === "payout"));
      const today: Record<string, number> = {};
      for (const s of Object.values(state.status)) today[s] = (today[s] ?? 0) + 1;
      return json(route, {
        total_people: state.people.length,
        total_groups: state.groups.length,
        today,
        my_received: 0,
        company_income: income,
        company_expense: expense,
        paid_to_people: paid,
        company_balance: income - expense - paid,
      });
    }
    if (path.startsWith("/v1/attendance/day/"))
      return json(
        route,
        state.people.map((p) => ({
          user_id: p.id,
          full_name: p.full_name,
          role: p.role,
          group_name: state.groups.find((g) => g.id === p.group_id)?.name ?? null,
          status: state.status[p.id as string] ?? "not_marked",
          checked_in_at: state.checkedIn[p.id as string] ?? null,
          set_by_founder: false,
        })),
      );
    if (path.startsWith("/v1/attendance/changes/")) return json(route, state.changes);
    if (path === "/v1/attendance" && method === "PUT") {
      state.status[body.user_id as string] = body.status as string;
      state.changes.unshift({
        id: state.changes.length + 1,
        work_date: body.day,
        old_status: null,
        new_status: body.status,
        reason: body.reason,
        changed_at: new Date().toISOString(),
      });
      return json(route, { ok: true });
    }
    if (path === "/v1/attendance/report")
      return route.fulfill({
        status: 200,
        contentType: "text/csv",
        headers: { "access-control-allow-origin": "*" },
        body: "Name,Team ID\nAsha Rao,ELX-001\n",
      });
    if (path === "/v1/members" && method === "POST") {
      const id = crypto.randomUUID();
      state.people.push({
        id,
        full_name: body.full_name,
        team_id: "ELX-002",
        designation: body.designation,
        is_active: true,
        role: "member",
        group_id: body.group_id,
        avatar_path: null,
        contact_email: null,
        phone: null,
        joined_on: state.today,
      });
      return json(route, { id, team_id: "ELX-002", password: "Temp-Pass-1234" }, 201);
    }
    const member = path.match(/^\/v1\/members\/([^/]+)(\/avatar)?$/);
    if (member) {
      if (founderOnly())
        return json(route, { error: { code: "FOUNDER_ONLY", message: "No." } }, 403);
      const p = person(member[1]);
      if (member[2]) p.avatar_path = p.id + "/photo.png";
      else Object.assign(p, body);
      return json(route, { ok: true, path: p.avatar_path });
    }
    if (path === "/v1/payments" && method === "GET")
      return json(route, {
        items: state.payments.filter((p) => p.kind === q.get("kind")),
        total: 0,
        next_offset: null,
      });
    if (path === "/v1/payments" && method === "POST") {
      const row = { ...body, amount: Number(body.amount), id: body.id ?? crypto.randomUUID() };
      state.payments.push(row);
      return json(route, row, 201);
    }
    return json(route, { error: { code: "NOT_FOUND", message: "Not mocked: " + path } }, 404);
  });
}
