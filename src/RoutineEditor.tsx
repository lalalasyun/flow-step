import { Button } from "./components/ui/button";
import { Card } from "./components/ui/card";
import type { Ref } from "react";
import { newId, type Routine } from "./domain/model";
import type { copy } from "./i18n";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base";

export function RoutineEditor({
  draft,
  existing,
  t,
  pending,
  error,
  groups,
  saveButton,
  onChange,
  onSave,
  onCancel,
}: {
  draft: Routine;
  existing: boolean;
  t: (typeof copy)[keyof typeof copy];
  pending: boolean;
  error: string;
  groups: string[];
  saveButton: Ref<HTMLButtonElement>;
  onChange: (draft: Routine) => void;
  onSave: () => Promise<void>;
  onCancel: () => void;
}) {
  const updateStep = (index: number, change: Partial<Routine["steps"][number]>) =>
    onChange({
      ...draft,
      steps: draft.steps.map((step, i) => (i === index ? { ...step, ...change } : step)),
    });
  const move = (index: number, delta: number) => {
    if (index + delta < 0 || index + delta >= draft.steps.length) return;
    const steps = [...draft.steps];
    [steps[index], steps[index + delta]] = [steps[index + delta], steps[index]];
    onChange({ ...draft, steps });
  };
  return (
    <div className="mx-auto max-w-2xl space-y-3 px-3 py-3 sm:space-y-5 sm:px-4 sm:py-6">
      <Button variant="ghost" className="-ml-2" disabled={pending} onClick={onCancel}>
        <span aria-hidden="true">←</span> {t.back}
      </Button>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive bg-white p-3 text-destructive"
        >
          {error}
        </p>
      )}
      <Card>
        <h1 className="mb-4 text-2xl font-bold tracking-tight">
          {existing ? t.editRoutine : t.add}
        </h1>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave();
          }}
        >
          <label className="block text-sm font-medium">
            {t.name}
            <input
              autoFocus
              className={field}
              required
              maxLength={60}
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
            />
          </label>
          <label className="block text-sm font-medium">
            {t.group}
            <input
              className={field}
              list="routine-groups"
              maxLength={60}
              placeholder={t.ungrouped}
              value={draft.group ?? ""}
              onChange={(e) => onChange({ ...draft, group: e.target.value })}
            />
          </label>
          <datalist id="routine-groups">
            {[...new Set([...t.suggestions, ...groups])].filter(Boolean).map((group) => (
              <option key={group} value={group} />
            ))}
          </datalist>
          {draft.steps.map((s, i) => (
            <div className="space-y-2 rounded-xl bg-muted p-3" key={s.id}>
              <label className="block text-sm">
                {t.step} {i + 1}
                <input
                  className={field}
                  required
                  maxLength={60}
                  value={s.title}
                  onChange={(e) => updateStep(i, { title: e.target.value })}
                />
              </label>
              <label className="block text-sm">
                {t.seconds}
                <input
                  className={field}
                  type="number"
                  min={1}
                  max={86400}
                  step={1}
                  value={s.seconds ?? ""}
                  onChange={(e) =>
                    updateStep(i, {
                      seconds: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              <div className="flex flex-wrap gap-1">
                <Button variant="outline" disabled={i === 0} onClick={() => move(i, -1)}>
                  {t.moveUp}
                </Button>
                <Button
                  variant="outline"
                  disabled={i === draft.steps.length - 1}
                  onClick={() => move(i, 1)}
                >
                  {t.moveDown}
                </Button>
                <Button
                  variant="ghost"
                  disabled={draft.steps.length === 1}
                  onClick={() =>
                    onChange({ ...draft, steps: draft.steps.filter((_, j) => i !== j) })
                  }
                >
                  {t.remove}
                </Button>
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            disabled={draft.steps.length >= 20}
            onClick={() =>
              onChange({
                ...draft,
                steps: [...draft.steps, { id: newId(), title: "", seconds: null }],
              })
            }
          >
            {t.addStep}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button ref={saveButton} type="submit" disabled={pending}>
              {t.save}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={onCancel}>
              {t.cancel}
            </Button>
          </div>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">{t.limit}</p>
      </Card>
    </div>
  );
}
