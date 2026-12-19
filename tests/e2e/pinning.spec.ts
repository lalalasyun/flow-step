import { expect, test } from "@playwright/test";

test("pin, edit, restore and delete routines in English and Japanese", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?preview=1");
  for (const name of ["First", "Second", "Third"]) {
    await page.getByRole("button", { name: "New routine" }).click();
    await page.getByLabel("Routine name").fill(name);
    await page.getByLabel("Step 1", { exact: true }).fill("Prepare");
    await page.getByRole("button", { name: "Save routine" }).click();
  }
  const rows = page.getByRole("article");
  const names = rows.getByRole("heading");
  const action = (title: string, name: string) =>
    rows.filter({ hasText: title }).getByRole("button", { name, exact: true });
  await action("Third", "Pin").click();
  await expect(names).toHaveText(["Third", "First", "Second"]);
  await action("Third", "Routine actions · Third").click();
  await action("Third", "Edit").click();
  await page.getByLabel("Routine name").fill("Edited");
  await page.getByRole("button", { name: "Save routine" }).click();
  await expect(action("Edited", "Unpin")).toBeVisible();
  await page.getByLabel("Language").selectOption("ja");
  await action("Second", "固定").click();
  await expect(names).toHaveText(["Second", "Edited", "First"]);
  await page.reload();
  await expect(names).toHaveText(["Second", "Edited", "First"]);
  await expect(action("Edited", "固定解除")).toBeInViewport();
  await action("Second", "固定解除").click();
  await expect(names).toHaveText(["Edited", "First", "Second"]);
  await action("Edited", "開始").click();
  await page.getByRole("button", { name: "ホームに戻る" }).click();
  await action("Edited", "ルーティンの操作 · Edited").click();
  await expect(action("Edited", "削除")).toBeDisabled();
  await action("Edited", "キャンセル").click();
  await page.getByRole("button", { name: "ステップ完了" }).click();
  await action("Edited", "ルーティンの操作 · Edited").click();
  page.once("dialog", (dialog) => dialog.accept());
  await action("Edited", "削除").click();
  await expect(names).toHaveText(["First", "Second"]);
  await page.reload();
  await expect(names).toHaveText(["First", "Second"]);
  await expect(rows.getByRole("button", { name: "固定", exact: true })).toHaveCount(2);
});
