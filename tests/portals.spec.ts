import { expect, test, type Page } from "@playwright/test";
import { createState, mockBackend, MEMBER } from "./mock-api";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (page: Page, label: string, value: string) =>
  page.getByLabel(label, { exact: true }).first().fill(value);
const nav = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).first().click();

// The opening animation covers the page on every load; keep it short except in its own test.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

test("opening animation plays on every visit, refresh and sign-out", async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  const state = createState();
  state.passwordChanged = true;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await mockBackend(page, state);
  const opening = page.locator("[data-opening]");
  const plays = async () => {
    await expect(opening).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(opening).toBeVisible();
    await expect(opening).toBeHidden();
  };

  await page.goto("/");
  await plays();
  await expect(page).toHaveURL(/founder\/login$/);
  await page.goto("/team/login");
  await plays();
  await page.reload();
  await plays();

  // Straight to the dashboard after signing in.
  await fill(page, "Team ID", "ELX-001");
  await fill(page, "Password", "correct-password-1");
  await click(page, "Sign in");
  await page.waitForURL("**/team");
  await expect(page.getByText("Present days")).toBeVisible();
  await expect(opening).toBeHidden({ timeout: 500 });
  await page.reload();
  await plays();

  // A click skips it and never reaches the button underneath.
  await page.reload();
  await expect(opening).toBeVisible();
  const button = page.getByRole("button", { name: "Check in", exact: true });
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(opening).toBeHidden({ timeout: 500 });
  await page.waitForTimeout(300);
  expect(state.calls.some((c) => c.path === "/v1/me/check-in")).toBe(false);

  await click(page, "Sign out");
  await page.waitForURL("**/team/login");
  await plays();
  expect(errors).toEqual([]);
});

test("founder manages the company through the API", async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  const state = createState();
  await mockBackend(page, state);

  await page.goto("/founder/login");
  await fill(page, "Email address", "founder@elvrix.test");
  await fill(page, "Password", "correct-password-1");
  await click(page, "Sign in");
  await page.waitForURL("**/founder");
  await expect(page.getByText("Company balance")).toBeVisible();

  await nav(page, "Groups");
  await click(page, "Create group");
  await fill(page, "Group name", "Marketing");
  await click(page, "Save group");
  await expect(page.getByRole("heading", { name: "Marketing →" })).toBeVisible();

  await nav(page, "Members");
  await click(page, "Create team member");
  await fill(page, "Full name", "Kiran Shah");
  await page.getByLabel("Group", { exact: true }).last().selectOption({ label: "Marketing" });
  await click(page, "Save member");
  await expect(page.getByText("ELX-002", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).first().click();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(page.getByText("Kiran Shah")).toBeVisible();
  expect(state.calls.find((c) => c.path === "/v1/members")?.body).toMatchObject({
    full_name: "Kiran Shah",
  });

  // The founder sees and edits a member's full profile.
  const asha = page.locator("section.panel").filter({ hasText: "ELX-001" });
  await expect(asha.getByRole("link", { name: "asha.rao@example.com" })).toBeVisible();
  await expect(asha.getByRole("link", { name: "+91 98765 43210" })).toBeVisible();
  await asha.getByRole("button", { name: "Edit or move" }).click();
  await fill(page, "Email", "asha@example.com");
  await fill(page, "Phone", "+91 90000 00000");
  await page.getByLabel("Photo", { exact: true }).setInputFiles({
    name: "asha.png",
    mimeType: "image/png",
    buffer: Buffer.from("png"),
  });
  await click(page, "Save member");
  await expect(page.getByText("Member updated.")).toBeVisible();
  await expect(asha.getByRole("link", { name: "asha@example.com" })).toBeVisible();
  expect(state.people.find((p) => p.id === MEMBER)).toMatchObject({
    phone: "+91 90000 00000",
    avatar_path: MEMBER + "/photo.png",
  });

  await nav(page, "Attendance");
  await page.getByRole("button").filter({ hasText: "Asha Rao" }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("Present");
  await fill(page, "Reason", "Worked from client site");
  await click(page, "Save attendance");
  await expect(page.getByText("Attendance updated.")).toBeVisible();
  expect(state.status[MEMBER]).toBe("present");

  await nav(page, "Payments");
  await fill(page, "Amount (₹)", "1000.50");
  await fill(page, "Note", "Client advance");
  await click(page, "Save entry");
  await expect(page.getByText("Entry saved.")).toBeVisible();
  await expect(page.getByText("Client advance")).toBeVisible();
  expect(state.calls.find((c) => c.path === "/v1/payments" && c.method === "POST")?.body)
    .toMatchObject({ kind: "income", amount: "1000.50" });

  await nav(page, "Settings");
  await expect(page.getByText("Site hours · IST")).toBeVisible();
  expect(errors).toEqual([]);
});

test("member signs in with a Team ID, sets a password and submits work", async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  const state = createState();
  await mockBackend(page, state);
  await page.setViewportSize({ width: 360, height: 780 });

  await page.goto("/team/login");
  await fill(page, "Team ID", "ELX-001");
  await fill(page, "Password", "correct-password-1");
  await click(page, "Sign in");
  await page.waitForURL("**/team/new-password");
  await fill(page, "New password", "my-own-password-1");
  await fill(page, "Repeat new password", "my-own-password-1");
  await click(page, "Change password");
  await page.waitForURL("**/team");
  await expect(page.getByText("Present days")).toBeVisible();

  // Signing in alone never checks a member in; the button does, once.
  await expect(page.getByRole("button", { name: "Check in", exact: true })).toBeEnabled();
  expect(state.calls.some((c) => c.path === "/v1/me/check-in")).toBe(false);
  await click(page, "Check in");
  await expect(page.getByRole("button", { name: /^Checked in at / })).toBeDisabled();
  await expect(page.getByText("Waiting", { exact: true }).first()).toBeVisible();
  expect(state.status[MEMBER]).toBe("pending");

  await nav(page, "Work updates");
  await fill(page, "Title", "Landing page");
  await fill(page, "Note", "Finished the hero section");
  await page.locator("input[type=file]").setInputFiles({
    name: "report.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await click(page, "Submit update");
  await expect(page.getByText("Work update submitted.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Landing page" })).toBeVisible();
  expect(state.status[MEMBER]).toBe("present");
  expect(state.calls.some((c) => c.path === "/v1/updates/files")).toBe(true);

  // Members see the profiles of their own group.
  await page.getByRole("tab", { name: "My group" }).or(page.getByRole("button", { name: "My group" })).first().click();
  await expect(page.getByText("ELX-001 · Designer")).toBeVisible();
  await expect(page.getByRole("link", { name: "asha.rao@example.com" })).toBeVisible();
  await page.screenshot({ path: "test-results/my-group.png" });

  await nav(page, "Project ideas");
  await click(page, "Share an idea");
  await fill(page, "Title", "Client portal");
  for (const label of ["Description", "Market need", "Profit plan"])
    await fill(page, label, "A clear explanation of at least twenty characters");
  await click(page, "Save idea");
  await expect(page.getByText("Idea shared.")).toBeVisible();

  // Members cannot see founder pages.
  await page.goto("/founder/payments");
  await page.waitForURL("**/team");
  expect(errors).toEqual([]);
});

test("installs as an app with an icon on Android and iPhone", async ({ page, request }) => {
  await mockBackend(page, createState());
  await page.goto("/team/login");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ short_name: "Elvrix", display: "standalone", start_url: "/" });
  const icons = manifest.icons as { src: string; purpose: string }[];
  expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const src of [...icons.map((i) => i.src), apple!]) {
    const r = await request.get(src);
    expect(r.status(), src).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/png");
  }
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
});

