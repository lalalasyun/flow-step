import * as v from "valibot";
import {
  emptySnapshot,
  RoutineSchema,
  type Language,
  type Routine,
  type Session,
  type Snapshot,
} from "./model";

export type Token = { id: string; revision: number };
export type Command =
  | { type: "save"; routine: Routine }
  | { type: "moveRoutine"; id: string; delta: -1 | 1; withinGroup?: boolean }
  | { type: "setPinned"; id: string; pinned: boolean }
  | { type: "delete"; id: string }
  | { type: "deleteGroup"; group: string }
  | { type: "start"; routineId: string; sessionId: string }
  | { type: "next" | "togglePause" | "cancel"; expected: Token }
  | { type: "language"; language: Language }
  | { type: "clear" };

export const token = (s: Session): Token => ({ id: s.id, revision: s.revision });
export const remaining = (s: Session, now: number): number | null =>
  s.status === "paused"
    ? s.remainingMs
    : s.deadline === null
      ? null
      : Math.max(0, s.deadline - now);

const deadline = (r: Routine, index: number, now: number) => {
  const seconds = r.steps[index].seconds;
  return seconds === null ? null : now + seconds * 1000;
};

export function transition(state: Snapshot, command: Command, now: number): Snapshot {
  const a = state.active;
  switch (command.type) {
    case "clear":
      return emptySnapshot(state.language);
    case "language":
      return { ...state, language: command.language };
    case "save": {
      const routine = v.parse(RoutineSchema, command.routine);
      const exists = state.routines.some((r) => r.id === routine.id);
      if (!exists && state.routines.length >= 30) throw new Error("Routine limit reached");
      return {
        ...state,
        routines: exists
          ? state.routines.map((r) => (r.id === routine.id ? { ...r, ...routine } : r))
          : [...state.routines, routine],
      };
    }
    case "moveRoutine": {
      const from = state.routines.findIndex((r) => r.id === command.id);
      if (from < 0) return state;
      // Home groups pins without changing the stored order of the other group.
      let to = from + command.delta;
      const source = state.routines[from];
      while (
        state.routines[to] &&
        (!!state.routines[to].pinned !== !!source.pinned ||
          (command.withinGroup && state.routines[to].group !== source.group))
      ) {
        to += command.delta;
      }
      if (!state.routines[to]) return state;
      const routines = [...state.routines];
      [routines[from], routines[to]] = [routines[to], routines[from]];
      return { ...state, routines };
    }
    case "setPinned": {
      const target = state.routines.find((r) => r.id === command.id);
      if (!target || !!target.pinned === command.pinned) return state;
      const updated = { ...target };
      if (command.pinned) updated.pinned = true;
      else delete updated.pinned;
      return {
        ...state,
        routines: state.routines.map((r) => (r === target ? updated : r)),
      };
    }
    case "deleteGroup": {
      const ungroup = (routine: Routine) => {
        if (routine.group !== command.group) return routine;
        const copy = { ...routine };
        delete copy.group;
        return copy;
      };
      return {
        ...state,
        routines: state.routines.map(ungroup),
        active: a && { ...a, routine: ungroup(a.routine) },
      };
    }
    case "delete":
      if (a?.routine.id === command.id)
        throw new Error("Finish or cancel the active routine first");
      return { ...state, routines: state.routines.filter((r) => r.id !== command.id) };
    case "start": {
      if (a) return state;
      const routine = state.routines.find((r) => r.id === command.routineId);
      if (!routine) return state;
      return {
        ...state,
        active: {
          id: command.sessionId,
          routine: v.parse(RoutineSchema, routine),
          index: 0,
          status: "running",
          startedAt: now,
          deadline: deadline(routine, 0, now),
          remainingMs: null,
          revision: 0,
        },
      };
    }
    default: {
      // A stale phone or glasses command cannot advance a newer step.
      if (!a || a.id !== command.expected.id || a.revision !== command.expected.revision)
        return state;
      if (command.type === "togglePause") {
        const next: Session =
          a.status === "running"
            ? {
                ...a,
                status: "paused",
                remainingMs: remaining(a, now),
                deadline: null,
                revision: a.revision + 1,
              }
            : {
                ...a,
                status: "running",
                deadline: a.remainingMs === null ? null : now + a.remainingMs,
                remainingMs: null,
                revision: a.revision + 1,
              };
        return { ...state, active: next };
      }
      if (command.type === "next" && a.status !== "running") return state;
      if (command.type === "next" && a.index + 1 < a.routine.steps.length) {
        const index = a.index + 1;
        return {
          ...state,
          active: {
            ...a,
            index,
            deadline: deadline(a.routine, index, now),
            revision: a.revision + 1,
          },
        };
      }
      const entry = {
        id: a.id,
        routineId: a.routine.id,
        name: a.routine.name,
        startedAt: a.startedAt,
        finishedAt: Math.max(now, a.startedAt),
        outcome: command.type === "cancel" ? ("cancelled" as const) : ("completed" as const),
      };
      return { ...state, active: null, history: [entry, ...state.history].slice(0, 100) };
    }
  }
}
