import { expect, test } from "@playwright/test";

for (const language of ["en", "ja"]) {
  test(`group, reassign and run legacy routines (${language})`, async ({ page }) => {
    const ja = language === "ja";
    const all = ja ? "すべて" : "All";
    const ungrouped = ja ? "未分類" : "Ungrouped";
    const morning = ja ? "朝" : "Morning";
    const evening = ja ? "夜" : "Evening";
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const filter = page.getByLabel(ja ? "グループで絞り込み" : "Filter by group");
    const group = page.getByLabel(ja ? "グループ" : "Group", { exact: true });
    const clear = button(ja ? "絞り込み解除" : "Clear filter");
    const remove = button(ja ? "グループを削除" : "Delete group");
    const routine = (name: string) =>
      page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
    const assign = async (name: string, previous: string, next: string) => {
      await routine(name)
        .getByRole("button", { name: ja ? "ルーティンの操作" : "Routine actions" })
        .click();
      await routine(name)
        .getByRole("button", { name: ja ? "編集" : "Edit" })
        .click();
      await expect(group).toHaveValue(previous);
      await group.fill(next);
      await button(ja ? "保存" : "Save routine").click();
      await expect(group).toBeHidden();
    };

    await page.goto("/?preview=1");
    await page.getByLabel("Language").waitFor();
    await page.evaluate((language) => {
      const routines = ["Alpha", "Beta", "Gamma"].map((name) => ({
        id: name,
        name,
        steps: [{ id: "one", title: `Run ${name}`, seconds: null }],
      }));
      const snapshot = { version: 1, language, routines, active: null, history: [] };
      localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
    }, language);
    await page.reload();

    await assign("Alpha", "", morning);
    await assign("Gamma", "", morning);
    await filter.selectOption({ label: morning });
    await button(ja ? "上へ移動 · Gamma" : "Move up · Gamma").click();
    await clear.click();
    await expect(page.getByRole("article").getByRole("heading")).toHaveText([
      "Gamma",
      "Beta",
      "Alpha",
    ]);
    await assign("Gamma", morning, "");
    await assign("Beta", "", evening);
    await page.reload();
    await filter.selectOption({ label: ungrouped });
    await expect(routine("Gamma")).toBeVisible();
    await expect(routine("Alpha")).toBeHidden();
    await expect(remove).toBeHidden();
    await clear.click();
    await expect(filter.locator("option:checked")).toHaveText(all);
    await expect(routine("Beta")).toBeVisible();

    await assign("Alpha", morning, evening);
    await filter.selectOption({ label: evening });
    await expect(routine("Alpha")).toBeVisible();
    await expect(routine("Beta")).toBeVisible();
    await expect(routine("Gamma")).toBeHidden();
    page.once("dialog", (dialog) => dialog.dismiss());
    await remove.click();
    await expect(remove).toBeVisible();
    await expect(routine("Gamma")).toBeHidden();
    page.once("dialog", (dialog) => dialog.accept());
    await remove.click();
    await expect(filter.getByRole("option", { name: evening, exact: true })).toHaveCount(0);
    await page.reload();

    await filter.selectOption({ label: ungrouped });
    for (const name of ["Alpha", "Beta", "Gamma"]) {
      await expect(routine(name)).toBeVisible();
    }
    await routine("Alpha")
      .getByRole("button", { name: ja ? "開始" : "Start" })
      .click();
    await expect(page.getByRole("heading", { name: "Run Alpha" })).toBeVisible();
    await button(ja ? "ステップ完了" : "Complete step").click();
    await button(ja ? "履歴" : "History").click();
    await expect(page.getByText(ja ? "Alpha · 完了" : "Alpha · Completed")).toBeVisible();
  });
}
