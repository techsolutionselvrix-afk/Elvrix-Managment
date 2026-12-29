// Run with node tests/member-accounts.mjs. No project credentials or external service is used.
import { createServer } from "node:http";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import next from "next";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(24).toString("hex");
const founder = { id: randomUUID(), email: "founder@example.test" };
const group = { id: randomUUID(), name: "Account tests" };
const profiles = [
  {
    id: founder.id,
    team_id: "Founder",
    role: "founder",
    full_name: "Founder",
    designation: null,
    group_id: null,
    contact_email: null,
    phone: null,
    is_active: true,
    must_change_password: false,
    joined_on: "2026-01-01",
  },
];
const initial = token();
const users = [founder];
const credentials = new Map([[founder.id, hash(initial)]]);
const sessions = new Map();
let failOnce = true;
let missing = false;
const service = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,OPTIONS");
  res.setHeader("Content-Type", "application/json");
  const send = (value, status = 200) => {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  };
  if (req.method === "OPTIONS") return send({});
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;
  let input = "";
  for await (const chunk of req) input += chunk;
  const body = input ? JSON.parse(input) : {};
  const who = sessions.get(req.headers.authorization);
  const admin = req.headers.apikey === process.env.SUPABASE_SECRET_KEY;
  if (path === "/auth/v1/token") {
    const user = users.find((x) => x.email === body.email);
    if (!user || credentials.get(user.id) !== hash(body.password))
      return send({ message: "Invalid credentials" }, 400);
    const access_token = token();
    sessions.set("Bearer " + access_token, user);
    return send({
      access_token,
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: token(),
      user,
    });
  }
  if (path === "/auth/v1/user" && who) {
    if (req.method === "PUT") credentials.set(who.id, hash(body.password));
    return send(who);
  }
  if (path.startsWith("/auth/v1/admin/users") && admin) {
    if (req.method === "POST") {
      if (failOnce) {
        failOnce = false;
        return send({ message: "Unavailable" }, 400);
      }
      const user = { id: randomUUID(), email: body.email };
      users.push(user);
      credentials.set(user.id, hash(body.password));
      return send(user);
    }
    const user = users.find((x) => path.endsWith(x.id));
    if (!user || missing)
      return send({ code: "user_not_found", message: "Not found" }, 404);
    if (req.method === "PUT") credentials.set(user.id, hash(body.password));
    return send(user);
  }
  if (path.endsWith("/rpc/is_founder")) return send(who === founder);
  if (path.endsWith("/rpc/next_team_id") && admin) return send("ELX-001");
  if (path.endsWith("/rpc/password_changed") && who) {
    profiles.find((x) => x.id === who.id).must_change_password = false;
    return send(null);
  }
  if (path.endsWith("/rpc/check_in")) return send("not_marked");
  if (path.endsWith("/rpc/can_manage_money")) return send(false);
  if (path.endsWith("/groups"))
    return send(url.searchParams.has("id") ? group : [group]);
  if (path.endsWith("/profiles")) {
    if (req.method === "POST" && admin) {
      profiles.push({
        ...body,
        contact_email: null,
        phone: null,
        is_active: true,
        joined_on: "2026-01-02",
      });
      return send(null, 201);
    }
    const row = profiles.find(
      (p) => "eq." + p.id === url.searchParams.get("id"),
    );
    if (req.method === "PATCH" && admin) Object.assign(row, body);
    if (req.headers.accept?.includes("vnd.pgrst.object")) return send(row);
    return send(row ? [row] : profiles.filter((p) => p.role === "member"));
  }
  return send({}, 404);
});
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}
process.env.NEXT_PUBLIC_SUPABASE_URL = await listen(service);
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = token();
process.env.SUPABASE_SECRET_KEY = token();
process.env.NEXT_TELEMETRY_DISABLED = "1";
await mkdir("test-results", { recursive: true });
const dir = await mkdtemp(resolve("test-results", "account-"));
for (const file of [
  "src",
  "package.json",
  "postcss.config.mjs",
  "tsconfig.json",
])
  await cp(file, resolve(dir, file), { recursive: true });
