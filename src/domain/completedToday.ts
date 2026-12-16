import type { Snapshot } from "./model";

export function completedToday(history: Snapshot["history"], now: number): Set<string> {
  const today = new Date(now).toDateString();
  const ids = new Set<string>();
  for (const entry of history) {
    // Older entries have no routine ID, and routine names need not be unique.
    if (entry.outcome !== "completed" || !entry.routineId) continue;
    if (new Date(entry.finishedAt).toDateString() === today) ids.add(entry.routineId);
  }
  return ids;
}
