import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { makeTemplates } from "../../src/domain/templates";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`confirms before discarding unsaved routine edits (${language})`, async ({ page }) => {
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
        ],
      },
    );
    await page.goto("/?preview=1");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const routine = (name: string) =>
      page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
    const name = page.getByLabel(t.name);
    const step = page.getByLabel(`${t.step} 1`, { exact: true });
    const open = async (title: string) => {
      await routine(title)
        .getByRole("button", { name: `${t.actions} · ${title}` })
        .click();
      await button(t.edit).click();
    };
    const dialogs: string[] = [];
    let acceptDialog = false;
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void (acceptDialog ? dialog.accept() : dialog.dismiss());
    });
    const expectDialogs = (count: number) => {
      expect(dialogs).toEqual(Array(count).fill(t.discardConfirm));
    };

    // Unchanged drafts close without confirmation.
    await open("Alpha");
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    await open("Alpha");
    await button(t.back).click();
    await expect(routine("Alpha")).toBeVisible();
    expect(dialogs).toEqual([]);

    // Reverting an edit to the original value also closes without confirmation.
    await open("Alpha");
    await name.fill("Changed");
    await name.fill("Alpha");
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    expect(dialogs).toEqual([]);

    // Cancel asks before discarding; continuing keeps the edits.
    await open("Alpha");
    await name.fill("Rewritten");
    await button(t.cancel).click();
    await expect.poll(() => dialogs.length).toBe(1);
    expectDialogs(1);
    await expect(heading(t.editRoutine)).toBeVisible();
    await expect(name).toHaveValue("Rewritten");

    // Back asks as well; accepting discards the edits.
    acceptDialog = true;
    await button(t.back).click();
    await expect(routine("Alpha")).toBeVisible();
    await expect(routine("Alpha")).toContainText("Prepare");
    expectDialogs(2);
    await page.reload();
    await expect(routine("Alpha")).toContainText("Prepare");
    await expect(heading("Rewritten")).toHaveCount(0);

    // A new routine starts unchanged, while step edits ask before discarding.
    acceptDialog = false;
    await button(t.add).click();
    await expect(name).toBeFocused();
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    expectDialogs(2);

    await button(t.add).click();
    await name.fill("Draft");
    await button(t.back).click();
    await expect.poll(() => dialogs.length).toBe(3);
    expectDialogs(3);
    await expect(heading(t.add)).toBeVisible();
    await expect(name).toHaveValue("Draft");

    await step.fill("First");
    acceptDialog = true;
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(heading("Draft")).toHaveCount(0);
    expectDialogs(4);
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(1);

    // A template starts without changes and still protects edits made in the editor.
    acceptDialog = false;
    await button(template.name).click();
    await button(t.useTemplate).click();
    await expect(heading(t.add)).toBeVisible();
    await expect(name).toHaveValue(template.name);
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    expectDialogs(4);

    await button(template.name).click();
    await button(t.useTemplate).click();
    await expect(heading(t.add)).toBeVisible();
    await step.fill("Template step changed");
    await button(t.back).click();
    await expect.poll(() => dialogs.length).toBe(5);
    expectDialogs(5);
    await expect(heading(t.add)).toBeVisible();
    await expect(step).toHaveValue("Template step changed");

    acceptDialog = true;
    await button(t.cancel).click();
    await expect(routine("Alpha")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(heading(template.name)).toHaveCount(0);
    expectDialogs(6);
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(1);

    // Both languages show their own confirmation text.
    expect(t.discardConfirm).toBe(
      language === "ja" ? "未保存の変更を破棄しますか？" : "Discard unsaved changes?",
    );
  });
}
