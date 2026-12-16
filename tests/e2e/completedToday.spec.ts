import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Asia/Tokyo", viewport: { width: 360, height: 740 } });

test("today's check follows local midnight and foreground recovery in both languages", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-01-01T23:58:00+09:00") });
  await page.clock.pauseAt(new Date("2026-01-01T23:59:59+09:00"));
  await page.goto("/?preview=1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const row = page.getByRole("article").filter({ hasText: "Sample" });
  await button("New routine").click();
  await page.getByLabel("Routine name").fill("Sample");
  await page.getByLabel("Step 1", { exact: true }).fill("First");
  await button("Save routine").click();
  await button("Start").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button("Cancel session").click();
  await expect(button("Start")).toBeEnabled();
  await expect(row).not.toContainText("✓");
  await button("Start").click();
  await button("Complete step").click();
  await expect(row).toContainText("✓ Completed today");
  await page.reload();
  await page.getByLabel("Language").selectOption("ja");
  await expect(row).toContainText("✓ 今日完了");
  await page.clock.runFor(1000);
  await expect(row).not.toContainText("✓");
  await button("開始").click();
  await button("ステップ完了").click();
  await expect(row).toContainText("✓ 今日完了");
  // Move the wall clock without firing the interval, as in a suspended WebView.
  await page.clock.setSystemTime(new Date("2026-01-03T00:00:00+09:00"));
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await expect(row).not.toContainText("✓");
});
