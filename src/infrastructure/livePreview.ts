import type { Language, Routine, Snapshot } from "../domain/model";
import { emptySnapshot } from "../domain/model";
import { token, transition } from "../domain/transition";
import { G2_COMPLETION_MS, glassesCompletionText, glassesText } from "./glasses";

export type PreviewGesture = "tap" | "scrollDown";
export type PreviewWarning = { kind: "routineName" } | { kind: "stepTitle"; step: number };

export function toPreviewRoutine(
  draft: Routine,
  untitledRoutine: string,
  untitledStep: string,
): Routine {
  const steps =
    draft.steps.length > 0 ? draft.steps : [{ id: "preview-step-1", title: "", seconds: null }];
  return {
    id: draft.id || "preview-routine",
    name: draft.name.trim() || untitledRoutine,
    ...(draft.group?.trim() ? { group: draft.group.trim() } : {}),
    steps: steps.map((step, index) => ({
      id: step.id || `preview-step-${index + 1}`,
      title: step.title.trim() || untitledStep,
      seconds:
        typeof step.seconds === "number" && Number.isFinite(step.seconds) ? step.seconds : null,
    })),
  };
}

export function makePreviewSnapshot(language: Language, routine: Routine): Snapshot {
  return { ...emptySnapshot(language), routines: [routine] };
}

// Keeps an in-progress preview alive while the draft changes. Editing the
// current step's timer resets only the preview timer; title edits leave it alone.
export function syncPreviewSnapshot(
  previous: Snapshot,
  routine: Routine,
  language: Language,
  now: number,
): Snapshot {
  const base: Snapshot = { ...previous, language, routines: [routine] };
  const active = previous.active;
  if (!active) return base;
  const index = Math.max(0, Math.min(active.index, routine.steps.length - 1));
  const step = routine.steps[index];
  const oldStep = active.routine.steps[active.index];
  if (!step) return base;
  if (!oldStep || oldStep.id !== step.id || oldStep.seconds !== step.seconds) {
    return {
      ...base,
      active: {
        ...active,
        routine,
        index,
        deadline:
          active.status === "running" && step.seconds !== null ? now + step.seconds * 1000 : null,
        remainingMs:
          active.status === "paused" && step.seconds !== null ? step.seconds * 1000 : null,
      },
    };
  }
  return { ...base, active: { ...active, routine, index } };
}

export function isPreviewCompleted(snapshot: Snapshot): boolean {
  return snapshot.active === null && snapshot.history.length > 0;
}

// Matches the G2 runtime's short confirmation shown after a completed save.
export function isPreviewCompleting(snapshot: Snapshot, now: number): boolean {
  const latest = snapshot.history[0];
  return (
    snapshot.active === null &&
    latest?.outcome === "completed" &&
    now < latest.finishedAt + G2_COMPLETION_MS
  );
}

export function startPreview(snapshot: Snapshot, now: number, sessionId: string): Snapshot {
  if (snapshot.active) return snapshot;
  const routine = snapshot.routines[0];
  if (!routine) return snapshot;
  return transition(
    { ...snapshot, history: [] },
    { type: "start", routineId: routine.id, sessionId },
    now,
  );
}

// Mirrors the G2 input mapping: tap starts, completes or resumes; scrolling
// down on an active step toggles pause. Selection scrolling is a no-op because
// the preview contains only the draft routine.
export function previewGesture(
  snapshot: Snapshot,
  gesture: PreviewGesture,
  now: number,
  sessionId: string,
): Snapshot {
  if (isPreviewCompleting(snapshot, now)) return snapshot;
  const active = snapshot.active;
  if (gesture === "scrollDown") {
    if (!active) return snapshot;
    return transition(snapshot, { type: "togglePause", expected: token(active) }, now);
  }
  if (active) {
    return transition(
      snapshot,
      {
        type: active.status === "paused" ? "togglePause" : "next",
        expected: token(active),
      },
      now,
    );
  }
  const routine = snapshot.routines[0];
  if (!routine) return snapshot;
  return transition(snapshot, { type: "start", routineId: routine.id, sessionId }, now);
}

export function previewText(snapshot: Snapshot, now: number): string {
  const latest = snapshot.history[0];
  if (isPreviewCompleting(snapshot, now) && latest) {
    return glassesCompletionText(snapshot.language, snapshot.routines[0]?.name ?? latest.name);
  }
  return glassesText(snapshot, 0, now);
}

const squash = (text: string) => text.replace(/\s+/g, "");

// Uses the shared G2 renderer itself to detect content that is shortened, so
// layout changes in glassesText stay authoritative for the warning.
export function previewWarnings(routine: Routine, language: Language): PreviewWarning[] {
  const warnings: PreviewWarning[] = [];
  const warningSession = "preview-warning";

  if (routine.name) {
    const nameRoutine: Routine = {
      id: routine.id,
      name: routine.name,
      steps: routine.steps.map((_, index) => ({
        id: `preview-name-step-${index + 1}`,
        title: "S",
        seconds: null,
      })),
    };
    const nameSnapshot = transition(
      makePreviewSnapshot(language, nameRoutine),
      { type: "start", routineId: nameRoutine.id, sessionId: warningSession },
      0,
    );
    if (!previewText(nameSnapshot, 0).includes(routine.name)) {
      warnings.push({ kind: "routineName" });
    }
  }

  for (const [index, step] of routine.steps.entries()) {
    if (!step.title) continue;
    const titleRoutine: Routine = {
      id: routine.id,
      name: "R",
      steps: [{ id: step.id || "preview-step", title: step.title, seconds: null }],
    };
    const titleSnapshot = transition(
      makePreviewSnapshot(language, titleRoutine),
      { type: "start", routineId: titleRoutine.id, sessionId: warningSession },
      0,
    );
    if (!squash(previewText(titleSnapshot, 0)).includes(squash(step.title))) {
      warnings.push({ kind: "stepTitle", step: index + 1 });
    }
  }

  return warnings;
}
