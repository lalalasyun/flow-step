import { expect, test } from "@playwright/test";

test("return from the pinned session without resuming or restarting it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?preview=1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const pin = page.getByRole("button", { name: /Back to session|実行画面に戻る/ });
  await button("Morning").click();
  await button("Use this template").click();
  await button("Save routine").click();
  await expect(pin).toHaveCount(0);
  await button("Start").click();
  await expect(pin).toHaveAccessibleName("In progress Morning 1/3 Drink water Back to session");
  await button("Complete step").click();
  await button("Pause").click();
  await page.reload();
  await expect(pin).toHaveAccessibleName("Paused Morning 2/3 Get dressed Back to session");
  for (const tab of ["History", "Settings"]) {
    await button(tab).click();
    await expect(pin).toHaveCount(0);
  }
  await button("Home").click();
  await expect(pin).toHaveAccessibleName("Paused Morning 2/3 Get dressed Back to session");
  await page.getByLabel("Language").selectOption("ja");
  await expect(pin).toHaveAccessibleName("一時停止中 Morning 2/3 Get dressed 実行画面に戻る");
  await page.getByRole("main").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(button("再開")).not.toBeInViewport();
  await expect(pin).toBeInViewport({ ratio: 1 });
  expect((await pin.boundingBox())?.y).toBe(0);
  await pin.click();
  await expect(button("再開")).toBeInViewport({ ratio: 1 });
  await expect(button("ステップ完了")).toBeDisabled();
  await button("再開").click();
  await expect(pin).toHaveAccessibleName("実行中 Morning 2/3 Get dressed 実行画面に戻る");
  await button("ステップ完了").click();
  await button("ステップ完了").click();
  await expect(pin).toHaveCount(0);
  await button("開始").click();
  await pin.click();
  await expect(page.getByRole("heading", { name: "Drink water" })).toBeInViewport();
  page.once("dialog", (dialog) => dialog.accept());
  await button("セッションを中止").click();
  await expect(pin).toHaveCount(0);
  await expect(button("開始")).toBeEnabled();
});
