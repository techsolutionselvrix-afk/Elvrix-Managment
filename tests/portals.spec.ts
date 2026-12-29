import { expect, test } from "@playwright/test";
test.use({ channel: "msedge", baseURL: "http://127.0.0.1:3000" });
test("preview flows across portals", async ({ page }) => {
  test.setTimeout(45000);
  page.setDefaultTimeout(6500);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const link = async (name: string) => {
    const target = page.getByRole("link", { name, exact: true }).first();
    const href = await target.getAttribute("href");
    await target.click();
    await page.waitForURL("**" + href);
  };
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name: string, s: string) =>
    page.getByLabel(name, { exact: true }).first().fill(s);
  await page.goto("/");
  await page.keyboard.press("Escape");
  await link("Open founder preview");
  await link("Groups");
  await click("Create group");
  await fill("Group name", "Development");
  await click("Save group");
  await link("Members");
  await expect(page.getByText("Member accounts are unavailable")).toBeVisible();
  await link("Team");
  await link("Work updates");
  await fill("Title", "Frontend checks");
  await fill("Note", "Check team and founder visibility");
  await click("Submit update");
  await expect(page.getByText("Frontend checks")).toBeVisible();
  await link("Project ideas");
  await click("Share an idea");
  await fill("Title", "Test the form");
  for (const label of ["Description", "Market need", "Profit plan"])
    await fill(label, "Check form validation and preview");
  await click("Save idea");
  await expect(page.getByText("Edit", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete", exact: true }),
  ).toHaveCount(0);
  await link("Founder");
  await link("Payments");
  await fill("Amount (₹)", "1000.50");
  await fill("Note", "Preview income");
  await click("Save entry");
  await click("Paid to people");
  await page.getByLabel("Person", { exact: true }).selectOption("Team");
  await fill("Amount (₹)", "105.25");
  await click("Save entry");
  await expect(page.getByText("₹895.25")).toBeVisible();
  await link("Attendance");
  await page.getByRole("button").filter({ hasText: "Team" }).click();
  await fill("Reason", "Manual review");
  await click("Save attendance");
  await link("Team");
  await expect(page.getByText("₹105.25", { exact: true })).toBeVisible();
  await expect(page.getByText("Present days").locator("..")).toContainText("1");
  expect(errors).toEqual([]);
});
test("mobile routes", async ({ page }, info) => {
  test.setTimeout(100000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 810 });
  for (const route of [
    "founder/login",
    "team/login",
    "team/new-password",
    "founder",
    "founder/groups",
    "founder/members",
    "founder/attendance",
    "founder/updates",
    "founder/payments",
    "founder/ideas",
    "founder/settings",
    "team",
    "team/profile",
    "team/ideas",
    "team/updates",
  ]) {
    await page.goto("/" + route);
    await page.locator("main").waitFor();
    await page.evaluate(() => document.fonts.ready);
    expect
      .soft(
        await page.evaluate(() => document.documentElement.scrollWidth),
        route,
      )
      .toBe(360);
  }
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/founder/login");
  await page.locator("main").waitFor();
  await page.screenshot({ path: info.outputPath("login.png") });
  expect(errors).toEqual([]);
});
