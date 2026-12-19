import { expect, test } from "@playwright/test";
import { emptySnapshot, type Routine } from "../../src/domain/model";
import { transition } from "../../src/domain/transition";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

for (const language of ["en", "ja"] as const) {
  test(`G2 Live Preview simulates steps, timer, pause and completion without touching the session (${language})`, async ({
    page,
  }) => {
    const t = copy[language];
    await page.setViewportSize({ width: 320, height: 568 });
    const routine: Routine = {
      id: "preview-routine",
      name: language === "ja" ? "朝の確認" : "Morning check",
      steps: [
        {
          id: "preview-step-1",
          title: language === "ja" ? "水を飲む" : "Drink water",
          seconds: 5,
        },
        {
          id: "preview-step-2",
          title: language === "ja" ? "ストレッチ" : "Stretch",
          seconds: 60,
        },
        {
          id: "preview-step-3",
          title: language === "ja" ? "持ち物を確認" : "Check bag",
          seconds: null,
        },
      ],
    };
    const other: Routine = {
      id: "active-routine",
      name: language === "ja" ? "実行中ルーティン" : "Ongoing routine",
      steps: [{ id: "active-step", title: "Active step", seconds: 120 }],
    };
    const now = Date.now();
    let snapshot = emptySnapshot(language);
    snapshot = transition(snapshot, { type: "save", routine }, now);
    snapshot = transition(snapshot, { type: "save", routine: other }, now);
    snapshot = transition(
      snapshot,
      { type: "start", routineId: other.id, sessionId: "production-session" },
      now,
    );
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key as string, value as string),
      [KEY, JSON.stringify(snapshot)] as const,
    );
    await page.goto("/?preview=1");

    const stored = () => page.evaluate((key) => localStorage.getItem(key), KEY);
    const before = await stored();
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: routine.name, exact: true }) })
      .getByRole("button", { name: `${t.actions} · ${routine.name}` })
      .click();
    await button(t.edit).click();

    const preview = page.getByRole("region", { name: t.g2Preview });
    await expect(preview).toBeVisible();
    await expect(preview.getByText(t.g2ReferenceBadge, { exact: true })).toBeVisible();
    await expect(preview.getByText(t.g2ReferenceNote, { exact: true })).toBeVisible();
    const screen = preview.getByRole("group", { name: t.g2ScreenLabel });
    const control = (name: string) => preview.getByRole("button", { name, exact: true });
    const hint = (text: string) => preview.getByText(text, { exact: true });
    const expectNoOverflow = async () => {
      const result = await screen.locator("pre").evaluate((node) => ({
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight,
      }));
      expect(result.scrollWidth).toBeLessThanOrEqual(result.clientWidth);
      expect(result.scrollHeight).toBeLessThanOrEqual(result.clientHeight);
    };

    // Selection screen and display-mode comparison.
    await expect(screen).toContainText("FLOWSTEP");
    await expect(screen).toContainText(routine.name);
    await expect(screen).toContainText(language === "ja" ? "3 ステップ" : "3 steps");
    await expect(control(t.g2ModeSelection)).toHaveAttribute("aria-pressed", "true");
    await expect(control(t.g2ModeActive)).toHaveAttribute("aria-pressed", "false");
    await expect(hint(t.g2HintSelection)).toBeVisible();
    await expectNoOverflow();

    // Simulated tap starts the draft and shows its timer.
    await control(t.g2SimulateTap).click();
    await expect(control(t.g2ModeActive)).toHaveAttribute("aria-pressed", "true");
    await expect(screen).toContainText(routine.steps[0].title);
    await expect(screen).toContainText("1/3");
    await expect(screen).toContainText(/00:0[45]/);
    await expect(hint(t.g2HintRunning)).toBeVisible();
    await expectNoOverflow();

    // Fast-forward to time up, then pause and resume without advancing.
    await control(t.g2AdvanceTime).click();
    await expect(screen).toContainText("00:00");
    await expect(screen).toContainText(language === "ja" ? "時間です" : "Time is up");
    await expect(screen).toContainText(routine.steps[0].title);
    await control(t.g2SimulateScrollDown).click();
    await expect(screen).toContainText(
      language === "ja" ? "中断中 · タップで再開" : "Paused · Tap to resume",
    );
    await expect(hint(t.g2HintPaused)).toBeVisible();
    await control(t.g2SimulateTap).click();
    await expect(hint(t.g2HintRunning)).toBeVisible();
    await expect(screen).toContainText(routine.steps[0].title);

    // Tap completes the current step, scrolling pauses and resumes, and the
    // last tap completes the preview.
    await control(t.g2SimulateTap).click();
    await expect(screen).toContainText(routine.steps[1].title);
    await expect(screen).toContainText("2/3");
    await expect(screen).toContainText(/01:00|00:5[0-9]/);
    await control(t.g2SimulateScrollDown).click();
    await expect(hint(t.g2HintPaused)).toBeVisible();
    await control(t.g2SimulateScrollDown).click();
    await expect(hint(t.g2HintRunning)).toBeVisible();
    await expect(screen).toContainText(routine.steps[1].title);
    await control(t.g2SimulateTap).click();
    await expect(screen).toContainText(routine.steps[2].title);
    await expect(screen).toContainText("3/3");
    await control(t.g2SimulateTap).click();
    await expect(hint(t.g2HintCompleted)).toBeVisible();
    await expect(screen).toContainText("FLOWSTEP");
    await expect(screen).toContainText(routine.name);
    await expect(screen).toContainText(t.completed);
    await expect(screen).not.toContainText(language === "ja" ? "タップで開始" : "Tap to start");
    await expect(control(t.g2SimulateTap)).toBeDisabled();
    await expect(control(t.g2SimulateScrollDown)).toBeDisabled();
    await expect(control(t.g2ModeSelection)).toHaveAttribute("aria-pressed", "true");
    await expectNoOverflow();

    // The completion confirmation returns to the selection screen.
    await expect(screen).toContainText(language === "ja" ? "タップで開始" : "Tap to start", {
      timeout: 5000,
    });
    await expect(screen).not.toContainText(t.completed);
    await expect(hint(t.g2HintSelection)).toBeVisible();
    await expect(control(t.g2SimulateTap)).toBeEnabled();
    await expect(control(t.g2SimulateScrollDown)).toBeDisabled();

    // The mode buttons switch between active and selection reference views.
    await control(t.g2ModeActive).click();
    await expect(screen).toContainText(routine.steps[0].title);
    await expect(control(t.g2ModeActive)).toHaveAttribute("aria-pressed", "true");
    await control(t.g2ModeSelection).click();
    await expect(screen).toContainText("FLOWSTEP");
    await expect(control(t.g2ModeSelection)).toHaveAttribute("aria-pressed", "true");

    // Live draft edits appear immediately in the preview.
    const updatedName = language === "ja" ? "更新した確認" : "Updated check";
    await page.getByLabel(t.name).fill(updatedName);
    await expect(screen).toContainText(updatedName);
    await control(t.g2ModeActive).click();
    const updatedStep = language === "ja" ? "白湯を飲む" : "Drink warm water";
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill(updatedStep);
    await expect(screen).toContainText(updatedStep);
    await page.getByLabel(t.seconds, { exact: true }).first().fill("7");
    await expect(screen).toContainText(/00:0[67]/);
    await expectNoOverflow();

    // Long names and titles warn that the shared G2 renderer shortens them.
    await page
      .getByLabel(t.name)
      .fill(
        language === "ja"
          ? "とても長いルーティン名なのでG2の実行画面では省略されます"
          : "A very long routine name that will be shortened on G2",
      );
    await expect(preview.getByText(t.g2LongWarning, { exact: true })).toBeVisible();
    await expect(preview.getByText(t.g2LongRoutineName, { exact: true })).toBeVisible();
    const longTitle =
      "今日の優先事項を確認してから、チームの全員に進捗と課題を共有し、明日の予定と必要な準備をすべて洗い出しておく";
    await page.getByLabel(`${t.step} 1`, { exact: true }).fill(longTitle);
    await expect(preview.getByText(t.g2LongStep(1), { exact: true })).toBeVisible();
    await expect(preview.getByText(t.g2LongStep(2), { exact: true })).toHaveCount(0);

    // No preview interaction changed the stored snapshot or the active session.
    expect(await stored()).toBe(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    let discardMessage = "";
    page.once("dialog", (dialog) => {
      discardMessage = dialog.message();
      void dialog.accept();
    });
    await button(t.cancel).click();
    expect(discardMessage).toBe(t.discardConfirm);
    await expect(page.getByRole("button", { name: new RegExp(t.backToSession) })).toBeVisible();
    expect(await stored()).toBe(before);
  });
}