for (const [device, viewport] of Object.entries({
  android: { width: 360, height: 780 },
  iphone: { width: 390, height: 844 },
  smallIphone: { width: 320, height: 568 },
  landscape: { width: 844, height: 390 },
}))
  test(`every page fits the screen · ${device}`, async ({ page }) => {
    test.setTimeout(90000);
    const state = createState();
    state.passwordChanged = true;
    await mockBackend(page, state);
    await page.setViewportSize(viewport);
    for (const [root, field, id, paths] of [
      ["/team", "Team ID", "ELX-001", ["", "/updates", "/ideas", "/profile"]],
      ["/founder", "Email address", "founder@elvrix.test",
        ["", "/attendance", "/groups", "/members", "/payments", "/updates", "/ideas", "/settings"]],
    ] as const) {
      await page.context().clearCookies();
      await page.goto(root + "/login");
      await fill(page, field, id);
      await fill(page, "Password", "correct-password-1");
      await click(page, "Sign in");
      await page.waitForURL("**" + root);
      for (const path of paths) {
        await page.goto(root + path);
        await expect(page.locator("main h1")).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expect(page.locator("[data-opening]")).toBeHidden();
        // The page you are on is cyan in the menu.
        for (const item of await page.locator(".nav-item[aria-current]").filter({ visible: true }).all())
          await expect(item).toHaveCSS("color", "rgb(1, 246, 251)");
        await page.screenshot({ path: `test-results/fit/${device}${(root + path).replaceAll("/", "-")}.png` });
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(extra, root + path).toBeLessThanOrEqual(0);
      }
    }
  });

test("proxy sends signed-out visitors to the right login before any page loads", async ({ request }) => {
  for (const [path, login] of [
    ["/founder", "/founder/login"],
    ["/founder/payments", "/founder/login"],
    ["/team", "/team/login"],
    ["/team/updates", "/team/login"],
  ]) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBe(307);
    expect(new URL(r.headers()["location"], "http://x").pathname).toBe(login);
  }
  for (const open of ["/founder/login", "/team/login", "/closed"])
    expect((await request.get(open, { maxRedirects: 0 })).status(), open).toBe(200);
});
