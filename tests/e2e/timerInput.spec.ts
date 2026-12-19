import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

for (const language of ["en", "ja"] as const) {
  const t = copy[language];

  test(`timer inputs convert minutes and seconds while preserving stored seconds (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      {
        ...emptySnapshot(language),
        routines: [
          {
            id: "focus",
            name: "Focus",
            steps: [
              { id: "deep", title: "Deep work", seconds: 1500 },
              { id: "quick", title: "Quick reset", seconds: null },
            ],
          },
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const stored = () =>
      page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      }, KEY);
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: "Focus", exact: true }),
    });
    const openEditor = async () => {
      await card.getByRole("button", { name: `${t.actions} · Focus` }).click();
      await button(t.edit).click();
    };
    const minutes = () => page.getByLabel(t.minutes, { exact: true });
    const seconds = () => page.getByLabel(t.seconds, { exact: true });

    const switches = page.getByRole("switch", { name: t.timer, exact: true });
    await openEditor();
    await expect(switches.nth(0)).toHaveAttribute("aria-checked", "true");
    await expect(switches.nth(1)).toHaveAttribute("aria-checked", "false");
    await expect(minutes()).toHaveCount(1);
    await expect(seconds()).toHaveCount(1);
    await expect(minutes().nth(0)).toHaveValue("25");
    await expect(seconds().nth(0)).toHaveValue("00");
    await expect(page.getByText(t.timerEquivalent(1500), { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );

    // Saving an untouched existing timer preserves its stored seconds value.
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: t.editRoutine, exact: true })).toHaveCount(0);
    let snapshot = await stored();
    expect(snapshot.routines[0].steps[0].seconds).toBe(1500);
    expect(snapshot.routines[0].steps[1].seconds).toBeNull();

    // Entering 25 minutes 00 seconds stores 1500 seconds and reopens as 25/00.
    await openEditor();
    await expect(minutes()).toHaveCount(1);
    await switches.nth(1).click();
    await expect(minutes()).toHaveCount(2);
    await minutes().nth(1).fill("25");
    await seconds().nth(1).fill("00");
    await expect(page.getByText(t.timerEquivalent(1500), { exact: true }).last()).toBeVisible();
    await button(t.save).click();
    snapshot = await stored();
    expect(
      snapshot.routines[0].steps.map((step: { seconds: number | null }) => step.seconds),
    ).toEqual([1500, 1500]);
    await expect(card).toContainText(t.duration(50, 0));

    await openEditor();
    await expect(minutes().nth(1)).toHaveValue("25");
    await expect(seconds().nth(1)).toHaveValue("00");

    // Editing seconds converts back to total seconds, including zero-minute timers.
    await seconds().nth(0).fill("30");
    await expect(minutes().nth(0)).toHaveValue("25");
    await button(t.save).click();
    snapshot = await stored();
    expect(snapshot.routines[0].steps[0].seconds).toBe(1530);

    await openEditor();
    await expect(minutes().nth(0)).toHaveValue("25");
    await expect(seconds().nth(0)).toHaveValue("30");
    await minutes().nth(0).fill("0");
    await seconds().nth(0).fill("45");
    await button(t.save).click();
    snapshot = await stored();
    expect(snapshot.routines[0].steps[0].seconds).toBe(45);

    await openEditor();
    await expect(minutes().nth(0)).toHaveValue("0");
    await expect(seconds().nth(0)).toHaveValue("45");
  });

  test(`timer inputs show specific errors and block saving invalid timers (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      {
        ...emptySnapshot(language),
        routines: [
          {
            id: "alpha",
            name: "Alpha",
            steps: [{ id: "a1", title: "Prepare", seconds: null }],
          },
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const stored = () => page.evaluate((key) => localStorage.getItem(key), KEY);
    const before = await stored();
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: "Alpha", exact: true }),
    });
    await card.getByRole("button", { name: `${t.actions} · Alpha` }).click();
    await button(t.edit).click();
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    await page.getByRole("switch", { name: t.timer, exact: true }).click();

    // Out-of-range seconds field.
    await minutes.fill("25");
    await seconds.fill("60");
    await expect(page.getByRole("alert")).toHaveText(t.timerSecondsRange);
    await expect(seconds).toHaveAttribute("aria-invalid", "true");
    await expect(seconds).toHaveAttribute("aria-describedby", /timer-error-/);
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: t.editRoutine, exact: true })).toBeVisible();
    expect(await stored()).toBe(before);
    await expect(seconds).toBeFocused();
    await seconds.fill("-1");
    await expect(page.getByRole("alert")).toHaveText(t.timerSecondsRange);
    await seconds.fill("1.5");
    await expect(page.getByRole("alert")).toHaveText(t.timerSecondsRange);

    // Zero seconds, including an empty minutes field and a zero seconds field.
    await minutes.fill("0");
    await seconds.fill("0");
    await expect(page.getByRole("alert")).toHaveText(t.timerZero);
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: t.editRoutine, exact: true })).toBeVisible();
    expect(await stored()).toBe(before);
    await minutes.fill("");
    await expect(page.getByRole("alert")).toHaveText(t.timerZero);

    // Upper limit: 24 hours is allowed, one second more is rejected.
    await minutes.fill("1440");
    await seconds.fill("00");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText(t.timerEquivalent(86400), { exact: true })).toBeVisible();
    await seconds.fill("01");
    await expect(page.getByRole("alert")).toHaveText(t.timerTooLong);
    await button(t.save).click();
    await expect(page.getByRole("heading", { name: t.editRoutine, exact: true })).toBeVisible();
    expect(await stored()).toBe(before);
    await minutes.fill("1441");
    await seconds.fill("00");
    await expect(page.getByRole("alert")).toHaveText(t.timerTooLong);

    await minutes.fill("1440");
    await seconds.fill("00");
    await button(t.save).click();
    await expect(card).toBeVisible();
    const saved = JSON.parse((await stored())!);
    expect(saved.routines[0].steps[0].seconds).toBe(86400);
    await card.getByRole("button", { name: `${t.actions} · Alpha` }).click();
    await button(t.edit).click();
    await expect(page.getByLabel(t.minutes, { exact: true })).toHaveValue("1440");
    await expect(page.getByLabel(t.seconds, { exact: true })).toHaveValue("00");
  });
}
