import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

for (const language of ["en", "ja"] as const) {
  const t = copy[language];

  test(`confirms a verified save with a temporary toast (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      ([key, snapshot]) => localStorage.setItem(key, JSON.stringify(snapshot)),
      [KEY, emptySnapshot(language)] as const,
    );
    await page.goto("/?preview=1");
    await expect(page.getByText(t.storageLocation)).toBeVisible();
    await expect(page.getByText(t.saveToast)).toBeHidden();
    await page.getByRole("button", { name: t.add, exact: true }).click();
    await page.getByLabel(t.name).fill("Morning");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("Stretch");
    await page.getByRole("button", { name: t.save }).click();
    const toast = page.getByText(t.saveToast);
    await expect(toast).toBeVisible();
    await expect(page.getByRole("heading", { name: "Morning" })).toBeVisible();
    const box = (await toast.boundingBox())!;
    const add = (await page.getByRole("button", { name: t.add, exact: true }).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(add.y);
    expect(await toast.evaluate((el) => el.contains(document.activeElement))).toBe(false);
    await expect(toast).toBeHidden({ timeout: 8000 });
  });

  test(`keeps the draft and reports the failure when the local write is rejected (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      ([key, snapshot]) => localStorage.setItem(key, JSON.stringify(snapshot)),
      [KEY, emptySnapshot(language)] as const,
    );
    await page.addInitScript((key) => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (name === key) throw new Error("quota exceeded");
        return write.call(this, name, value);
      };
    }, KEY);
    await page.goto("/?preview=1");
    await page.getByRole("button", { name: t.add, exact: true }).click();
    await page.getByLabel(t.name).fill("Morning");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("Stretch");
    const save = page.getByRole("button", { name: t.save });
    await save.click();
    await expect(page.getByRole("alert")).toHaveText(t.invalid);
    await expect(save).toBeFocused();
    await expect(page.getByText(t.saveToast)).toBeHidden();
    await expect(page.getByLabel(t.name)).toHaveValue("Morning");
  });
}
