import { test, expect } from "@playwright/test";
test.use({ channel: "msedge" });
for (const width of [360, 768, 1366]) {
  test("component preview " + width, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error" && msg.text().includes("hydrated"))
        errors.push(msg.text());
    });
    await page.setViewportSize({ width, height: 860 });
    await page.emulateMedia({
      reducedMotion: width === 360 ? "reduce" : "no-preference",
    });
    await page.goto("http://127.0.0.1:3000/dev/components");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true }).first();
    await button("Waiting").click();
    await expect(page.getByLabel("Status", { exact: true })).toHaveValue(
      "Waiting",
    );
    await button("Present").click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: info.outputPath("preview.png") });
    for (const mode of ["Loading", "Disabled", "Error", "Normal"]) {
      await button(mode).click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      expect(await page.getByLabel("Title", { exact: true }).isDisabled()).toBe(
        ["Disabled", "Loading"].includes(mode),
      );
    }
    await button("Validate").click();
    await expect(page.getByText("Enter at least 3 characters.")).toBeVisible();
    await page.getByLabel("Title", { exact: true }).fill("Keyboard preview");
    await button("Preview").press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Keyboard preview");
    await page.keyboard.press("Escape");
    await expect(button("Preview")).toBeFocused();
    const upload = page.locator("input[type=file]");
    await upload.setInputFiles({
      name: "test.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("test"),
    });
    await expect(
      page.getByText("Choose a PDF, XLS, XLSX or CSV file."),
    ).toBeVisible();
    await upload.setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("a,b"),
    });
    await expect(button("Remove test.csv")).toBeVisible();
    await button("Reset preview").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Reset" })
      .click();
    await expect(button("Remove test.csv")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
