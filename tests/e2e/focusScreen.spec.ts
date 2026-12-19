import { expect, test, type Page } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { makeTemplates } from "../../src/domain/templates";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

function routineSnapshot(language: "en" | "ja") {
  return {
    ...emptySnapshot(language),
    routines: [
      {
        id: "alpha",
        name: "Alpha",
        steps: [
          { id: "a1", title: "First step", seconds: null },
          { id: "a2", title: "Second step", seconds: null },
          { id: "a3", title: "Third step", seconds: null },
        ],
      },
      {
        id: "beta",
        name: "Beta",
        steps: [{ id: "b1", title: "Other routine", seconds: null }],
      },
    ],
  };
}

function g2Host(page: Page, snapshot: ReturnType<typeof routineSnapshot>) {
  return page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot));
      const g2 = { text: "", sends: 0 };
      Object.assign(window, { __g2: g2 });
      const callHandler = async (_name: string, payload: string) => {
        const message = JSON.parse(payload);
        const data = message.data;
        switch (message.method) {
          case "getLocalStorage":
            return localStorage.getItem(data.key) ?? "";
          case "setLocalStorage":
            if (data.value === "") localStorage.removeItem(data.key);
            else localStorage.setItem(data.key, data.value);
            return true;
          case "createStartUpPageContainer":
            g2.text = data?.textObject?.[0]?.content ?? "";
            g2.sends += 1;
            return 0;
          case "textContainerUpgrade":
            g2.text = data?.content ?? "";
            g2.sends += 1;
            return true;
          default:
            return true;
        }
      };
      Object.assign(window, { flutter_inappwebview: { callHandler } });
    },
    { key: KEY, snapshot },
  );
}

