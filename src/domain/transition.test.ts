import { describe, expect, it } from "vite-plus/test";
import * as v from "valibot";
import { emptySnapshot, SnapshotSchema, type Routine } from "./model";
import { remaining, token, transition } from "./transition";

const routine: Routine = {
  id: "r1",
  name: "Work",
  steps: [
    { id: "s1", title: "Focus", seconds: 10 },
    { id: "s2", title: "Finish", seconds: null },
  ],
};
const base = () => transition(emptySnapshot("en"), { type: "save", routine }, 1000);
const start = () => transition(base(), { type: "start", routineId: "r1", sessionId: "a1" }, 1000);

describe("routine transitions", () => {
  it("moves by ID without changing a live session or wrapping at either end", () => {
    const state = transition(start(), { type: "save", routine: { ...routine, id: "r2" } }, 2000);
    const move = (id: string, delta: -1 | 1) =>
      transition(state, { type: "moveRoutine", id, delta }, 3000);
    expect(move("missing", 1)).toBe(state);
    expect(move("r1", -1)).toBe(state);
    expect(move("r2", 1)).toBe(state);
    const moved = move("r1", 1);
    expect(moved.active).toBe(state.active);
    expect(moved.routines.map((r) => r.id)).toEqual(["r2", "r1"]);
    expect(state.routines.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("keeps pins local to saved rows, independent of drafts and active sessions", () => {
    const original = v.parse(SnapshotSchema, base());
    const pin = { type: "setPinned", id: routine.id, pinned: true } as const;
    const pinned = transition(original, pin, 1);
    const edited = transition(pinned, { type: "save", routine: { ...routine, name: "Edited" } }, 2);
    expect(edited.routines[0].pinned).toBe(true);
    const running = transition(edited, { type: "start", routineId: routine.id, sessionId: "s" }, 3);
    expect(running.active?.routine).not.toHaveProperty("pinned");
    const restored = v.parse(SnapshotSchema, JSON.parse(JSON.stringify(running)));
    expect(restored.routines[0].pinned).toBe(true);
    const unpinned = transition(restored, { ...pin, pinned: false }, 4);
    expect(unpinned.active).toBe(restored.active);
    expect(unpinned.routines[0]).not.toHaveProperty("pinned");
    const deleted = transition(pinned, { type: "delete", id: routine.id }, 5);
    expect(deleted).toEqual(emptySnapshot("en"));
    expect(transition(deleted, pin, 6)).toBe(deleted);
  });

  it("removes only the group, preserving order, active progress and other groups", () => {
    const grouped = { ...routine, group: "Work" };
    const other = { ...routine, id: "r2", group: "Night" };
    const state = { ...base(), routines: [grouped, other] };
    const running = transition(
      state,
      { type: "start", routineId: routine.id, sessionId: "a1" },
      1000,
    );
    const result = transition(running, { type: "deleteGroup", group: "Work" }, 2000);
    expect(result).toEqual({ ...start(), routines: [routine, other] });
    expect(running.active?.routine.group).toBe("Work");
  });

  it("validates group names in stored routines", () => {
    for (const group of ["   ", "x".repeat(61), 123]) {
      expect(
        v.safeParse(SnapshotSchema, { ...base(), routines: [{ ...routine, group }] }).success,
      ).toBe(false);
    }
  });

  it("restores a deadline after a long absence without advancing automatically", () => {
    const s = start();
    expect(remaining(s.active!, 6000)).toBe(5000);
    const restored = v.parse(SnapshotSchema, JSON.parse(JSON.stringify(s)));
    expect(remaining(restored.active!, 30000)).toBe(0);
    expect(restored.active!.index).toBe(0);
  });

  it("freezes and restores remaining time through pause/resume", () => {
    const s = start();
    const paused = transition(s, { type: "togglePause", expected: token(s.active!) }, 4000);
    expect(paused.active!.status).toBe("paused");
    expect(remaining(paused.active!, 50000)).toBe(7000);
    const resumed = transition(
      paused,
      { type: "togglePause", expected: token(paused.active!) },
      50000,
    );
    expect(resumed.active!.deadline).toBe(57000);
  });

  it("rejects duplicate next commands and writes one completed record", () => {
    const s = start();
    const command = { type: "next" as const, expected: token(s.active!) };
    const next = transition(s, command, 2000);
    expect(next.active!.index).toBe(1);
    expect(transition(next, command, 2001)).toBe(next);
    const finished = transition(next, { type: "next", expected: token(next.active!) }, 3000);
    expect(finished.active).toBeNull();
    expect(finished.history).toHaveLength(1);
    expect(finished.history[0].outcome).toBe("completed");
    expect(transition(finished, command, 4000)).toBe(finished);
  });

  it("retains an active snapshot even when its routine is edited", () => {
    const s = start();
    const edited = transition(s, { type: "save", routine: { ...routine, name: "Edited" } }, 2000);
    expect(edited.active!.routine.name).toBe("Work");
    expect(edited.routines[0].name).toBe("Edited");
    expect(() => transition(edited, { type: "delete", id: routine.id }, 2000)).toThrow();
  });

  it("ignores advance while paused and can cancel", () => {
    const s = start();
    const paused = transition(s, { type: "togglePause", expected: token(s.active!) }, 1001);
    expect(transition(paused, { type: "next", expected: token(paused.active!) }, 1002)).toBe(
      paused,
    );
    const ended = transition(paused, { type: "cancel", expected: token(paused.active!) }, 1003);
    expect(ended.history[0].outcome).toBe("cancelled");
    expect(ended.active).toBeNull();
  });

  it("rejects malformed and future-version snapshots", () => {
    const s = start();
    expect(v.safeParse(SnapshotSchema, { ...s, version: 2 }).success).toBe(false);
    expect(
      v.safeParse(SnapshotSchema, { ...s, active: { ...s.active!, index: 999 } }).success,
    ).toBe(false);
    expect(v.safeParse(SnapshotSchema, { ...s, routines: [routine, routine] }).success).toBe(false);
  });
});
