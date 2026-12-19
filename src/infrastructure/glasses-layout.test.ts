import { describe, expect, it } from "vite-plus/test";
import { emptySnapshot, type Routine, type Snapshot } from "../domain/model";
import { token, transition } from "../domain/transition";
import { G2_LINE_UNITS, g2TextUnits, glassesCompletionText, glassesText } from "./glasses";

const make = (name: string, title: string, seconds: number | null = null): Routine => ({
  id: "r1",
  name,
  steps: [
    { id: "s1", title, seconds },
    { id: "s2", title: "Second step", seconds: null },
  ],
});

function active(routine: Routine, language: "en" | "ja", now = 0): Snapshot {
  const saved = transition(emptySnapshot(language), { type: "save", routine }, now);
  return transition(saved, { type: "start", routineId: routine.id, sessionId: "a1" }, now);
}

const enLong = "Review today's priorities and reply to each waiting customer";
const jaLong =
  "今日の優先事項を確認してから、チームの全員に進捗と課題を共有し、明日の予定と必要な準備をすべて洗い出しておく";

const cases: Array<[string, Snapshot]> = [
  ["en short", active(make("Morning", "Drink water", 60), "en")],
  ["en long", active(make("Morning", enLong, null), "en")],
  ["ja short", active(make("朝の準備", "水を飲む", 60), "ja")],
  ["ja long", active(make("朝の準備", jaLong, null), "ja")],
];

const lines = (snapshot: Snapshot, now = 0) => glassesText(snapshot, 0, now).split("\n");

