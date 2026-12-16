import * as v from "valibot";

const title = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(60));
const id = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
const timestamp = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(Number.MAX_SAFE_INTEGER),
);
export const LanguageSchema = v.picklist(["en", "ja"]);
export const StepSchema = v.object({
  id,
  title,
  seconds: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(86400))),
});
const steps = v.pipe(v.array(StepSchema), v.minLength(1), v.maxLength(20));
export const RoutineSchema = v.object({
  id,
  name: title,
  group: v.optional(title),
  steps,
});
const SessionSchema = v.object({
  id,
  routine: RoutineSchema,
  index: v.pipe(v.number(), v.integer(), v.minValue(0)),
  status: v.picklist(["running", "paused"]),
  startedAt: timestamp,
  deadline: v.nullable(timestamp),
  remainingMs: v.nullable(timestamp),
  revision: timestamp,
});
const HistorySchema = v.object({
  id,
  routineId: v.optional(id),
  name: title,
  startedAt: timestamp,
  finishedAt: timestamp,
  outcome: v.picklist(["completed", "cancelled"]),
});
export const SnapshotSchema = v.pipe(
  v.object({
    version: v.literal(1),
    language: LanguageSchema,
    routines: v.pipe(
      v.array(v.object({ ...RoutineSchema.entries, pinned: v.optional(v.boolean()) })),
      v.maxLength(30),
    ),
    active: v.nullable(SessionSchema),
    history: v.pipe(v.array(HistorySchema), v.maxLength(100)),
  }),
  v.check((s) => {
    const unique = (ids: string[]) => new Set(ids).size === ids.length;
    const validRoutine = (r: Routine) => unique(r.steps.map((step) => step.id));
    if (!unique(s.routines.map((r) => r.id)) || !s.routines.every(validRoutine)) return false;
    if (!unique(s.history.map((h) => h.id))) return false;
    const a = s.active;
    if (!a) return true;
    const step = a.routine.steps[a.index];
    if (!step || !validRoutine(a.routine) || s.history.some((h) => h.id === a.id)) return false;
    return a.status === "running"
      ? a.remainingMs === null &&
          (step.seconds === null ? a.deadline === null : a.deadline !== null)
      : a.deadline === null &&
          (step.seconds === null ? a.remainingMs === null : a.remainingMs !== null);
  }, "Invalid snapshot invariants"),
);
export type Language = v.InferOutput<typeof LanguageSchema>;
export type Routine = v.InferOutput<typeof RoutineSchema>;
export type Step = v.InferOutput<typeof StepSchema>;
export type Snapshot = v.InferOutput<typeof SnapshotSchema>;
export type Session = NonNullable<Snapshot["active"]>;

export function lastRunnableRoutine(state: Snapshot): Routine | undefined {
  if (state.active) return;
  for (const entry of state.history) {
    // Older records only have a name, which can be reused after deletion.
    if (!entry.routineId) continue;
    const routine = state.routines.find((r) => r.id === entry.routineId);
    if (routine) return routine;
  }
}

export const emptySnapshot = (language: Language): Snapshot => ({
  version: 1,
  language,
  routines: [],
  active: null,
  history: [],
});

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, "0"),
  ).join("");

export const initialLanguage = (): Language =>
  typeof navigator !== "undefined" && navigator.language.startsWith("ja") ? "ja" : "en";
