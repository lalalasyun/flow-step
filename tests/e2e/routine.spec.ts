import { expect, test } from "@playwright/test";

test("create, run, reload, complete and clear a routine in preview", async ({ page }) => {
  await page.goto("/?preview=1");
  await expect(
    page.getByText("Browser preview — not connected to G2", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New routine" }).click();
  await page.getByLabel("Routine name").fill("Test morning");
  await page.getByLabel("Step 1", { exact: true }).fill("Prepare bag");
  await page.getByLabel("Seconds (optional)").fill("60");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByLabel("Step 2", { exact: true }).fill("Leave");
  await page.getByRole("button", { name: "Save routine" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Complete step" }).click();
  await expect(page.getByRole("heading", { name: "Leave", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Complete step" }).click();
  await expect(page.getByText("Test morning · Completed")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete all local data" }).click();
  await expect(page.getByText("No routines yet.", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText("No activity yet")).toBeVisible();
});

test("switch language and restore preference", async ({ page }) => {
  await page.goto("/?preview=1");
  await page.getByLabel("Language").selectOption("ja");
  await expect(page.getByRole("heading", { name: "ルーティン", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "ルーティン", exact: true })).toBeVisible();
});

test("embedded phone UI declares fixed scale and focus-safe fields", async ({ page }) => {
  await page.goto("/?preview=1");
  await page.getByRole("button", { name: "New routine" }).click();
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /maximum-scale=1.0, user-scalable=no/,
  );
  const fields = page.locator("input, select, textarea");
  for (const field of await fields.all()) {
    const size = await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  }
  const action = await page.evaluate(() => {
    return getComputedStyle(document.documentElement).touchAction;
  });
  expect(action).toBe("pan-x pan-y");
  const prevented = await page.evaluate(() => {
    const event = new Event("gesturestart", { bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await page.getByLabel("Routine name").fill("Focus-safe input");
  await expect(page.getByLabel("Routine name")).toHaveValue("Focus-safe input");
});
