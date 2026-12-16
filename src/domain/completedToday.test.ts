import { expect, it } from "vite-plus/test";
import { completedToday } from "./completedToday";
import type { Snapshot } from "./model";

it("matches local finish dates by ID across midnight and beyond the ten displayed runs", () => {
  const midnight = new Date(2026, 0, 1).getTime();
  const entry = {
    id: "run",
    name: "Sample",
    startedAt: midnight - 1000,
    finishedAt: midnight,
    outcome: "completed" as const,
  };
  const history: Snapshot["history"] = [
    ...Array.from({ length: 10 }, (_, i) => ({
      ...entry,
      id: String(i),
      routineId: i ? "a" : "b",
      outcome: "cancelled" as const,
    })),
    { ...entry, routineId: "a" },
    { ...entry, id: "legacy" },
    { ...entry, id: "earlier", routineId: "c", finishedAt: midnight - 1 },
  ];
  expect(completedToday(history, midnight)).toEqual(new Set(["a"]));
  expect(completedToday(history, midnight - 1)).toEqual(new Set(["c"]));
  expect(completedToday(history, new Date(2026, 0, 2).getTime())).toEqual(new Set());
});
