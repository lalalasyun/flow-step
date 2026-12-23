import { expect, test, type Page } from "@playwright/test";

async function openTab(page: Page, name: string) {
  const nav = page.getByRole("navigation");
  const button = nav.getByRole("button", { name, exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(button).toHaveAttribute("aria-current", "page");
  await expect(nav.locator("[aria-current]")).toHaveCount(1);
}

test("create, run, reload, complete and clear a routine in preview", async ({ page }) => {
  await page.goto("/?preview=1");
  await expect(
    page.getByText("Browser preview — not connected to G2", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New routine" }).click();
  await page.getByLabel("Routine name").fill("Test morning");
  await page.getByLabel("Step 1", { exact: true }).fill("Prepare bag");
  await page.getByRole("switch", { name: "Timer", exact: true }).click();
  await page.getByLabel("Minutes", { exact: true }).fill("1");
  await page.getByLabel("Seconds", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByLabel("Step 2", { exact: true }).fill("Leave");
  await page.getByRole("button", { name: "Save routine" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Complete step" }).click();
  await expect(page.getByRole("heading", { name: "Leave", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Complete step" }).click();
  await openTab(page, "History");
  await expect(page.getByText("Test morning · Completed")).toBeVisible();
  await openTab(page, "Settings");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete all local data" }).click();
  await openTab(page, "Home");
  await expect(page.getByText("No routines yet.", { exact: false })).toBeVisible();
  await page.reload();
  await openTab(page, "History");
  await expect(page.getByText("No activity yet")).toBeVisible();
});

test("switch language and restore preference", async ({ page }) => {
  await page.goto("/?preview=1");
  await page.getByLabel("Language").selectOption("ja");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { name: "はじめに", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "はじめに", exact: true })).toBeVisible();
});

test("embedded phone UI declares fixed scale and focus-safe fields", async ({ page }) => {
  await page.goto("/?preview=1");
  await page.getByRole("button", { name: "New routine" }).click();
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /maximum-scale=1.0, user-scalable=no/,
  );
  const fields = page.locator("input, select, textarea");
  for (const field of await fields.all()) {
    const size = await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  }
  const action = await page.evaluate(() => {
    return getComputedStyle(document.documentElement).touchAction;
  });
  expect(action).toBe("pan-x pan-y");
  const prevented = await page.evaluate(() => {
    const event = new Event("gesturestart", { bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await page.getByLabel("Routine name").fill("Focus-safe input");
  await expect(page.getByLabel("Routine name")).toHaveValue("Focus-safe input");
});

test("read both local documents without restarting the app or losing the draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?preview=1");
  await page.getByRole("button", { name: "New routine" }).click();
  await page.getByLabel("Routine name").fill("Unsaved sample");
  await openTab(page, "Settings");
  const support = "https://github.com/lalalasyun/flow-step/issues/new?template=support.yml";
  await expect(page.getByRole("link", { name: "Support (GitHub)" })).toHaveAttribute(
    "href",
    support,
  );
  const navigation: string[] = [];
  page.on("framenavigated", (frame) => navigation.push(frame.url()));
  for (const name of ["Privacy", "Licenses", "Licenses", "Privacy"]) {
    const opener = page.getByRole("button", { name, exact: true });
    await opener.click();
    const modal = page.getByRole("dialog", { name });
    const body = modal.locator("section");
    await expect(body).toBeVisible();
    if (name === "Privacy") {
      await expect(body).toContainText("Even Hub SDK");
      await expect(body.getByRole("link")).toHaveAttribute("href", support);
      await expect(body.getByRole("link")).toHaveAttribute("target", "_blank");
    } else {
      await expect(body.locator("pre")).toContainText([
        "MIT License Copyright (c) 2026 lalalasyun",
        "@evenrealities/even_hub_sdk@0.0.16",
      ]);
      await expect(body.locator("pre").first()).toContainText("OTHER DEALINGS IN THE SOFTWARE.");
    }
    expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
    await body.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    const back = modal.getByRole("button", { name: "Back" });
    await expect(back).toBeInViewport({ ratio: 1 });
    await back.click();
    await expect(modal).toBeHidden();
    await openTab(page, "Home");
    await expect(page.getByLabel("Routine name")).toHaveValue("Unsaved sample");
    await openTab(page, "Settings");
  }
  await page.getByLabel("Language").selectOption("ja");
  await page.getByRole("button", { name: "ライセンス", exact: true }).click();
  await expect(page.getByRole("heading", { name: "第三者ライセンス" })).toBeVisible();
  await page.getByRole("button", { name: "戻る" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(navigation).toEqual([]);
});

for (const ja of [false, true]) {
  test(
    "narrow bottom navigation keeps the timer running in " + (ja ? "Japanese" : "English"),
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.clock.install();
      await page.goto("/?preview=1");
      if (ja) await page.getByLabel("Language").selectOption("ja");
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      const home = ja ? "ホーム" : "Home";
      await expect(button(home)).toHaveAttribute("aria-current", "page");
      await button(ja ? "新規作成" : "New routine").click();
      await page.getByLabel(ja ? "ルーティン名" : "Routine name").fill("A".repeat(60));
      await page.getByLabel(ja ? "ステップ 1" : "Step 1", { exact: true }).fill("Prepare");
      await page.getByRole("switch", { name: ja ? "タイマー" : "Timer", exact: true }).click();
      await page.getByLabel(ja ? "分" : "Minutes", { exact: true }).fill("1");
      await page.getByLabel(ja ? "秒" : "Seconds", { exact: true }).fill("0");
      await button(ja ? "保存" : "Save routine").click();
      await button(ja ? "開始" : "Start").click();
      const timer = page.getByText(/^0[01]:\d\d$/);
      await expect(timer).toBeVisible();
      const before = await timer.innerText();
      await button(ja ? "ホームに戻る" : "Back to home").click();
      for (const name of [ja ? "履歴" : "History", ja ? "設定" : "Settings", home]) {
        await openTab(page, name);
        const main = page.getByRole("main");
        await expect(page.getByRole("heading", { name: "Prepare" })).toHaveCount(
          name === home ? 1 : 0,
        );
        expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const last = main.getByRole("button").last();
        if (await last.count()) {
          await last.scrollIntoViewIfNeeded();
          await expect(last).toBeInViewport({ ratio: 1 });
          await last.click({ trial: true });
        }
        if (name !== home) await page.clock.fastForward(5000);
      }
      await expect(timer).toHaveText(/^00:([0-4]\d|50)$/);
      expect(await timer.innerText()).not.toBe(before);
      await button(ja ? "中断" : "Pause").click();
    },
  );
}