for (const language of ["en", "ja"] as const) {
  const t = copy[language];

  test(`focus screen hides Home, settings and navigation while a routine runs (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const snapshot = routineSnapshot(language);
    await page.addInitScript(
      ({ key, snapshot }) => localStorage.setItem(key, JSON.stringify(snapshot)),
      { key: KEY, snapshot },
    );
    await page.goto("/?preview=1");
    if (language === "ja") await page.getByLabel("言語").selectOption("ja");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const pinned = page.getByRole("button", { name: new RegExp(t.backToSession) });

    await page
      .getByRole("article")
      .filter({ hasText: "Alpha" })
      .getByRole("button", { name: t.start, exact: true })
      .click();

    // Starting opens a full-screen focus view with only the current step.
    await expect(heading("First step")).toBeVisible();
    await expect(button(t.backToHome)).toBeInViewport({ ratio: 1 });
    await expect(button(t.next)).toBeEnabled();
    await expect(button(t.pause)).toBeVisible();
    await expect(button(t.finish)).toBeVisible();
    await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
    await expect(page.getByText("1/3", { exact: true })).toBeVisible();
    await expect(page.getByText(t.active, { exact: true })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByLabel(t.language)).toHaveCount(0);
    await expect(heading(t.settings)).toHaveCount(0);
    await expect(heading(t.routines)).toHaveCount(0);
    await expect(button(t.add)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );

    // Returning home keeps the session running and available from the pinned bar.
    await button(t.backToHome).click();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(2);
    await expect(pinned).toHaveAccessibleName(
      `${t.active} Alpha 1/3 First step ${t.backToSession}`,
    );
    await expect(button(t.next)).toBeVisible();
    await expect(page.getByRole("button", { name: t.start, exact: true }).first()).toBeDisabled();

    // The pinned session reopens the focus screen at the same step.
    await pinned.click();
    await expect(heading("First step")).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await button(t.next).click();
    await expect(heading("Second step")).toBeVisible();
    await expect(page.getByText("2/3", { exact: true })).toBeVisible();
    await button(t.pause).click();
    await expect(page.getByText(t.paused, { exact: true })).toBeVisible();
    await expect(button(t.next)).toBeDisabled();
    await button(t.backToHome).click();
    await expect(pinned).toHaveAccessibleName(
      `${t.paused} Alpha 2/3 Second step ${t.backToSession}`,
    );
    await pinned.click();
    await expect(button(t.next)).toBeDisabled();
    await button(t.resume).click();
    await expect(button(t.next)).toBeEnabled();
    await button(t.next).click();
    await expect(heading("Third step")).toBeVisible();
    await button(t.next).click();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(heading("Third step")).toHaveCount(0);
    await expect(pinned).toHaveCount(0);
    await expect(page.getByRole("button", { name: t.start, exact: true }).first()).toBeEnabled();

    // Cancelling asks for confirmation, then returns home and records the outcome.
    await page.getByRole("button", { name: t.start, exact: true }).first().click();
    await expect(heading("First step")).toBeVisible();
    page.once("dialog", (dialog) => dialog.dismiss());
    await button(t.finish).click();
    await expect(heading("First step")).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await button(t.finish).click();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(pinned).toHaveCount(0);
    await button(t.historyTab).click();
    await expect(page.getByText(`Alpha · ${t.cancelled}`)).toBeVisible();
    await expect(page.getByText(`Alpha · ${t.completed}`)).toBeVisible();
  });
}

test("timer keeps running across the focus screen and Home, and pauses from either", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const snapshot = {
    ...emptySnapshot("en"),
    routines: [
      {
        id: "timed",
        name: "Timed",
        steps: [
          { id: "t1", title: "Hold on", seconds: 90 },
          { id: "t2", title: "Done", seconds: null },
        ],
      },
    ],
  };
  await page.addInitScript(
    ({ key, snapshot }) => localStorage.setItem(key, JSON.stringify(snapshot)),
    { key: KEY, snapshot },
  );
  await page.clock.install({ time: new Date("2026-12-19T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-19T12:00:00Z"));
  await page.goto("/?preview=1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const timer = page.getByText(/^0[01]:\d\d$/);
  await button("Start").click();
  await expect(page.getByRole("heading", { name: "Hold on", exact: true })).toBeVisible();
  await expect(timer).toHaveText("01:30");
  await page.clock.fastForward(5000);
  await expect(timer).toHaveText("01:25");
  await button("Back to home").click();
  await expect(timer).toHaveText("01:25");
  await page.clock.fastForward(4000);
  await expect(timer).toHaveText("01:21");
  await page.getByRole("button", { name: /Back to session/ }).click();
  await expect(timer).toHaveText("01:21");
  await button("Pause").click();
  await expect(button("Complete step")).toBeDisabled();
  await page.clock.fastForward(10000);
  await expect(timer).toHaveText("01:21");
  await button("Back to home").click();
  await expect(page.getByRole("button", { name: /Back to session/ })).toHaveAccessibleName(
    "Paused Timed 1/2 Hold on Back to session",
  );
  await expect(timer).toHaveText("01:21");
  await button("Resume").click();
  await page.clock.fastForward(1000);
  await expect(timer).toHaveText("01:20");
  await page.getByRole("button", { name: /Back to session/ }).click();
  await expect(timer).toHaveText("01:20");
});

for (const language of ["en", "ja"] as const) {
  const t = copy[language];

  test(`G2 controls update the phone focus screen and Home (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await g2Host(page, routineSnapshot(language));
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const pinned = page.getByRole("button", { name: new RegExp(t.backToSession) });
    const g2 = () =>
      page.evaluate(() => (window as unknown as { __g2: { text: string; sends: number } }).__g2);
    await expect(page.getByText(t.connected)).toBeVisible();
    await expect.poll(async () => (await g2()).sends).toBeGreaterThan(0);

    const emit = async (detail: unknown) => {
      await page.evaluate((detail) => {
        window.dispatchEvent(new CustomEvent("evenHubEvent", { detail }));
      }, detail);
    };
    const tap = async () => {
      await emit({ sysEvent: {} });
      await page.waitForTimeout(550);
    };
    const scrollDown = async () => {
      await emit({ textEvent: { eventType: 2 } });
      await page.waitForTimeout(100);
    };
    const pausedHint = language === "ja" ? "中断中" : "Paused · Tap to resume";
    const resumeHint = language === "ja" ? "タップで完了" : "Tap to complete";
    const pauseHint = language === "ja" ? "下へスクロール：中断" : "Scroll down: pause";
    const scrollResumeHint = language === "ja" ? "下へスクロール：再開" : "Scroll down: resume";

    // G2 tap starts the idle selection and opens the phone focus screen.
    await tap();
    await expect(heading("First step")).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(button(t.backToHome)).toBeVisible();
    await expect.poll(async () => (await g2()).text).toContain("First step");
    await expect.poll(async () => (await g2()).text).toContain(pauseHint);

    // G2 tap completes the current step on the focus screen.
    await tap();
    await expect(heading("Second step")).toBeVisible();
    await expect(page.getByText("2/3", { exact: true })).toBeVisible();
    await expect.poll(async () => (await g2()).text).toContain("Second step");
    await expect.poll(async () => (await g2()).text).toContain("2/3   ·   Alpha");

    // G2 scroll down pauses and disables completion until resumed.
    await scrollDown();
    await expect(page.getByText(t.paused, { exact: true })).toBeVisible();
    await expect(button(t.next)).toBeDisabled();
    await expect(button(t.resume)).toBeVisible();
    await expect.poll(async () => (await g2()).text).toContain(pausedHint);
    await expect.poll(async () => (await g2()).text).toContain(scrollResumeHint);
    await tap();
    await expect(page.getByText(t.active, { exact: true })).toBeVisible();
    await expect(button(t.next)).toBeEnabled();
    await expect.poll(async () => (await g2()).text).toContain(resumeHint);
    await expect.poll(async () => (await g2()).text).toContain(pauseHint);

    // Returning home keeps following G2 pause, resume and step changes.
    await button(t.backToHome).click();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(pinned).toHaveAccessibleName(
      `${t.active} Alpha 2/3 Second step ${t.backToSession}`,
    );
    await scrollDown();
    await expect(pinned).toHaveAccessibleName(
      `${t.paused} Alpha 2/3 Second step ${t.backToSession}`,
    );
    await expect.poll(async () => (await g2()).text).toContain(pausedHint);
    await expect.poll(async () => (await g2()).text).toContain(scrollResumeHint);
    await tap();
    await expect(pinned).toHaveAccessibleName(
      `${t.active} Alpha 2/3 Second step ${t.backToSession}`,
    );
    await expect.poll(async () => (await g2()).text).toContain(resumeHint);
    await expect.poll(async () => (await g2()).text).toContain(pauseHint);
    await tap();
    await expect(pinned).toHaveAccessibleName(
      `${t.active} Alpha 3/3 Third step ${t.backToSession}`,
    );
    await expect.poll(async () => (await g2()).text).toContain("Third step");
    await tap();
    await expect(pinned).toHaveCount(0);
    await expect(page.getByRole("button", { name: t.start, exact: true }).first()).toBeEnabled();
    await expect(page.getByRole("article").filter({ hasText: "Alpha" })).toContainText(
      t.completedToday,
    );
    await expect
      .poll(async () => (await g2()).text)
      .toContain(language === "ja" ? "タップで開始" : "Tap to start");
    await expect
      .poll(async () => (await g2()).text)
      .toContain(language === "ja" ? "スクロールで選択" : "Scroll to select");
  });

  test(`G2 start while a template preview is open shows the focus screen (${language})`, async ({
    page,
  }) => {
    const template = makeTemplates(language)[0];
    await page.setViewportSize({ width: 320, height: 568 });
    await g2Host(page, routineSnapshot(language));
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });
    const g2 = () =>
      page.evaluate(() => (window as unknown as { __g2: { text: string; sends: number } }).__g2);
    await expect(page.getByText(t.connected)).toBeVisible();
    await expect.poll(async () => (await g2()).sends).toBeGreaterThan(0);

    // A template opens its preview (or the editor before previews exist) and
    // leaves Home without starting a session.
    await button(template.name).click();
    await expect(heading(template.name).or(heading(t.add))).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);

    // A G2 tap starts the selected routine and must show the focus screen
    // instead of leaving the template preview on screen.
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent("evenHubEvent", { detail: { sysEvent: {} } }));
    });
    await expect(heading("First step")).toBeVisible();
    await expect(button(t.backToHome)).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(heading(template.name)).toHaveCount(0);
    await expect(heading(t.add)).toHaveCount(0);
    await expect.poll(async () => (await g2()).text).toContain("First step");
  });
}
