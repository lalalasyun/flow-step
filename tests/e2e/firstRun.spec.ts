import { expect, test } from "@playwright/test";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`home switches between first run and routine use (${language})`, async ({ page }) => {
    const t = copy[language];
    const ja = language === "ja";
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/?preview=1");
    await page.getByLabel("Language").selectOption(language);

    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const button = (name: string) => page.getByRole("button", { name, exact: true });

    await expect(heading("G2 PREVIEW")).toBeVisible();
    await expect(heading(t.getStarted)).toBeVisible();
    await expect(heading(t.templates)).toBeVisible();
    await expect(heading(t.routines)).toHaveCount(0);
    await expect(page.getByRole("article")).toHaveCount(0);
    const demo = (await heading("G2 PREVIEW").boundingBox())!.y;
    const intro = (await heading(t.getStarted).boundingBox())!.y;
    const templates = (await heading(t.templates).boundingBox())!.y;
    expect(demo).toBeLessThan(intro);
    expect(intro).toBeLessThan(templates);
    await expect(button(t.add)).toBeInViewport({ ratio: 1 });
    await button(t.add).click();
    await expect(page.getByLabel(t.name)).toBeFocused();
    await expect(page.getByLabel(t.name)).toBeInViewport({ ratio: 1 });
    await button(t.cancel).click();

    await button(ja ? "朝の準備" : "Morning").click();
    await expect(heading(ja ? "朝の準備" : "Morning")).toBeVisible();
    await button(t.useTemplate).click();
    await button(t.save).click();
    const row = page.getByRole("article").first();
    await expect(row).toHaveCount(1);
    await expect(heading(t.routines)).toBeVisible();
    await expect(heading(t.getStarted)).toHaveCount(0);
    await expect(row.getByRole("button", { name: t.start, exact: true })).toBeEnabled();
    const list = (await heading(t.routines).boundingBox())!.y;
    expect((await heading(t.templates).boundingBox())!.y).toBeGreaterThan(list);

    await row.getByRole("button", { name: t.actions }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await button(t.remove).click();
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(heading(t.routines)).toHaveCount(0);
    await expect(heading(t.getStarted)).toBeVisible();
    const restoredIntro = (await heading(t.getStarted).boundingBox())!.y;
    expect(restoredIntro).toBeLessThan((await heading(t.templates).boundingBox())!.y);
    await expect(button(t.add)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });
}
