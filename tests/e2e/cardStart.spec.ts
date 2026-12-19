import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`start once from the right edge of a narrow card (${language})`, async ({ page }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => {
        localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
      },
      {
        ...emptySnapshot(language),
        routines: ["A", "B"].map((id) => ({
          id,
          name: id.repeat(60),
          steps: [{ id, title: id, seconds: null }],
        })),
      },
    );
    await page.goto("/?preview=1");
    const cards = page.getByRole("article");
    const starts = cards.getByRole("button", { name: t.start, exact: true });
    await expect(starts).toHaveCount(2);
    const card = await cards.first().boundingBox();
    const button = await starts.first().boundingBox();
    expect(button!.x + button!.width).toBeCloseTo(card!.x + card!.width, 0);
    expect(button!.width).toBeGreaterThanOrEqual(44);
    expect(button!.height).toBeGreaterThanOrEqual(44);
    expect(await cards.first().evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await starts.evaluateAll((buttons) => {
      for (const index of [0, 0, 1]) (buttons[index] as HTMLButtonElement).click();
    });
    await expect(page.getByRole("heading", { name: "A", exact: true })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(starts).toHaveCount(0);
    await page.getByRole("button", { name: t.backToHome, exact: true }).click();
    await expect(
      page.getByRole("button", { name: new RegExp(t.backToSession) }),
    ).toHaveAccessibleName(`${t.active} ${"A".repeat(60)} 1/1 A ${t.backToSession}`);
    await expect(starts.first()).toBeDisabled();
    await expect(starts.last()).toBeDisabled();
    await page.getByRole("button", { name: t.pause, exact: true }).click();
    await expect(starts.last()).toBeDisabled();
    await expect(page.getByRole("button", { name: t.resume, exact: true })).toBeEnabled();
  });
}
