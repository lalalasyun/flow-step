import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

for (const language of ["en", "ja"] as const) {
  test(`Smart Paste previews timers, flags ambiguity and limits before applying (${language})`, async ({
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
        routines: [
          { id: "alpha", name: "Alpha", steps: [{ id: "a1", title: "Prepare", seconds: null }] },
        ],
      },
    );
    await page.goto("/?preview=1");

    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Alpha", exact: true }) })
      .getByRole("button", { name: `${t.actions} · Alpha` })
      .click();
    await button(t.edit).click();

    const name = page.getByLabel(t.name);
    const open = button(t.smartPaste);
    await open.click();
    await expect(open).toHaveAttribute("aria-expanded", "true");
    const panel = page.getByRole("region", { name: t.smartPaste });
    await expect(panel.getByText(t.smartPasteNoChange)).toBeVisible();
    const textarea = panel.getByLabel(t.smartPasteInput);

    await textarea.fill(
      [
        "# Evening reset",
        "",
        "- Drink water 30s",
        "- Stretch 3m",
        "- Meditate 3分",
        "- Breathe 30秒",
        "- Tidy 02:30",
        "- Plan 1分30秒",
        "Clear desk",
      ].join("\n"),
    );

    const preview = panel.getByRole("list").locator("li");
    await expect(
      panel.getByRole("heading", { name: t.smartPastePreview, exact: true }),
    ).toBeVisible();
    await expect(panel.getByText("Evening reset", { exact: true })).toBeVisible();
    await expect(preview).toHaveCount(7);
    await expect(preview.nth(0)).toContainText("Drink water");
    await expect(preview.nth(0)).toContainText(t.duration(0, 30));
    await expect(preview.nth(1)).toContainText("Stretch");
    await expect(preview.nth(1)).toContainText(t.duration(3, 0));
    await expect(preview.nth(2)).toContainText(t.duration(3, 0));
    await expect(preview.nth(3)).toContainText(t.duration(0, 30));
    await expect(preview.nth(4)).toContainText(t.duration(2, 30));
    await expect(preview.nth(5)).toContainText(t.duration(1, 30));
    await expect(preview.nth(6)).toContainText(t.untimed);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    // Nothing in the draft changes while previewing or closing.
    await expect(name).toHaveValue("Alpha");
    await expect(page.getByLabel(`${t.step} 1`, { exact: true })).toHaveValue("Prepare");
    await expect(page.getByLabel(`${t.step} 2`, { exact: true })).toHaveCount(0);
    await button(t.smartPasteClose).click();
    await expect(name).toHaveValue("Alpha");
    await expect(page.getByLabel(`${t.step} 1`, { exact: true })).toHaveValue("Prepare");

    await open.click();
    await textarea.fill("Run 3m then rest 30s\n約3分 準備");
    await expect(panel.getByText(t.smartPasteFix)).toBeVisible();
    await expect(panel.getByText(t.smartPasteMultipleTimers(1, ["3m", "30s"]))).toBeVisible();
    await expect(panel.getByText(t.smartPasteApproximateTimer(2, "3分"))).toBeVisible();
    await expect(button(t.smartPasteApply)).toBeDisabled();
    await expect(name).toHaveValue("Alpha");
    await expect(page.getByLabel(`${t.step} 1`, { exact: true })).toHaveValue("Prepare");

    const many = Array.from(
      { length: 21 },
      (_, i) => `Task ${i + 1} ${i % 2 === 0 ? "30s" : "1m"}`,
    );
    await textarea.fill(many.join("\n"));
    await expect(panel.getByText(t.smartPasteOverflow(21))).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(button(t.smartPasteApply)).toBeEnabled();
    await button(t.smartPasteApply).click();

    await expect(name).toHaveValue("Alpha");
    await expect(page.getByLabel(`${t.step} 20`, { exact: true })).toHaveValue("Task 20");
    await expect(page.getByLabel(`${t.step} 21`, { exact: true })).toHaveCount(0);
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    await expect(minutes).toHaveCount(20);
    await expect(seconds).toHaveCount(20);
    await expect(minutes.nth(0)).toHaveValue("0");
    await expect(seconds.nth(0)).toHaveValue("30");
    await expect(minutes.nth(19)).toHaveValue("1");
    await expect(seconds.nth(19)).toHaveValue("00");
  });

  test(`Smart Paste fills a new routine's heading, steps and timers (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript((snapshot) => {
      localStorage.setItem("flowstep.snapshot.v1", JSON.stringify(snapshot));
    }, emptySnapshot(language));
    await page.goto("/?preview=1");

    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button(t.add).click();
    const name = page.getByLabel(t.name);
    await expect(name).toBeFocused();
    await button(t.smartPaste).click();
    const panel = page.getByRole("region", { name: t.smartPaste });
    await panel
      .getByLabel(t.smartPasteInput)
      .fill(
        `# Morning routine\n\nDrink water 30s\nStretch 3m\nBreathe 30秒\nPlan 02:30\nPrepare 1分30秒`,
      );

    await expect(panel.getByText("Morning routine", { exact: true })).toBeVisible();
    await expect(name).toHaveValue("");
    await button(t.smartPasteApply).click();

    await expect(name).toHaveValue("Morning routine");
    await expect(page.getByLabel(`${t.step} 1`, { exact: true })).toHaveValue("Drink water");
    await expect(page.getByLabel(`${t.step} 2`, { exact: true })).toHaveValue("Stretch");
    await expect(page.getByLabel(`${t.step} 3`, { exact: true })).toHaveValue("Breathe");
    await expect(page.getByLabel(`${t.step} 4`, { exact: true })).toHaveValue("Plan");
    await expect(page.getByLabel(`${t.step} 5`, { exact: true })).toHaveValue("Prepare");
    const minutes = page.getByLabel(t.minutes, { exact: true });
    const seconds = page.getByLabel(t.seconds, { exact: true });
    await expect(minutes).toHaveCount(5);
    await expect(seconds).toHaveCount(5);
    await expect(minutes.nth(0)).toHaveValue("0");
    await expect(seconds.nth(0)).toHaveValue("30");
    await expect(minutes.nth(1)).toHaveValue("3");
    await expect(seconds.nth(1)).toHaveValue("00");
    await expect(minutes.nth(2)).toHaveValue("0");
    await expect(seconds.nth(2)).toHaveValue("30");
    await expect(minutes.nth(3)).toHaveValue("2");
    await expect(seconds.nth(3)).toHaveValue("30");
    await expect(minutes.nth(4)).toHaveValue("1");
    await expect(seconds.nth(4)).toHaveValue("30");

    // Existing save flow continues from the applied steps.
    await button(t.save).click();
    const card = page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Morning routine", exact: true }) });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Drink water");
    await expect(card).toContainText(t.duration(8, 0));
    await expect(card).toBeFocused();
  });
}
