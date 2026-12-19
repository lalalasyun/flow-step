import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`routine summaries on a narrow screen (${language})`, async ({ page }) => {
    const t = copy[language];
    const ja = language === "ja";
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      {
        ...emptySnapshot(language),
        routines: [[null], [35, null, 30], [60, 60]].map((times, i) => ({
          id: String(i),
          name: `Routine ${i}`,
          steps: times.map((seconds, j) => ({ id: String(j), title: `Task ${j}`, seconds })),
        })),
      },
    );
    await page.goto("/?preview=1");
    const cards = page.getByRole("article");
    await expect(
      cards.first().getByText(ja ? "1ステップ" : "1 step", { exact: true }),
    ).toBeVisible();
    const mixed = cards.nth(1);
    await expect(
      mixed.getByText(ja ? "3ステップ · タイマー計 1分5秒" : "3 steps · Timer total 1m 5s", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      cards.nth(2).getByText(ja ? "2ステップ · 2分0秒" : "2 steps · 2m 0s", { exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await mixed.getByRole("button", { name: t.actions }).click();
    await mixed.getByRole("button", { name: t.edit, exact: true }).click();
    const switches = page.getByRole("switch", { name: t.timer, exact: true });
    await expect(switches.nth(0)).toHaveAttribute("aria-checked", "true");
    await expect(switches.nth(1)).toHaveAttribute("aria-checked", "false");
    await expect(switches.nth(2)).toHaveAttribute("aria-checked", "true");
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    await expect(minutes).toHaveCount(2);
    await expect(seconds).toHaveCount(2);
    await expect(seconds.nth(0)).toHaveValue("35");
    await expect(seconds.nth(1)).toHaveValue("30");
    await switches.nth(1).click();
    await expect(minutes).toHaveCount(3);
    await expect(seconds).toHaveCount(3);
    await expect(minutes.nth(1)).toHaveValue("1");
    await expect(seconds.nth(1)).toHaveValue("00");
    await minutes.nth(1).fill("0");
    await seconds.nth(1).fill("55");
    await page.getByRole("button", { name: t.save }).click();
    await expect(
      mixed.getByText(ja ? "3ステップ · 2分0秒" : "3 steps · 2m 0s", { exact: true }),
    ).toBeVisible();
  });
}
