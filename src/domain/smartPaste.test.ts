import { describe, expect, it } from "vite-plus/test";
import { parseSmartPaste, SMART_PASTE_MAX_STEPS } from "./smartPaste";

describe("parseSmartPaste", () => {
  it("parses headings, blank lines, bullets and every supported timer notation", () => {
    const result = parseSmartPaste(`# Morning routine

- Drink water 30s
- Stretch 3m

1. Meditate 3分
2. Breathe 30秒
3. Tidy up 02:30
4. Plan 1分30秒
`);

    expect(result.name).toBe("Morning routine");
    expect(result.issues).toEqual([]);
    expect(result.steps).toEqual([
      { line: 3, title: "Drink water", seconds: 30 },
      { line: 4, title: "Stretch", seconds: 180 },
      { line: 6, title: "Meditate", seconds: 180 },
      { line: 7, title: "Breathe", seconds: 30 },
      { line: 8, title: "Tidy up", seconds: 150 },
      { line: 9, title: "Plan", seconds: 90 },
    ]);
  });

  it("handles untimed steps, leading timers, brackets and adjacent Japanese text", () => {
    const result = parseSmartPaste(
      [
        "水を飲む30秒",
        "30s 深呼吸",
        "ストレッチ（3分）",
        "  Clear desk  ",
        "1m 30s 準備",
        "1m30s 片付け",
        "夕方の散歩",
      ].join("\n"),
    );

    expect(result.issues).toEqual([]);
    expect(result.steps).toEqual([
      { line: 1, title: "水を飲む", seconds: 30 },
      { line: 2, title: "深呼吸", seconds: 30 },
      { line: 3, title: "ストレッチ", seconds: 180 },
      { line: 4, title: "Clear desk", seconds: null },
      { line: 5, title: "準備", seconds: 90 },
      { line: 6, title: "片付け", seconds: 90 },
      { line: 7, title: "夕方の散歩", seconds: null },
    ]);
  });

  it("attaches a timer-only line to the preceding step but not across a blank line", () => {
    const result = parseSmartPaste([" Drink water", "30s", "", "Stretch", "", "3m"].join("\n"));

    expect(result.steps).toEqual([
      { line: 1, title: "Drink water", seconds: 30 },
      { line: 4, title: "Stretch", seconds: null },
    ]);
    expect(result.issues).toEqual([{ kind: "timerWithoutTitle", line: 6, value: "3m" }]);
  });

  it("keeps subsequent headings out of the steps and uses only a leading heading as the name", () => {
    const result = parseSmartPaste(
      ["", "## First title", "## Later section", "Drink water 30s", "### Timer heading 3m"].join(
        "\n",
      ),
    );

    expect(result.name).toBe("First title");
    expect(result.steps).toEqual([
      { line: 4, title: "Drink water", seconds: 30 },
      { line: 5, title: "Timer heading", seconds: 180 },
    ]);
    expect(result.issues).toEqual([]);
  });

  it("reports multiple timers on a line as ambiguous", () => {
    const result = parseSmartPaste("Run 3m then rest 30s\nStretch 3m 30m");

    expect(result.steps).toEqual([]);
    expect(result.issues).toEqual([
      { kind: "multipleTimers", line: 1, values: ["3m", "30s"] },
      { kind: "multipleTimers", line: 2, values: ["3m", "30m"] },
    ]);
  });

  it("reports malformed, out-of-range and approximate timer values", () => {
    const result = parseSmartPaste(
      [
        "Bad colon 1:2",
        "Bad seconds 1:75",
        "Bad hours 01:30:00",
        "Zero 0s",
        "Too long 25h",
        "Decimal 1.5m",
        "Missing unit 3m30",
        "Bad composite seconds 1分90秒",
        "Bad composite minutes 1h90m",
        "Bad decimal suffix 3m.5",
        "Approximate 約3分",
        "About about 3m",
        "Range 2-3m",
        "Japanese range 2〜3分",
        "Trailing 3分くらい",
      ].join("\n"),
    );

    expect(result.steps).toEqual([]);
    expect(result.issues.map((issue) => issue.kind)).toEqual([
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "invalidTimer",
      "approximateTimer",
      "approximateTimer",
      "approximateTimer",
      "approximateTimer",
      "approximateTimer",
    ]);
    expect(result.issues.map((issue) => ("value" in issue ? issue.value : ""))).toEqual([
      "1:2",
      "1:75",
      "01:30:00",
      "0s",
      "25h",
      "1.5m",
      "3m30",
      "1分90秒",
      "1h90m",
      "3m.5",
      "3分",
      "3m",
      "3m",
      "3分",
      "3分",
    ]);
  });

  it("reports titles that exceed the 60-character limit", () => {
    const result = parseSmartPaste(`# ${"a".repeat(61)}\n${"b".repeat(61)} 30s`);

    expect(result.name).toBeUndefined();
    expect(result.steps).toEqual([]);
    expect(result.issues).toEqual([
      { kind: "titleTooLong", line: 1 },
      { kind: "titleTooLong", line: 2 },
    ]);
  });

  it("returns all steps without truncating so the editor can surface the 20-step limit", () => {
    const lines = Array.from({ length: SMART_PASTE_MAX_STEPS + 3 }, (_, i) => `Step ${i + 1} 30s`);
    const result = parseSmartPaste(lines.join("\n"));

    expect(result.issues).toEqual([]);
    expect(result.steps).toHaveLength(23);
    expect(result.steps[22]).toEqual({ line: 23, title: "Step 23", seconds: 30 });
  });

  it("does not treat distances or plain numbers as timers", () => {
    const result = parseSmartPaste("Run 3 miles\nStep 30\nTake a short break");

    expect(result.issues).toEqual([]);
    expect(result.steps).toEqual([
      { line: 1, title: "Run 3 miles", seconds: null },
      { line: 2, title: "Step 30", seconds: null },
      { line: 3, title: "Take a short break", seconds: null },
    ]);
  });

  it("accepts full-width digits and punctuation around timers", () => {
    const result = parseSmartPaste("水を飲む ３０秒。\nTidy ０２：３０,\nStretch 3分。");

    expect(result.issues).toEqual([]);
    expect(result.steps).toEqual([
      { line: 1, title: "水を飲む", seconds: 30 },
      { line: 2, title: "Tidy", seconds: 150 },
      { line: 3, title: "Stretch", seconds: 180 },
    ]);
  });

  it("keeps a trailing hash that is part of a heading", () => {
    const result = parseSmartPaste("# C# basics\nDrink water 30s");

    expect(result.name).toBe("C# basics");
    expect(result.steps).toEqual([{ line: 2, title: "Drink water", seconds: 30 }]);
  });
});
