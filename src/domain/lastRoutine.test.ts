import { expect, it } from "vite-plus/test";
import * as v from "valibot";
import { emptySnapshot, lastRunnableRoutine, SnapshotSchema } from "./model";
import { token, transition } from "./transition";

const routine = { id: "a", name: "Work", steps: [{ id: "s", title: "Focus", seconds: null }] };

it("uses the latest saved version and skips deleted runs even with matching names", () => {
  let state = emptySnapshot("en");
  for (const id of ["a", "b"]) {
    state = transition(state, { type: "save", routine: { ...routine, id } }, 1);
    state = transition(state, { type: "start", routineId: id, sessionId: "run-" + id }, 2);
    expect(lastRunnableRoutine(state)).toBeUndefined();
    state = transition(state, { type: "cancel", expected: token(state.active!) }, 3);
  }
  expect(lastRunnableRoutine(v.parse(SnapshotSchema, state))?.id).toBe("b");
  state = transition(state, { type: "delete", id: "b" }, 4);
  const edited = { ...routine, name: "Updated" };
  state = transition(state, { type: "save", routine: edited }, 5);
  expect(lastRunnableRoutine(state)).toEqual(edited);
  expect(lastRunnableRoutine(transition(state, { type: "delete", id: "a" }, 6))).toBeUndefined();
});

it("preserves legacy history without guessing identity from the name", () => {
  const entry = {
    id: "old",
    name: routine.name,
    startedAt: 1,
    finishedAt: 2,
    outcome: "completed",
  };
  const state = v.parse(SnapshotSchema, {
    ...emptySnapshot("en"),
    routines: [routine],
    history: [entry],
  });
  expect(state.history).toEqual([entry]);
  expect(lastRunnableRoutine(state)).toBeUndefined();
});
