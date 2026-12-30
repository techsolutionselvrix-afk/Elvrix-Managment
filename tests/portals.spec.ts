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
