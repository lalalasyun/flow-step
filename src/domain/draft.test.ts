import { describe, expect, it } from "vite-plus/test";
import { hasUnsavedChanges } from "./draft";
import type { Routine } from "./model";

const routine: Routine = {
  id: "r1",
  name: "Morning",
  group: "Work",
  steps: [
    { id: "s1", title: "Water", seconds: 30 },
    { id: "s2", title: "Stretch", seconds: null },
  ],
};

describe("hasUnsavedChanges", () => {
  it("ignores unchanged content and regenerated step ids", () => {
    expect(hasUnsavedChanges(routine, structuredClone(routine))).toBe(false);
    expect(
      hasUnsavedChanges(routine, {
        ...routine,
        steps: routine.steps.map((step, index) => ({ ...step, id: `paste-${index}` })),
      }),
    ).toBe(false);
  });

  it("treats a missing group and an empty group as unchanged", () => {
    const ungrouped = { ...routine, group: undefined };
    expect(hasUnsavedChanges(ungrouped, { ...routine, group: "" })).toBe(false);
    expect(hasUnsavedChanges(ungrouped, { ...routine, group: " " })).toBe(true);
  });

  it("detects name, group, title and timer changes", () => {
    expect(hasUnsavedChanges(routine, { ...routine, name: "Evening" })).toBe(true);
    expect(hasUnsavedChanges(routine, { ...routine, group: "Home" })).toBe(true);
    expect(hasUnsavedChanges(routine, { ...routine, group: undefined })).toBe(true);
    expect(
      hasUnsavedChanges(routine, {
        ...routine,
        steps: [{ ...routine.steps[0], title: "Drink" }, routine.steps[1]],
      }),
    ).toBe(true);
    expect(
      hasUnsavedChanges(routine, {
        ...routine,
        steps: [routine.steps[0], { ...routine.steps[1], seconds: 60 }],
      }),
    ).toBe(true);
  });

  it("detects added, removed and reordered steps", () => {
    expect(
      hasUnsavedChanges(routine, {
        ...routine,
        steps: [...routine.steps, { id: "s3", title: "", seconds: null }],
      }),
    ).toBe(true);
    expect(hasUnsavedChanges(routine, { ...routine, steps: [routine.steps[1]] })).toBe(true);
    expect(
      hasUnsavedChanges(routine, { ...routine, steps: [routine.steps[1], routine.steps[0]] }),
    ).toBe(true);
  });
});
