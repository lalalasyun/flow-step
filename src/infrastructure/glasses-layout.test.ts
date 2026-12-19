import { describe, expect, it } from "vite-plus/test";
import { emptySnapshot, type Routine, type Snapshot } from "../domain/model";
import { transition } from "../domain/transition";
import { G2_LINE_UNITS, g2TextUnits, glassesText } from "./glasses";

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

  it.each(cases)("keeps auxiliary lines at fixed positions (%s)", (_, snapshot) => {
    const text = lines(snapshot);
    expect(text[2]).toBe("");
    expect(text[3].startsWith("1/2")).toBe(true);
    expect(text[4]).toBe(snapshot.active?.routine.name);
    expect(text[5]).toBe("");
    expect(text[6]).toMatch(/Tap to complete|タップで完了/);
    expect(text[7]).toMatch(/Scroll down|下へスクロール/);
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

  it("keeps the timer and the time-up message on the auxiliary line", () => {
    const snapshot = active(make("Morning", "Drink water", 60), "en");
    expect(lines(snapshot, 0)[3]).toBe("1/2   ·   01:00");
    const expired = lines(snapshot, 60000);
    expect(expired[3]).toBe("1/2   ·   00:00   ·   Time is up");
    expect(expired.slice(0, 2)).toEqual(lines(snapshot, 0).slice(0, 2));
    const paused = lines(
      transition(snapshot, { type: "togglePause", expected: { id: "a1", revision: 0 } }, 5000),
    );
    expect(paused[3]).toBe("1/2   ·   00:55");
    expect(paused[6]).toBe("Paused · Tap to resume");
    expect(paused.slice(0, 2)).toEqual(lines(snapshot, 0).slice(0, 2));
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
