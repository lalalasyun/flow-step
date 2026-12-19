import { expect, test, type Page } from "@playwright/test";
import { emptySnapshot } from "../../src/domain/model";
import { copy } from "../../src/i18n";

const KEY = "flowstep.snapshot.v1";

type G2State = { text: string; sends: number; history: string[]; failWrites: boolean };

function oneStepSnapshot(language: "en" | "ja") {
  return {
    ...emptySnapshot(language),
    routines: [
      {
        id: "routine",
        name: language === "ja" ? "朝の準備" : "Morning",
        steps: [
          {
            id: "step",
            title: language === "ja" ? "水を飲む" : "Drink water",
            seconds: null,
          },
        ],
      },
    ],
  };
}

async function g2Host(page: Page, snapshot: ReturnType<typeof oneStepSnapshot>) {
  await page.addInitScript(
    ({ key, snapshot }) => {
      localStorage.setItem(key, JSON.stringify(snapshot));
      const g2: G2State = { text: "", sends: 0, history: [], failWrites: false };
      Object.assign(window, { __g2: g2 });
      const callHandler = async (_name: string, payload: string) => {
        const message = JSON.parse(payload);
        const data = message.data;
        switch (message.method) {
          case "getLocalStorage":
            return localStorage.getItem(data.key) ?? "";
          case "setLocalStorage":
            if (g2.failWrites) return false;
            if (data.value === "") localStorage.removeItem(data.key);
            else localStorage.setItem(data.key, data.value);
            return true;
          case "createStartUpPageContainer":
            g2.text = data?.textObject?.[0]?.content ?? "";
            g2.sends += 1;
            g2.history.push(g2.text);
            return 0;
          case "textContainerUpgrade":
            g2.text = data?.content ?? "";
            g2.sends += 1;
            g2.history.push(g2.text);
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

const g2 = (page: Page) => page.evaluate(() => (window as unknown as { __g2: G2State }).__g2);

const hasCompletion = (text: string, label: string) => text.split("\n").includes(label);

const emit = async (page: Page, detail: unknown) => {
  await page.evaluate((detail) => {
    window.dispatchEvent(new CustomEvent("evenHubEvent", { detail }));
  }, detail);
};

const tap = async (page: Page) => {
  await emit(page, { sysEvent: {} });
  await page.waitForTimeout(550);
};

for (const language of ["en", "ja"] as const) {
  const t = copy[language];
  const snapshot = oneStepSnapshot(language);
  const routine = snapshot.routines[0];
  const idleHint = language === "ja" ? "タップで開始" : "Tap to start";

  test(`G2 shows the routine name and completion before returning to selection (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await g2Host(page, snapshot);
    await page.goto("/");
    await expect(page.getByText(t.connected)).toBeVisible();
    await expect.poll(async () => (await g2(page)).sends).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: t.start, exact: true })).toBeEnabled();

    // Start from G2, then complete the only step from G2.
    await tap(page);
    await expect(page.getByRole("heading", { name: routine.steps[0].title })).toBeVisible();
    await expect.poll(async () => (await g2(page)).text).toContain(routine.steps[0].title);
    await emit(page, { sysEvent: {} });

    await expect.poll(async () => hasCompletion((await g2(page)).text, t.completed)).toBe(true);
    const screen = (await g2(page)).text;
    expect(screen).toContain(routine.name);
    expect(screen.split("\n")).toContain(t.completed);
    expect(screen).not.toContain(idleHint);

    // Repeated taps during the confirmation cannot start another routine.
    for (let i = 0; i < 3; i++) await emit(page, { sysEvent: {} });
    await page.waitForTimeout(100);
    expect(hasCompletion((await g2(page)).text, t.completed)).toBe(true);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), KEY);
    expect(stored.active).toBeNull();
    expect(stored.history).toHaveLength(1);
    expect(stored.history[0].outcome).toBe("completed");

    // The confirmation expires back to the idle selection screen.
    await expect.poll(async () => (await g2(page)).text, { timeout: 5000 }).toContain(idleHint);
    const returned = (await g2(page)).text;
    expect(returned).toContain(routine.name);
    expect(returned.split("\n")).not.toContain(t.completed);
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page.getByRole("heading", { name: routine.steps[0].title })).toHaveCount(0);
  });

  test(`G2 does not show completion when a session is cancelled (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await g2Host(page, snapshot);
    await page.goto("/");
    await expect(page.getByText(t.connected)).toBeVisible();
    await expect.poll(async () => (await g2(page)).sends).toBeGreaterThan(0);

    await page.getByRole("button", { name: t.start, exact: true }).click();
    await expect(page.getByRole("heading", { name: routine.steps[0].title })).toBeVisible();
    await expect.poll(async () => (await g2(page)).text).toContain(routine.steps[0].title);

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: t.finish, exact: true }).click();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect.poll(async () => (await g2(page)).text).toContain(idleHint);
    await page.waitForTimeout(100);

    const history = (await g2(page)).history;
    expect(history.some((text) => hasCompletion(text, t.completed))).toBe(false);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), KEY);
    expect(stored.active).toBeNull();
    expect(stored.history[0].outcome).toBe("cancelled");
  });

  test(`G2 keeps the final step and shows no success when its save fails (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await g2Host(page, snapshot);
    await page.goto("/");
    await expect(page.getByText(t.connected)).toBeVisible();
    await expect.poll(async () => (await g2(page)).sends).toBeGreaterThan(0);

    await tap(page);
    await expect(page.getByRole("heading", { name: routine.steps[0].title })).toBeVisible();
    await expect.poll(async () => (await g2(page)).text).toContain(routine.steps[0].title);
    await page.evaluate(() => {
      (window as unknown as { __g2: G2State }).__g2.failWrites = true;
    });

    await emit(page, { sysEvent: {} });
    await page.waitForTimeout(150);
    expect((await g2(page)).text).toContain(routine.steps[0].title);
    expect(hasCompletion((await g2(page)).text, t.completed)).toBe(false);
    expect((await g2(page)).history.some((text) => hasCompletion(text, t.completed))).toBe(false);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), KEY);
    expect(stored.active?.routine.id).toBe(routine.id);
    expect(stored.history).toHaveLength(0);

    // After the write failure, a later tap saves and shows the confirmation.
    await page.evaluate(() => {
      (window as unknown as { __g2: G2State }).__g2.failWrites = false;
    });
    await page.waitForTimeout(450);
    await emit(page, { sysEvent: {} });
    await expect.poll(async () => hasCompletion((await g2(page)).text, t.completed)).toBe(true);
    await expect.poll(async () => (await g2(page)).text, { timeout: 5000 }).toContain(idleHint);
  });
}