describe("G2 active layout", () => {
  it.each(cases)("puts the current step title on the first lines (%s)", (_, snapshot) => {
    const text = lines(snapshot);
    expect(text[0].length).toBeGreaterThan(0);
    expect(text[0]).not.toContain("1/2");
    expect(text[0]).not.toContain(snapshot.active?.routine.name);
    const title = snapshot.active?.routine.steps[0].title ?? "";
    expect(title.startsWith(text[0])).toBe(true);
  });

  it.each(cases)("shows routine name and progress on the same line (%s)", (_, snapshot) => {
    const text = lines(snapshot);
    const routine = snapshot.active?.routine;
    const nameLines = text.filter((line) => line.includes(routine?.name ?? ""));
    expect(nameLines).toHaveLength(1);
    expect(nameLines[0]).toContain("1/2");
    expect(nameLines[0]).toBe(text[3]);
  });

  it.each(cases)("keeps auxiliary lines at fixed positions (%s)", (_, snapshot) => {
    const text = lines(snapshot);
    expect(text).toHaveLength(8);
    expect(text[2]).toBe("");
    expect(text[3].startsWith("1/2   ·   ")).toBe(true);
    expect(text[3]).toContain(snapshot.active?.routine.name);
    expect(text[3]).not.toMatch(/\d{2}:\d{2}/);
    expect(text[4]).toBe(snapshot.active?.routine.steps[0].seconds === null ? "" : "01:00");
    expect(text[5]).toBe("");
    expect(text[6]).toMatch(/Tap to complete|タップで完了/);
    expect(text[7]).toMatch(/Scroll down: pause|下へスクロール：中断/);
  });

  it.each(cases)("fits every line inside the container (%s)", (_, snapshot) => {
    const text = lines(snapshot);
    for (const line of text) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
    expect(text).toHaveLength(8);
  });

  it("wraps a long English title on a space without splitting a word", () => {
    const text = lines(active(make("Morning", enLong, null), "en"));
    expect(text[1].length).toBeGreaterThan(0);
    expect((text[0] + " " + text[1]).trim().startsWith(enLong.slice(0, text[0].length + 1))).toBe(
      true,
    );
    expect(text[0]).not.toMatch(/^\s|\s$/);
    expect(text[1]).not.toMatch(/^\s/);
  });

  it("ends an overflowing Japanese title with an ellipsis instead of clipping", () => {
    const text = lines(active(make("朝の準備", jaLong, null), "ja"));
    expect(text[1].endsWith("…")).toBe(true);
    expect(g2TextUnits(text[1])).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it("wraps a mixed ASCII and Japanese title without starving the second line", () => {
    const title = "G2 右側のタッチパッドを指で軽く押してから次の手順を確認する";
    const text = lines(active(make("朝の準備", title, null), "ja"));
    expect(text[0].startsWith("G2 ")).toBe(true);
    expect(text[1].endsWith("確認する")).toBe(true);
    expect(text[1]).not.toContain("…");
    expect(text[0] + text[1]).toBe(title);
    for (const line of text) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it("keeps punctuation and ASCII mixed into Japanese titles inside the container", () => {
    const title = "G2 朝の準備、メール確認、予定をチェックしてから出発する。忘れ物がないか確認する";
    const text = lines(active(make("朝の準備", title, null), "ja"));
    expect(text[0] + text[1]).toBe(title);
    expect(text[1]).not.toContain("…");
    for (const line of text) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it("keeps combining marks attached to their base character", () => {
    const title = "あ".repeat(23) + "か\u3099" + "き".repeat(5);
    const text = lines(active(make("朝の準備", title, null), "ja"));
    expect(text[0].endsWith("か\u3099")).toBe(true);
    expect(text[1]).toBe("き".repeat(5));
    expect(text.some((line) => line.startsWith("\u3099"))).toBe(false);
    expect(g2TextUnits("か\u3099")).toBe(g2TextUnits("か"));
    for (const line of text) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it.each([
    [
      "en",
      "Morning",
      "Drink water",
      "Time is up",
      "Tap to complete",
      "Scroll down: pause",
      "Paused · Tap to resume",
      "Scroll down: resume",
    ],
    [
      "ja",
      "朝の準備",
      "水を飲む",
      "時間です",
      "タップで完了",
      "下へスクロール：中断",
      "中断中 · タップで再開",
      "下へスクロール：再開",
    ],
  ] as const)(
    "shows the remaining time on its own line and waits for a tap at 00:00 (%s)",
    (language, name, step, timeUp, tapHint, pauseHint, pausedHint, resumeHint) => {
      const snapshot = active(make(name, step, 60), language);
      const initial = lines(snapshot, 0);
      expect(initial).toHaveLength(8);
      expect(initial[3]).toBe(`1/2   ·   ${name}`);
      expect(initial[4]).toBe("01:00");
      expect(initial[6]).toBe(tapHint);
      expect(initial[7]).toBe(pauseHint);

      const ticked = lines(snapshot, 1000);
      expect(ticked[4]).toBe("00:59");
      expect(ticked.filter((_, index) => index !== 4)).toEqual(
        initial.filter((_, index) => index !== 4),
      );

      const expired = lines(snapshot, 60000);
      expect(expired[4]).toBe(`00:00   ·   ${timeUp}`);
      expect(expired[6]).toBe(tapHint);
      expect(expired[7]).toBe(pauseHint);
      expect(expired.filter((_, index) => index !== 4)).toEqual(
        initial.filter((_, index) => index !== 4),
      );
      expect(g2TextUnits(expired[4])).toBeLessThanOrEqual(G2_LINE_UNITS);
      // Reaching 00:00 does not advance the session; the tap is still required.
      expect(snapshot.active?.index).toBe(0);
      expect(snapshot.history).toHaveLength(0);

      const paused = lines(
        transition(snapshot, { type: "togglePause", expected: { id: "a1", revision: 0 } }, 5000),
      );
      expect(paused).toHaveLength(8);
      expect(paused[4]).toBe("00:55");
      expect(paused[6]).toBe(pausedHint);
      expect(paused[7]).toBe(resumeHint);
      expect(paused.filter((_, index) => index !== 4 && index !== 6 && index !== 7)).toEqual(
        initial.filter((_, index) => index !== 4 && index !== 6 && index !== 7),
      );
    },
  );

  it("never mixes the timer into the title, progress, routine or hint lines", () => {
    for (const language of ["en", "ja"] as const) {
      const snapshot = active(make("Morning", "Drink water", 60), language);
      const text = lines(snapshot, 0);
      expect(text[3]).toBe("1/2   ·   Morning");
      expect(text[4]).toBe("01:00");
      expect(text.some((line, index) => index !== 4 && /\d{2}:\d{2}/.test(line))).toBe(false);
    }
  });

  it("keeps the timer slot blank without shifting lines for an untimed step", () => {
    const snapshot = active(make("Morning", "Drink water", null), "en");
    const initial = lines(snapshot, 0);
    expect(initial).toHaveLength(8);
    expect(initial[3]).toBe("1/2   ·   Morning");
    expect(initial[4]).toBe("");
    expect(initial[5]).toBe("");
    expect(initial[6]).toBe("Tap to complete");
    expect(initial[7]).toBe("Scroll down: pause");
  });

  it("does not add a trailing separator when the step has no timer", () => {
    const snapshot = active(make("Morning", enLong, null), "en");
    expect(lines(snapshot)[3]).toBe("1/2   ·   Morning");
  });

  const jaName =
    "朝の準備と持ち物確認をしてから、チームの全員に進捗と課題を共有し、明日の予定と必要な準備を洗い出す";
  const longRoutine = (name: string): Routine => ({
    id: "r1",
    name,
    steps: Array.from({ length: 20 }, (_, index) => ({
      id: `s${index + 1}`,
      title: `Step ${index + 1}`,
      seconds: index === 19 ? 60 : null,
    })),
  });

  function atLastStep(routine: Routine, language: "en" | "ja"): Snapshot {
    let snapshot = transition(emptySnapshot(language), { type: "save", routine }, 0);
    snapshot = transition(snapshot, { type: "start", routineId: routine.id, sessionId: "a1" }, 0);
    while (snapshot.active && snapshot.active.index < routine.steps.length - 1) {
      snapshot = transition(snapshot, { type: "next", expected: token(snapshot.active) }, 0);
    }
    return snapshot;
  }

  it.each([
    ["en", enLong],
    ["ja", jaName],
  ] as const)("keeps 20/20 visible when a long routine name is elided (%s)", (language, name) => {
    const routine = longRoutine(name);
    const snapshot = atLastStep(routine, language);
    const text = lines(snapshot);
    const line = text[3];
    expect(line.startsWith("20/20   ·   ")).toBe(true);
    expect(line).toContain("…");
    expect(line).not.toMatch(/\d{2}:\d{2}/);
    expect(line).not.toContain(routine.name);
    expect(text[4]).toBe("01:00");
    expect(text.filter((row) => row.includes(routine.name))).toHaveLength(0);
    for (const row of text) expect(g2TextUnits(row)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it.each([
    ["en", enLong, "Time is up"],
    ["ja", jaName, "時間です"],
  ] as const)(
    "keeps 20/20 visible when the timer expires with a long routine name (%s)",
    (language, name, timeUp) => {
      const routine = longRoutine(name);
      const snapshot = atLastStep(routine, language);
      const text = lines(snapshot, 60000);
      const line = text[3];
      expect(line.startsWith("20/20   ·   ")).toBe(true);
      expect(line).toContain("…");
      expect(line).not.toMatch(/\d{2}:\d{2}/);
      expect(text[4]).toBe("00:00   ·   " + timeUp);
      expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
    },
  );

  it.each([
    ["en", "Morning"],
    ["ja", "朝の準備"],
  ] as const)("keeps a short routine name intact next to progress (%s)", (language, name) => {
    const snapshot = active(
      make(name, language === "ja" ? "水を飲む" : "Drink water", 60),
      language,
    );
    const text = lines(snapshot);
    expect(text[3]).toBe(`1/2   ·   ${name}`);
    expect(text[4]).toBe("01:00");
  });

  it("elides a long routine name without splitting a combining mark", () => {
    const name = "あ".repeat(14) + "か\u3099" + "き".repeat(20);
    const snapshot = active(make(name, "Drink water", 60), "ja");
    const meta = lines(snapshot)[3];
    const [, namePart] = meta.split("   ·   ");
    expect(namePart).toContain("か\u3099");
    expect(namePart.endsWith("…")).toBe(true);
    expect(g2TextUnits(meta)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });

  it("leaves the idle selection screen unchanged", () => {
    const idle = transition(
      emptySnapshot("en"),
      {
        type: "save",
        routine: {
          id: "r1",
          name: "Morning",
          steps: [
            { id: "s1", title: "Drink water", seconds: null },
            { id: "s2", title: "Get dressed", seconds: null },
            { id: "s3", title: "Check bag and keys", seconds: null },
          ],
        },
      },
      0,
    );
    expect(glassesText(idle, 0, 0)).toBe(
      "FLOWSTEP\n\nMorning\n1/1   ·   3 steps\n\nTap to start\nScroll to select",
    );
  });
});

describe("G2 input hints", () => {
  const hints = {
    en: {
      idle: ["Tap to start", "Scroll to select"],
      running: ["Tap to complete", "Scroll down: pause"],
      paused: ["Paused · Tap to resume", "Scroll down: resume"],
    },
    ja: {
      idle: ["タップで開始", "スクロールで選択"],
      running: ["タップで完了", "下へスクロール：中断"],
      paused: ["中断中 · タップで再開", "下へスクロール：再開"],
    },
  } as const;

  it.each(["en", "ja"] as const)(
    "shows only the action available in each state (%s)",
    (language) => {
      const routine = make("Morning", "Drink water", 60);
      const idle = transition(emptySnapshot(language), { type: "save", routine }, 0);
      expect(glassesText(idle, 0, 0).split("\n").slice(5, 7)).toEqual(hints[language].idle);

      const running = active(routine, language);
      expect(lines(running).slice(6)).toEqual(hints[language].running);
      expect(lines(running).join("\n")).not.toMatch(/resume|再開/);

      const paused = transition(
        running,
        { type: "togglePause", expected: { id: "a1", revision: 0 } },
        0,
      );
      expect(lines(paused).slice(6)).toEqual(hints[language].paused);
      expect(paused.active?.status).toBe("paused");
    },
  );

  it("keeps every input hint inside the container width in both languages", () => {
    for (const language of ["en", "ja"] as const) {
      const all = [...hints[language].idle, ...hints[language].running, ...hints[language].paused];
      for (const hint of all) expect(g2TextUnits(hint)).toBeLessThanOrEqual(G2_LINE_UNITS);
    }
  });
});

describe("G2 completion layout", () => {
  it.each([
    ["en", "Morning", "Completed"],
    ["ja", "朝の準備", "完了"],
  ] as const)(
    "shows the routine name and completion without action hints (%s)",
    (language, name, label) => {
      const text = glassesCompletionText(language, name).split("\n");
      expect(text[0]).toBe("FLOWSTEP");
      expect(text[2]).toBe(name);
      expect(text[4]).toBe(label);
      expect(text).toHaveLength(5);
      expect(text.join("\n")).not.toMatch(
        /Tap to start|Scroll to select|タップで開始|スクロールで選択/,
      );
      for (const line of text) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
    },
  );

  it("elides a long routine name so every line stays inside the container", () => {
    const ja = glassesCompletionText("ja", jaLong).split("\n");
    expect(ja[2].endsWith("…")).toBe(true);
    for (const line of ja) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
    const en = glassesCompletionText("en", enLong).split("\n");
    expect(en[2].length).toBeGreaterThan(0);
    for (const line of en) expect(g2TextUnits(line)).toBeLessThanOrEqual(G2_LINE_UNITS);
  });
});
