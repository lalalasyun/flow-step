import { expect, test } from "@playwright/test";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`routine menu stays separate from execution (${language})`, async ({ page }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/?preview=1");
    await page.getByLabel("Language").selectOption(language);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button(t.add).click();
    await page.getByLabel(t.name).fill("Alpha");
    const step = page.getByLabel(`${t.step} 1`, { exact: true });
    await step.fill("Prepare");
    await button(t.save).click();
    const row = page.getByRole("article").first();
    const open = row.getByRole("button", { name: t.actions });
    const menu = page.getByRole("dialog");
    const start = row.getByRole("button", { name: t.start, exact: true });
    await expect(button(t.edit)).toBeHidden();
    await open.click();
    for (const name of [t.edit, t.duplicate, t.remove, t.cancel]) {
      await expect(menu.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    await expect(menu.getByRole("separator")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(start).toBeEnabled();
    await open.click();
    page.once("dialog", (d) => d.dismiss());
    await button(t.remove).click();
    await button(t.cancel).click();
    await expect(start).toBeEnabled();
    await open.click();
    await button(t.duplicate).click();
    await expect(page.getByLabel(t.name)).toHaveValue("Alpha" + t.copySuffix);
    await expect(step).toHaveValue("Prepare");
    await step.fill("Changed");
    await button(t.save).click();
    await expect(page.getByRole("article")).toHaveCount(2);
    await page.reload();
    await expect(row).toContainText("Prepare");
    await expect(page.getByRole("article").last()).toContainText("Changed");
    await expect(start).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await start.click();
    await expect(button(t.backToHome)).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await button(t.backToHome).click();
    await expect(start).toBeDisabled();
  });
}