await writeFile(
  resolve(dir, "next.config.mjs"),
  "export default {devIndicators:false}",
);
const app = next({ dev: true, webpack: true, dir, hostname: "127.0.0.1" });
const server = createServer(app.getRequestHandler());
let instance;
try {
  await app.prepare();
  const origin = await listen(server);
  instance = await chromium.launch({ channel: "msedge" });
  const page = await instance.newPage();
  page.on("pageerror", (error) => console.error("Page error", error.name));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(new URL(r.url()).pathname, r.status());
  });
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) console.log("Route", new URL(f.url()).pathname);
  });
  page.setDefaultTimeout(30000);
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name, value) =>
    page.getByLabel(name, { exact: true }).first().fill(value);
  async function login(role, password) {
    await page.goto(origin + "/" + role + "/login", { waitUntil: "commit" });
    await fill(
      role === "team" ? "Team ID" : "Email address",
      role === "team" ? " elx- 001 " : founder.email,
    );
    await fill("Password", password);
    await button("Sign in");
  }
  async function change(password) {
    await fill("New password", password);
    await fill("Repeat new password", password);
    await button("Change password");
  }
  async function readAndClose() {
    await button("Show");
    const secret = await page.locator("dialog[open] code").last().innerText();
    assert.equal(secret.length, 14);
    assert.equal(page.url().includes(secret), false);
    await button("Close");
    await page
      .getByRole("dialog", { name: "Have you saved the password?" })
      .getByText("Close", { exact: true })
      .click();
    await page.locator("dialog[open]").first().waitFor({ state: "hidden" });
    assert.equal((await page.content()).includes(secret), false);
    return secret;
  }
  await login("founder", initial);
  await page.waitForURL(origin + "/founder");
  await page.goto(origin + "/founder/members");
  await button("Create team member");
  await fill("Full name", "Account Test");
  await page.locator("dialog[open] select").selectOption(group.id);
  await button("Save member");
  await page.getByText("The member was not created. Try again.").waitFor();
  assert.equal(await page.getByLabel("Full name").inputValue(), "Account Test");
  await button("Save member");
  await page.getByRole("heading", { name: "Member created" }).waitFor();
  const first = await readAndClose();
  await login("team", first);
  await page.waitForURL(origin + "/team/new-password");
  await page.goto(origin + "/team/profile");
  await page.waitForURL(origin + "/team/new-password");
  const second = token();
  await change(second);
  await page.waitForURL(origin + "/team");
  await login("team", first);
  await page.getByText("Incorrect Team ID or password.").waitFor();
  await login("team", second);
  await page.waitForURL(origin + "/team");
  await page.goto(origin + "/team/profile");
  const third = token();
  await fill("Current password", first);
  await change(third);
  await page.getByText("The current password is incorrect.").waitFor();
  await fill("Current password", second);
  await change(third);
  await page.getByText("Password changed").waitFor();
  await login("team", second);
  await page.getByText("Incorrect Team ID or password.").waitFor();
  await login("team", third);
  await page.waitForURL(origin + "/team");
  await login("founder", initial);
  await page.waitForURL(origin + "/founder");
  await page.goto(origin + "/founder/members");
  await button("Reset password");
  missing = true;
  await button("Confirm reset");
  await page
    .getByRole("dialog")
    .getByText(/No Supabase Auth login found for ELX-001/)
    .waitFor();
  missing = false;
  await button("Confirm reset");
  await page.getByRole("heading", { name: "New password" }).waitFor();
  const fourth = await readAndClose();
  await login("team", third);
  await page.getByText("Incorrect Team ID or password.").waitFor();
  await login("team", fourth);
  await page.waitForURL(origin + "/team/new-password");
  assert.equal(users.length, 2);
  console.log("Account lifecycle passed against the local test service.");
} catch (e) {
  console.error(
    "Account test failed",
    e.name,
    e.stack
      ?.split("\n")
      .filter((line) => line.includes("member-accounts.mjs"))
      .join("\n"),
  );
  process.exitCode = 1;
} finally {
  await instance?.close();
  service.close();
  server.close();
  await app.close();
  process.exit(process.exitCode || 0);
}
