import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`create from a long list and recover from the routine limit (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => {
        localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
      },
      {
        ...emptySnapshot(language),
        routines: Array.from({ length: 29 }, (_, i) => ({
          id: String(i),
          name: String(i),
          steps: [{ id: "step", title: "A", seconds: null }],
        })),
      },
    );
    await page.goto("/?preview=1");
    const create = page.getByRole("button", { name: t.add, exact: true });
    const last = page.getByRole("article").last();
    await expect(create).toBeInViewport({ ratio: 1 });
    await expect(last).not.toBeInViewport();
    const initial = await create.boundingBox();
    expect(initial!.height).toBeGreaterThanOrEqual(44);
    expect(initial!.x + initial!.width).toBeGreaterThan(290);
    const main = await page.getByRole("main").boundingBox();
    expect(initial!.y).toBeGreaterThanOrEqual(main!.y + main!.height);
    expect(initial!.y + initial!.height).toBeGreaterThan(450);
    await create.click();
    const name = page.getByLabel(t.name);
    await expect(name).toBeFocused();
    await expect(name).toBeInViewport({ ratio: 1 });
    await expect(create).toBeHidden();
    await name.fill("30");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("B");
    await page.getByRole("button", { name: t.save }).click();
    await expect(create).toBeDisabled();
    await expect(create).toHaveAccessibleDescription(t.routineLimit);
    await expect(page.getByText(t.routineLimit).filter({ visible: true })).toBeInViewport({
      ratio: 1,
    });
    await expect(last.getByRole("heading")).toHaveText("30");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    const row = await last.boundingBox();
    expect(row!.y + row!.height).toBeLessThanOrEqual((await create.boundingBox())!.y);
    await last.getByRole("button", { name: t.actions }).click();
    await expect(last.getByText(t.routineLimit)).toBeVisible();
    await expect(last.getByRole("button", { name: t.duplicate })).toBeDisabled();
    page.once("dialog", (dialog) => dialog.accept());
    await last.getByRole("button", { name: t.remove, exact: true }).click();
    await expect(create).toBeEnabled();
    await expect(page.getByText(t.routineLimit)).toBeHidden();
    expect(await create.boundingBox()).toEqual(initial);
  });
}
