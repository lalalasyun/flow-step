import { describe, expect, it } from "vite-plus/test";
import type { Routine } from "../domain/model";
import {
  isPreviewCompleted,
  makePreviewSnapshot,
  previewGesture,
  previewText,
  previewWarnings,
  startPreview,
  syncPreviewSnapshot,
  toPreviewRoutine,
} from "./livePreview";

const draft: Routine = {
  id: "routine-1",
  name: "Morning",
  steps: [
    { id: "step-1", title: "Drink water", seconds: 60 },
    { id: "step-2", title: "Stretch", seconds: null },
  ],
};

const untouched = (routine: Routine) => makePreviewSnapshot("en", routine);

describe("G2 live preview", () => {
  it("fills preview-only placeholders for an empty draft without changing the draft", () => {
    const empty: Routine = {
      id: "new-routine",
      name: "  ",
      steps: [{ id: "new-step", title: "", seconds: Number.NaN }],
    };
    const preview = toPreviewRoutine(empty, "Untitled routine", "Untitled step");
    expect(preview.name).toBe("Untitled routine");
    expect(preview.steps[0]).toMatchObject({ title: "Untitled step", seconds: null });
    expect(empty.name).toBe("  ");
    expect(empty.steps[0].title).toBe("");
  });

  it("uses the shared display and transition logic for tap, pause, resume and completion", () => {
    let preview = untouched(draft);
    expect(previewText(preview, 0)).toContain("FLOWSTEP");
    expect(previewText(preview, 0)).toContain("Tap to start");

    preview = previewGesture(preview, "tap", 0, "preview-session");
    expect(preview.active).toMatchObject({ index: 0, status: "running", deadline: 60000 });
    expect(previewText(preview, 0)).toContain("Drink water");
    expect(previewText(preview, 0)).toContain("1/2");

    preview = previewGesture(preview, "scrollDown", 15000, "preview-session");
    expect(preview.active).toMatchObject({ status: "paused", remainingMs: 45000, deadline: null });
    expect(previewText(preview, 15000)).toContain("Paused");
    expect(previewText(preview, 15000)).toContain("00:45");

    preview = previewGesture(preview, "tap", 20000, "preview-session");
    expect(preview.active).toMatchObject({ status: "running", deadline: 65000 });
    expect(preview.active?.index).toBe(0);

    preview = previewGesture(preview, "tap", 25000, "preview-session");
    expect(preview.active?.index).toBe(1);
    expect(previewText(preview, 25000)).toContain("Stretch");
    expect(previewText(preview, 25000)).toContain("2/2");

    preview = previewGesture(preview, "tap", 30000, "preview-session");
    expect(preview.active).toBeNull();
    expect(isPreviewCompleted(preview)).toBe(true);
    expect(previewText(preview, 30000)).toContain("FLOWSTEP");
  });

  it("keeps the timer when only titles change and resets it when the timer changes", () => {
    let preview = previewGesture(untouched(draft), "tap", 1000, "preview-session");
    const titleOnly = {
      ...draft,
      name: "Renamed",
      steps: draft.steps.map((step, index) =>
        index === 0 ? { ...step, title: "Updated title" } : step,
      ),
    };
    preview = syncPreviewSnapshot(preview, titleOnly, "en", 10000);
    expect(preview.active?.deadline).toBe(61000);
    expect(previewText(preview, 10000)).toContain("Updated title");

    const newTimer = {
      ...titleOnly,
      steps: titleOnly.steps.map((step, index) => (index === 0 ? { ...step, seconds: 15 } : step)),
    };
    preview = syncPreviewSnapshot(preview, newTimer, "en", 10000);
    expect(preview.active?.deadline).toBe(25000);
    expect(previewText(preview, 10000)).toContain("00:15");

    preview = previewGesture(preview, "scrollDown", 12000, "preview-session");
    preview = syncPreviewSnapshot(preview, newTimer, "en", 12000);
    expect(preview.active?.remainingMs).toBe(13000);
  });

  it("starts a fresh preview from the active mode and ignores repeat starts", () => {
    let preview = previewGesture(untouched(draft), "tap", 0, "one");
    preview = previewGesture(preview, "tap", 0, "one");
    preview = previewGesture(preview, "tap", 0, "one");
    expect(isPreviewCompleted(preview)).toBe(true);

    preview = startPreview(preview, 5000, "two");
    expect(preview.history).toHaveLength(0);
    expect(preview.active).toMatchObject({ id: "two", index: 0, status: "running" });
    const again = startPreview(preview, 9000, "three");
    expect(again).toBe(preview);
  });

  it("warns about routine names and step titles shortened by the shared renderer", () => {
    const short = toPreviewRoutine(draft, "Untitled", "Untitled step");
    expect(previewWarnings(short, "en")).toEqual([]);
    expect(previewWarnings(short, "ja")).toEqual([]);

    const longName = toPreviewRoutine(
      { ...draft, name: "A very long routine name that will not fit" },
      "Untitled",
      "Untitled step",
    );
    expect(previewWarnings(longName, "en")).toContainEqual({ kind: "routineName" });

    const jaLong =
      "今日の優先事項を確認してから、チームの全員に進捗と課題を共有し、明日の予定と必要な準備をすべて洗い出しておく";
    const longTitle = toPreviewRoutine(
      { ...draft, steps: [{ id: "step-1", title: jaLong, seconds: null }] },
      "Untitled",
      "Untitled step",
    );
    expect(previewWarnings(longTitle, "ja")).toEqual([{ kind: "stepTitle", step: 1 }]);
    expect(previewWarnings(longTitle, "en")).toEqual([{ kind: "stepTitle", step: 1 }]);
  });
});
