import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { makeTemplates } from "../../src/domain/templates";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`create and edit routines on a dedicated screen (${language})`, async ({ page }) => {
    const t = copy[language];
    const template = makeTemplates(language)[0];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => {
        localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
      },
      {
        ...emptySnapshot(language),
        routines: [
          { id: "alpha", name: "Alpha", steps: [{ id: "a1", title: "Prepare", seconds: null }] },
          { id: "beta", name: "Beta", steps: [{ id: "b1", title: "Review", seconds: 300 }] },
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const routine = (name: string) =>
      page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
    const name = page.getByLabel(t.name);
    const open = async (title: string) => {
      await routine(title)
        .getByRole("button", { name: `${t.actions} · ${title}` })
        .click();
      await button(t.edit).click();
    };

    // A routine from the list opens the editor as a full screen, not a dialog.
    await open("Alpha");
    await expect(heading(t.editRoutine)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Alpha");

    // Cancelling asks before discarding edits and keeps the stored routine.
    let discardMessage = "";
    await name.fill("Discarded");
    page.once("dialog", (dialog) => {
      discardMessage = dialog.message();
      void dialog.accept();
    });
    await button(t.cancel).click();
    await expect(routine("Alpha")).toContainText("Prepare");
    expect(discardMessage).toBe(t.discardConfirm);
    await page.reload();
    await expect(routine("Alpha")).toContainText("Prepare");
    await expect(heading("Discarded")).toHaveCount(0);

    // Saving returns to the card that was edited.
    await open("Alpha");
    await name.fill("Renamed");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("Stretch");
    await button(t.save).click();
    const renamed = routine("Renamed");
    await expect(renamed).toBeFocused();
    await expect(renamed).toBeInViewport({ ratio: 1 });
    await expect(renamed).toContainText("Stretch");
    await expect(name).toBeHidden();

    // A template first shows every step and timer, then opens the same editor.
    await button(template.name).click();
    await expect(heading(template.name)).toBeVisible();
    await expect(page.getByLabel(`${t.step} 3`, { exact: true })).toHaveCount(0);
    await expect(button(t.useTemplate)).toBeVisible();
    await button(t.useTemplate).click();
    await expect(heading(t.add)).toBeVisible();
    await expect(name).toHaveValue(template.name);
    await expect(page.getByLabel(`${t.step} 3`, { exact: true })).toHaveValue(
      template.steps[2].title,
    );
    await button(t.back).click();
    await expect(page.getByRole("article")).toHaveCount(2);

    // Creating from a template saves it and returns to the new card.
    await button(template.name).click();
    await button(t.useTemplate).click();
    await button(t.save).click();
    await expect(page.getByRole("article")).toHaveCount(3);
    const created = page.getByRole("article").last();
    await expect(created.getByRole("heading")).toHaveText(template.name);
    await expect(created).toBeInViewport({ ratio: 1 });
  });

  test(`a saved routine returns to its card in a long list (${language})`, async ({ page }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(
      (snapshot) => {
        localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
      },
      {
        ...emptySnapshot(language),
        routines: Array.from({ length: 12 }, (_, i) => ({
          id: `routine-${i}`,
          name: `Routine ${i + 1}`,
          steps: [{ id: `step-${i}`, title: "Prepare", seconds: null }],
        })),
      },
    );
    await page.goto("/?preview=1");
    await page.getByRole("button", { name: t.add, exact: true }).click();
    await page.getByLabel(t.name).fill("Last routine");
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill("Finish");
    await page.getByRole("button", { name: t.save, exact: true }).click();
    const last = page.getByRole("article").last();
    await expect(last.getByRole("heading")).toHaveText("Last routine");
    await expect(last).toBeInViewport({ ratio: 1 });
  });
}
