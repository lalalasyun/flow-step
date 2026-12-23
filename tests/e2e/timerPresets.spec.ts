import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy, routineSummary } from "../../src/i18n";

const presets = [
  { seconds: 30, en: "30 sec", ja: "30秒" },
  { seconds: 60, en: "1 min", ja: "1分" },
  { seconds: 180, en: "3 min", ja: "3分" },
  { seconds: 300, en: "5 min", ja: "5分" },
  { seconds: 1500, en: "25 min", ja: "25分" },
] as const;

for (const language of ["en", "ja"] as const) {
  test(`timer presets set durations and keep manual entry available (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    const routineName = language === "en" ? "Focus routine" : "集中ルーティン";
    const firstTitle = language === "en" ? "First task" : "最初の作業";
    const secondTitle = language === "en" ? "Second task" : "次の作業";
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript((snapshot) => {
      localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
    }, emptySnapshot(language));
    await page.goto("/?preview=1");

    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    const switches = page.getByRole("switch", { name: t.timer, exact: true });

    // New routine starts untimed; enabling the timer reveals presets and a valid default.
    await button(t.add).click();
    const groups = page.getByRole("group", { name: t.timerPresets });
    await expect(groups).toHaveCount(0);
    await switches.first().click();
    await expect(groups).toHaveCount(1);
    await expect(minutes.nth(0)).toHaveValue("1");
    await expect(seconds.nth(0)).toHaveValue("00");
    const firstPresets = groups.first();
    for (const preset of presets) {
      const presetButton = firstPresets.getByRole("button", {
        name: preset[language],
        exact: true,
      });
      await expect(presetButton).toBeVisible();
      const box = await presetButton.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    await firstPresets.getByRole("button", { name: presets[4][language], exact: true }).click();
    await expect(minutes.nth(0)).toHaveValue("25");
    await expect(seconds.nth(0)).toHaveValue("00");
    await expect(
      firstPresets.getByRole("button", { name: presets[4][language], exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    // Manual entry stays available and clears the preset selection.
    await minutes.nth(0).fill("1");
    await seconds.nth(0).fill("30");
    await expect(minutes.nth(0)).toHaveValue("1");
    await expect(seconds.nth(0)).toHaveValue("30");
    await expect(
      firstPresets.getByRole("button", { name: presets[4][language], exact: true }),
    ).toHaveAttribute("aria-pressed", "false");

    // Every preset sets its own duration and can be followed by manual entry.
    await page.getByLabel(t.name).fill(routineName);
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill(firstTitle);
    for (const preset of presets) {
      await firstPresets.getByRole("button", { name: preset[language], exact: true }).click();
      await expect(minutes.nth(0)).toHaveValue(String(Math.floor(preset.seconds / 60)));
      await expect(seconds.nth(0)).toHaveValue(String(preset.seconds % 60).padStart(2, "0"));
    }
    await minutes.nth(0).fill("0");
    await seconds.nth(0).fill("45");
    await expect(minutes.nth(0)).toHaveValue("0");
    await expect(seconds.nth(0)).toHaveValue("45");
    await firstPresets.getByRole("button", { name: presets[4][language], exact: true }).click();
    await expect(minutes.nth(0)).toHaveValue("25");
    await expect(seconds.nth(0)).toHaveValue("00");

    // Presets apply only to their own step once its timer is enabled.
    await button(t.addStep).click();
    await page.getByLabel(`${t.step} 2`, { exact: true }).fill(secondTitle);
    await expect(groups).toHaveCount(1);
    await switches.nth(1).click();
    await expect(groups).toHaveCount(2);
    const secondPresets = groups.last();
    await expect(minutes.nth(1)).toHaveValue("1");
    await expect(seconds.nth(1)).toHaveValue("00");
    await secondPresets.getByRole("button", { name: presets[2][language], exact: true }).click();
    await expect(minutes.nth(1)).toHaveValue("3");
    await expect(seconds.nth(1)).toHaveValue("00");
    await switches.nth(1).click();
    await switches.nth(1).click();
    await expect(minutes.nth(1)).toHaveValue("3");
    await expect(seconds.nth(1)).toHaveValue("00");
    await expect(minutes.nth(0)).toHaveValue("25");
    await expect(seconds.nth(0)).toHaveValue("00");

    // Existing save flow persists preset and manual values.
    await button(t.save).click();
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: routineName, exact: true }),
    });
    await expect(card).toBeVisible();
    await expect(card).toContainText(
      routineSummary(
        [
          { id: "s1", title: firstTitle, seconds: 1500 },
          { id: "s2", title: secondTitle, seconds: 180 },
        ],
        language,
      ),
    );
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("flowstep.snapshot.v1") ?? "null"),
    );
    expect(
      stored.routines[0].steps.map((step: { seconds: number | null }) => step.seconds),
    ).toEqual([1500, 180]);
  });
}
