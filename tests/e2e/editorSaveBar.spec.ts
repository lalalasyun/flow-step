import { expect, test, type Page } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

const longSnapshot = (language: "en" | "ja") => ({
  ...emptySnapshot(language),
  routines: [
    {
      id: "long",
      name: "Long routine",
      steps: Array.from({ length: 20 }, (_, i) => ({
        id: `s${i}`,
        title: `Step ${i + 1}`,
        seconds: i === 19 ? 300 : null,
      })),
    },
  ],
});

async function openLongRoutine(page: Page, language: "en" | "ja") {
  const t = copy[language];
  await page.addInitScript(
    ([key, snapshot]) => localStorage.setItem(key, JSON.stringify(snapshot)),
    [KEY, longSnapshot(language)] as const,
  );
  await page.goto("/?preview=1");
  await page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Long routine", exact: true }) })
    .getByRole("button", { name: `${t.actions} · Long routine` })
    .click();
  await page.getByRole("button", { name: t.edit, exact: true }).click();
  return t;
}

for (const language of ["en", "ja"] as const) {
  test(`pins the save action below long routines without covering the last line (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const t = await openLongRoutine(page, language);
    const save = page.getByRole("button", { name: t.save, exact: true });
    const cancel = page.getByRole("button", { name: t.cancel, exact: true });
    const main = page.getByRole("main");
    const nav = page.getByRole("navigation");
    const limit = page.getByText(t.limit, { exact: true });

    await expect(save).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(await main.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    const mainBox = (await main.boundingBox())!;
    const navBox = (await nav.boundingBox())!;
    const saveBox = (await save.boundingBox())!;
    const cancelBox = (await cancel.boundingBox())!;
    expect(saveBox.height).toBeGreaterThanOrEqual(44);
    expect(cancelBox.height).toBeGreaterThanOrEqual(44);
    expect(saveBox.y).toBeGreaterThanOrEqual(mainBox.y + mainBox.height);
    expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(navBox.y);
    expect(cancelBox.y + cancelBox.height).toBeLessThanOrEqual(navBox.y);
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(cancel).toBeInViewport({ ratio: 1 });

    await main.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await save.boundingBox()).toEqual(saveBox);
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(limit).toBeInViewport({ ratio: 1 });
    const limitBox = (await limit.boundingBox())!;
    expect(limitBox.y + limitBox.height).toBeLessThanOrEqual(mainBox.y + mainBox.height);
    expect(limitBox.y + limitBox.height).toBeLessThanOrEqual(saveBox.y);

    await main.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.getByLabel(t.name).fill("Pinned save");
    await save.click();
    const saved = page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Pinned save", exact: true }) });
    await expect(saved).toBeVisible();
    await expect(saved).toBeFocused();
    await expect(saved).toBeInViewport({ ratio: 1 });
    await expect(save).toHaveCount(0);
  });

  test(`keeps the pinned save action above a resized keyboard viewport (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const t = await openLongRoutine(page, language);
    const save = page.getByRole("button", { name: t.save, exact: true });
    const main = page.getByRole("main");
    const nav = page.getByRole("navigation");
    const lastStep = page.getByLabel(`${t.step} 20`, { exact: true });
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      "content",
      /interactive-widget=resizes-content/,
    );

    await lastStep.scrollIntoViewIfNeeded();
    await lastStep.focus();
    // A shrinking dynamic viewport stands in for the on-screen keyboard.
    await page.setViewportSize({ width: 320, height: 280 });
    await lastStep.scrollIntoViewIfNeeded();

    const mainBox = (await main.boundingBox())!;
    const navBox = (await nav.boundingBox())!;
    const saveBox = (await save.boundingBox())!;
    const inputBox = (await lastStep.boundingBox())!;
    await expect(save).toBeInViewport({ ratio: 1 });
    expect(saveBox.y).toBeGreaterThanOrEqual(mainBox.y + mainBox.height);
    expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(navBox.y);
    expect(inputBox.y).toBeGreaterThanOrEqual(mainBox.y);
    expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(mainBox.y + mainBox.height);

    await lastStep.fill("Finish");
    await lastStep.press("Enter");
    await expect(page.getByLabel(t.name)).toHaveCount(0);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
    expect(stored.routines[0].steps[19].title).toBe("Finish");
  });

  test(`writes a routine only once when the pinned save form is submitted twice (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const t = copy[language];
    await page.addInitScript(
      ([key, snapshot]) => localStorage.setItem(key, JSON.stringify(snapshot)),
      [KEY, emptySnapshot(language)] as const,
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button(t.add).click();
    await page.getByLabel(t.name).fill("One save");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("Once");

    await page.evaluate((key) => {
      const original = Storage.prototype.setItem;
      const counter = { writes: 0 };
      (window as unknown as { __flowstepWrites: typeof counter }).__flowstepWrites = counter;
      Storage.prototype.setItem = function (this: Storage, name: string, value: string) {
        if (name === key) counter.writes += 1;
        return original.call(this, name, value);
      };
      const form = document.querySelector("form");
      form?.requestSubmit();
      form?.requestSubmit();
    }, KEY);

    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(
      page
        .getByRole("article")
        .filter({ has: page.getByRole("heading", { name: "One save", exact: true }) }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __flowstepWrites: { writes: number } }).__flowstepWrites.writes,
      ),
    ).toBe(1);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
    expect(stored.routines).toHaveLength(1);
  });
}
