import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

for (const language of ["en", "ja"] as const) {
  test(`timer switch controls untimed values, restores input and saves (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      {
        ...emptySnapshot(language),
        routines: [
          {
            id: "untimed",
            name: "Untimed routine",
            steps: [{ id: "u1", title: "Prepare", seconds: null }],
          },
          {
            id: "timed",
            name: "Timed routine",
            steps: [{ id: "t1", title: "Focus", seconds: 300 }],
          },
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const switches = page.getByRole("switch", { name: t.timer, exact: true });
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    const presets = page.getByRole("group", { name: t.timerPresets });
    const stored = async () =>
      JSON.parse((await page.evaluate((key) => localStorage.getItem(key), KEY))!);
    const open = async (title: string) => {
      await page
        .getByRole("article")
        .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
        .getByRole("button", { name: `${t.actions} · ${title}` })
        .click();
      await button(t.edit).click();
    };

    await open("Untimed routine");
    const switchBox = await switches.first().boundingBox();
    expect(switchBox?.height).toBeGreaterThanOrEqual(44);
    expect(switchBox?.width).toBeGreaterThanOrEqual(44);
    await expect(switches.first()).toHaveAttribute("aria-checked", "false");
    await expect(minutes).toHaveCount(0);
    await expect(seconds).toHaveCount(0);
    await expect(presets).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    // Turning the timer on starts with a valid duration and exposes the timer controls.
    await switches.first().click();
    await expect(switches.first()).toHaveAttribute("aria-checked", "true");
    await expect(minutes).toHaveCount(1);
    await expect(seconds).toHaveCount(1);
    await expect(presets).toHaveCount(1);
    await expect(minutes).toHaveValue("1");
    await expect(seconds).toHaveValue("00");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    await minutes.fill("1");
    await seconds.fill("30");
    await switches.first().click();
    await expect(switches.first()).toHaveAttribute("aria-checked", "false");
    await expect(minutes).toHaveCount(0);
    await expect(seconds).toHaveCount(0);
    await switches.first().click();
    await expect(minutes).toHaveValue("1");
    await expect(seconds).toHaveValue("30");

    // A timer that is on cannot be saved without a valid duration.
    await minutes.fill("");
    await seconds.fill("");
    await expect(page.getByRole("alert")).toHaveText(t.timerZero);
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: t.editRoutine, exact: true })).toBeVisible();
    expect((await stored()).routines[0].steps[0].seconds).toBeNull();

    await minutes.fill("2");
    await seconds.fill("05");
    await switches.first().click();
    await switches.first().click();
    await expect(minutes).toHaveValue("2");
    await expect(seconds).toHaveValue("05");

    // Adding and moving steps keeps each step's timer switch and value together.
    await button(t.addStep).click();
    await expect(switches).toHaveCount(2);
    await expect(switches.nth(1)).toHaveAttribute("aria-checked", "false");
    await expect(minutes).toHaveCount(1);
    await expect(seconds).toHaveCount(1);
    await expect(presets).toHaveCount(1);
    await page.getByLabel(`${t.step} 2`, { exact: true }).fill("Walk");
    await switches.nth(1).click();
    await expect(minutes).toHaveCount(2);
    await expect(minutes.nth(1)).toHaveValue("1");
    await expect(seconds.nth(1)).toHaveValue("00");
    await minutes.nth(1).fill("0");
    await seconds.nth(1).fill("30");
    await button(t.moveUp).nth(1).click();
    await expect(page.getByLabel(`${t.step} 1`, { exact: true })).toHaveValue("Walk");
    await expect(minutes.nth(0)).toHaveValue("0");
    await expect(seconds.nth(0)).toHaveValue("30");
    await expect(page.getByLabel(`${t.step} 2`, { exact: true })).toHaveValue("Prepare");
    await expect(minutes.nth(1)).toHaveValue("2");
    await expect(seconds.nth(1)).toHaveValue("05");

    await button(t.save).click();
    await expect(page.getByRole("heading", { name: "Untimed routine", exact: true })).toBeVisible();
    expect(
      (await stored()).routines[0].steps.map((step: { title: string; seconds: number | null }) => [
        step.title,
        step.seconds,
      ]),
    ).toEqual([
      ["Walk", 30],
      ["Prepare", 125],
    ]);

    // Existing timed steps keep their switch state and restore edits while toggling.
    await open("Timed routine");
    await expect(switches.first()).toHaveAttribute("aria-checked", "true");
    await expect(minutes).toHaveValue("5");
    await expect(seconds).toHaveValue("00");
    await switches.first().click();
    await expect(minutes).toHaveCount(0);
    await expect(seconds).toHaveCount(0);
    await switches.first().click();
    await expect(minutes).toHaveValue("5");
    await expect(seconds).toHaveValue("00");
    await minutes.fill("0");
    await seconds.fill("45");
    await switches.first().click();
    await switches.first().click();
    await expect(minutes).toHaveValue("0");
    await expect(seconds).toHaveValue("45");
    await switches.first().click();
    await expect(minutes).toHaveCount(0);
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: "Timed routine", exact: true })).toBeVisible();
    expect((await stored()).routines[1].steps[0].seconds).toBeNull();
  });
}
