import { expect, test } from "@playwright/test";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`move routines, reload and start the moved routine (${language})`, async ({ page }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/?preview=1");
    if (language === "ja") await page.getByLabel("Language").selectOption("ja");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const rows = page.getByRole("article");
    const headings = rows.getByRole("heading");
    for (const name of ["A", "B", "C"]) {
      await button(t.add).click();
      await page.getByLabel(t.name).fill(name);
      await page.getByLabel(`${t.step} 1`, { exact: true }).fill(`Step ${name}`);
      await button(t.save).click();
    }
    await expect(button(`${t.moveUp} · A`)).toBeDisabled();
    await expect(button(`${t.moveDown} · C`)).toBeDisabled();
    await button(`${t.moveUp} · B`).click();
    await expect(headings).toHaveText(["B", "A", "C"]);
    await button(`${t.moveDown} · A`).click();
    await expect(headings).toHaveText(["B", "C", "A"]);
    await page.reload();
    await expect(headings).toHaveText(["B", "C", "A"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await rows.nth(1).getByRole("button", { name: t.pin, exact: true }).click();
    await expect(headings).toHaveText(["C", "B", "A"]);
    await expect(button(`${t.moveDown} · C`)).toBeDisabled();
    await expect(button(`${t.moveUp} · B`)).toBeDisabled();
    await button(`${t.moveUp} · A`).click();
    await expect(headings).toHaveText(["C", "A", "B"]);
    await rows.last().getByRole("button", { name: t.pin, exact: true }).click();
    await button(`${t.moveUp} · B`).click();
    await expect(headings).toHaveText(["B", "C", "A"]);
    await page.reload();
    await expect(headings).toHaveText(["B", "C", "A"]);
    await rows.first().getByRole("button", { name: t.start, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Step B", exact: true })).toBeVisible();
  });
}
