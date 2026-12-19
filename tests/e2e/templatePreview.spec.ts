import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { makeTemplates } from "../../src/domain/templates";
import { copy, routineSummary } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

for (const language of ["en", "ja"] as const) {
  test(`previews all template steps and timers before editing (${language})`, async ({ page }) => {
    const t = copy[language];
    const template = makeTemplates(language)[1];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      {
        ...emptySnapshot(language),
        routines: [
          { id: "alpha", name: "Alpha", steps: [{ id: "a1", title: "Prepare", seconds: null }] },
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const stored = () => page.evaluate((key) => localStorage.getItem(key), KEY);
    const expectPreview = async () => {
      await expect(heading(template.name)).toBeVisible();
      await expect(page.getByRole("region", { name: t.templatePreview })).toBeVisible();
      await expect(
        page.getByText(routineSummary(template.steps, language), { exact: true }),
      ).toBeVisible();
      const items = page.getByRole("listitem");
      await expect(items).toHaveCount(template.steps.length);
      for (const [index, step] of template.steps.entries()) {
        const item = items.nth(index);
        await expect(item).toContainText(step.title);
        await expect(item).toContainText(
          step.seconds === null
            ? t.untimed
            : t.duration(Math.floor(step.seconds / 60), step.seconds % 60),
        );
      }
      await expect(page.getByLabel(t.name)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
      );
    };

    const before = await stored();
    await button(template.name).click();
    await expectPreview();
    expect(await stored()).toBe(before);

    // Cancelling the preview keeps the routines and creates no draft.
    await button(t.cancel).click();
    await expect(heading(t.routines)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(heading(template.name)).toHaveCount(0);
    expect(await stored()).toBe(before);
    await button(t.add).click();
    await expect(page.getByLabel(t.name)).toHaveValue("");
    await button(t.cancel).click();

    // Going back from the preview changes nothing either.
    await button(template.name).click();
    await expectPreview();
    await button(t.back).click();
    await expect(heading(t.routines)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
    expect(await stored()).toBe(before);

    // Applying the template opens the editor with its steps and timers.
    await button(template.name).click();
    await button(t.useTemplate).click();
    await expect(heading(t.add)).toBeVisible();
    await expect(page.getByLabel(t.name)).toHaveValue(template.name);
    for (const [index, step] of template.steps.entries()) {
      await expect(page.getByLabel(`${t.step} ${index + 1}`, { exact: true })).toHaveValue(
        step.title,
      );
    }
    const switches = page.getByRole("switch", { name: t.timer, exact: true });
    await expect(switches).toHaveCount(template.steps.length);
    for (const [index, step] of template.steps.entries()) {
      await expect(switches.nth(index)).toHaveAttribute(
        "aria-checked",
        String(step.seconds !== null),
      );
    }
    const minutesInputs = page.getByLabel(t.minutes, { exact: true });
    const secondsInputs = page.getByLabel(t.seconds, { exact: true });
    await expect(minutesInputs).toHaveCount(1);
    await expect(minutesInputs).toHaveValue("25");
    await expect(secondsInputs).toHaveCount(1);
    await expect(secondsInputs).toHaveValue("00");
    // Leaving the editor discards the applied template.
    await button(t.cancel).click();
    await expect(page.getByRole("article")).toHaveCount(1);
    expect(await stored()).toBe(before);

    await button(template.name).click();
    await expectPreview();
    await button(t.useTemplate).click();
    await button(t.save).click();
    await expect(page.getByRole("article")).toHaveCount(2);
    const created = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: template.name, exact: true }),
    });
    await expect(created).toHaveCount(1);
    await expect(created).toContainText(routineSummary(template.steps, language));
    const after = JSON.parse((await stored())!);
    expect(after.routines).toHaveLength(2);
    const saved = after.routines.find(
      (routine: { name: string }) => routine.name === template.name,
    );
    expect(
      saved.steps.map((step: { title: string; seconds: number | null }) => [
        step.title,
        step.seconds,
      ]),
    ).toEqual(template.steps.map((step) => [step.title, step.seconds]));
  });

  test(`cancelling a template preview leaves the first run unchanged (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    const template = makeTemplates(language)[2];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot)),
      emptySnapshot(language),
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const before = await page.evaluate((key) => localStorage.getItem(key), KEY);

    await button(template.name).click();
    await expect(heading(template.name)).toBeVisible();
    await expect(page.getByRole("region", { name: t.templatePreview })).toBeVisible();
    const items = page.getByRole("listitem");
    await expect(items).toHaveCount(template.steps.length);
    for (const [index, step] of template.steps.entries()) {
      const item = items.nth(index);
      await expect(item).toContainText(step.title);
      await expect(item).toContainText(
        step.seconds === null
          ? t.untimed
          : t.duration(Math.floor(step.seconds / 60), step.seconds % 60),
      );
    }
    await button(t.cancel).click();
    await expect(heading(t.getStarted)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(before);
  });
}
