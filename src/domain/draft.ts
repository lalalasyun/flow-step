import type { Routine } from "./model";

/** True when the editable fields differ from the routine the editor opened with. */
export function hasUnsavedChanges(initial: Routine, draft: Routine): boolean {
  return (
    initial.name !== draft.name ||
    (initial.group ?? "") !== (draft.group ?? "") ||
    initial.steps.length !== draft.steps.length ||
    initial.steps.some((step, index) => {
      const other = draft.steps[index];
      return step.title !== other.title || step.seconds !== other.seconds;
    })
  );
}
