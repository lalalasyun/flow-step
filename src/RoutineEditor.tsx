import { Button } from "./components/ui/button";
import { Card } from "./components/ui/card";
import { G2LivePreview } from "./G2LivePreview";
import { TimerInput } from "./TimerInput";
import { useEffect, useMemo, useRef, useState } from "react";
import { newId, type Language, type Routine } from "./domain/model";
import { parseSmartPaste, SMART_PASTE_MAX_STEPS, type SmartPasteIssue } from "./domain/smartPaste";
import { formatTimerFields, parseTimerFields, type TimerInputFields } from "./domain/timerInput";
import type { copy } from "./i18n";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base";
const presetSeconds = [30, 60, 180, 300, 1500] as const;
export const ROUTINE_EDITOR_FORM_ID = "routine-editor-form";
const DEFAULT_TIMER_SECONDS = 60;

type TimerInputState = { enabled: boolean; lastFields: TimerInputFields };

function describeIssue(issue: SmartPasteIssue, t: (typeof copy)[keyof typeof copy]) {
  switch (issue.kind) {
    case "multipleTimers":
      return t.smartPasteMultipleTimers(issue.line, issue.values);
    case "invalidTimer":
      return t.smartPasteInvalidTimer(issue.line, issue.value);
    case "approximateTimer":
      return t.smartPasteApproximateTimer(issue.line, issue.value);
    case "timerWithoutTitle":
      return t.smartPasteTimerWithoutTitle(issue.line, issue.value);
    case "titleTooLong":
      return t.smartPasteTitleTooLong(issue.line);
  }
}

export function RoutineEditor({
  draft,
  existing,
  language,
  t,
  pending,
  error,
  groups,
  onChange,
  onSave,
  onCancel,
}: {
  draft: Routine;
  existing: boolean;
  language: Language;
  t: (typeof copy)[keyof typeof copy];
  pending: boolean;
  error: string;
  groups: string[];
  onChange: (draft: Routine) => void;
  onSave: () => Promise<void>;
  onCancel: () => void;
}) {
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState("");
  const [timerFields, setTimerFields] = useState<Record<string, TimerInputFields>>(() =>
    Object.fromEntries(draft.steps.map((step) => [step.id, formatTimerFields(step.seconds)])),
  );
  const draftSeconds = useRef<Record<string, number | null>>(
    Object.fromEntries(draft.steps.map((step) => [step.id, step.seconds])),
  );
  const [timerInputs, setTimerInputs] = useState<Record<string, TimerInputState>>({});
  useEffect(() => {
    const ids = new Set(draft.steps.map((step) => step.id));
    setTimerFields((current) => {
      let changed = false;
      const next = { ...current };
      for (const id of Object.keys(next)) {
        if (!ids.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      for (const step of draft.steps) {
        const known = Object.prototype.hasOwnProperty.call(draftSeconds.current, step.id);
        if (known && draftSeconds.current[step.id] === step.seconds) continue;
        const formatted = formatTimerFields(step.seconds);
        const previous = next[step.id];
        if (
          !previous ||
          previous.minutes !== formatted.minutes ||
          previous.seconds !== formatted.seconds
        ) {
          next[step.id] = formatted;
          changed = true;
        }
      }
      return changed ? next : current;
    });
    setTimerInputs((current) => {
      let changed = false;
      const next = { ...current };
      for (const id of Object.keys(next)) {
        if (!ids.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : current;
    });
    draftSeconds.current = Object.fromEntries(draft.steps.map((step) => [step.id, step.seconds]));
  }, [draft.steps]);
  const preview = useMemo(() => parseSmartPaste(smartPasteText), [smartPasteText]);
  const previewSteps = preview.steps.slice(0, SMART_PASTE_MAX_STEPS);
  const overflow = preview.steps.length - previewSteps.length;
  const applySmartPaste = () => {
    if (pending || preview.steps.length === 0 || preview.issues.length > 0) return;
    const steps = previewSteps.map((step) => ({
      id: newId(),
      title: step.title,
      seconds: step.seconds,
    }));
    setTimerFields(
      Object.fromEntries(steps.map((step) => [step.id, formatTimerFields(step.seconds)])),
    );
    setTimerInputs({});
    draftSeconds.current = Object.fromEntries(steps.map((step) => [step.id, step.seconds]));
    onChange({
      ...draft,
      ...(preview.name ? { name: preview.name } : {}),
      steps,
    });
    setSmartPasteText("");
    setSmartPasteOpen(false);
  };
  const updateStep = (index: number, change: Partial<Routine["steps"][number]>) =>
    onChange({
      ...draft,
      steps: draft.steps.map((step, i) => (i === index ? { ...step, ...change } : step)),
    });
  const timerFor = (step: Routine["steps"][number]): TimerInputState =>
    timerInputs[step.id] ?? {
      enabled: step.seconds !== null,
      lastFields: formatTimerFields(step.seconds),
    };
  const setTimerEnabled = (index: number, enabled: boolean) => {
    const step = draft.steps[index];
    const current = timerFor(step);
    if (!enabled) {
      const fields = timerFields[step.id] ?? formatTimerFields(step.seconds);
      const parsed = parseTimerFields(fields.minutes, fields.seconds);
      const lastFields = parsed.ok && parsed.seconds !== null ? fields : current.lastFields;
      setTimerInputs((inputs) => ({
        ...inputs,
        [step.id]: { enabled: false, lastFields },
      }));
      setTimerFields((currentFields) => ({
        ...currentFields,
        [step.id]: formatTimerFields(null),
      }));
      draftSeconds.current[step.id] = null;
      if (step.seconds !== null) updateStep(index, { seconds: null });
      return;
    }
    const restored = parseTimerFields(current.lastFields.minutes, current.lastFields.seconds);
    const fields =
      restored.ok && restored.seconds !== null
        ? current.lastFields
        : formatTimerFields(DEFAULT_TIMER_SECONDS);
    const seconds =
      restored.ok && restored.seconds !== null ? restored.seconds : DEFAULT_TIMER_SECONDS;
    setTimerInputs((inputs) => ({
      ...inputs,
      [step.id]: { enabled: true, lastFields: fields },
    }));
    setTimerFields((currentFields) => ({ ...currentFields, [step.id]: fields }));
    draftSeconds.current[step.id] = seconds;
    if (step.seconds !== seconds) updateStep(index, { seconds });
  };
  const updateTimerField = (
    index: number,
    step: Routine["steps"][number],
    fieldName: keyof TimerInputFields,
    value: string,
  ) => {
    const current = timerFields[step.id] ?? formatTimerFields(step.seconds);
    const next = { ...current, [fieldName]: value };
    setTimerFields((fields) => ({ ...fields, [step.id]: next }));
    const previous = timerFor(step);
    const parsed = parseTimerFields(next.minutes, next.seconds);
    if (!parsed.ok) {
      setTimerInputs((inputs) => ({
        ...inputs,
        [step.id]: { enabled: true, lastFields: previous.lastFields },
      }));
      return;
    }
    setTimerInputs((inputs) => ({
      ...inputs,
      [step.id]: {
        enabled: true,
        lastFields: parsed.seconds === null ? previous.lastFields : next,
      },
    }));
    draftSeconds.current[step.id] = parsed.seconds;
    if (parsed.seconds !== step.seconds) updateStep(index, { seconds: parsed.seconds });
  };
  const applyTimerPreset = (index: number, step: Routine["steps"][number], seconds: number) => {
    const fields = formatTimerFields(seconds);
    setTimerFields((current) => ({ ...current, [step.id]: fields }));
    setTimerInputs((inputs) => ({
      ...inputs,
      [step.id]: { enabled: true, lastFields: fields },
    }));
    draftSeconds.current[step.id] = seconds;
    updateStep(index, { seconds });
  };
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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{existing ? t.editRoutine : t.add}</h1>
          <Button
            variant="outline"
            aria-expanded={smartPasteOpen}
            aria-controls="smart-paste-panel"
            disabled={pending}
            onClick={() => setSmartPasteOpen((open) => !open)}
          >
            {t.smartPaste}
          </Button>
        </div>
        {smartPasteOpen && (
          <section
            id="smart-paste-panel"
            aria-label={t.smartPaste}
            className="mb-4 space-y-3 rounded-xl border border-border bg-muted p-3"
          >
            <p className="text-sm text-muted-foreground">{t.smartPasteHelp}</p>
            <label className="block text-sm font-medium">
              {t.smartPasteInput}
              <textarea
                className="min-h-32 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                rows={5}
                value={smartPasteText}
                placeholder={t.smartPastePlaceholder}
                onChange={(e) => setSmartPasteText(e.target.value)}
              />
            </label>
            {smartPasteText.trim() && (
              <div
                className="space-y-2 rounded-lg border border-border bg-white p-3"
                aria-live="polite"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold">{t.smartPastePreview}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t.stepCount(preview.steps.length)}
                  </p>
                </div>
                {preview.name && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{t.smartPasteName}:</span>{" "}
                    <span className="font-semibold">{preview.name}</span>
                  </p>
                )}
                {previewSteps.length > 0 ? (
                  <ol className="space-y-1">
                    {previewSteps.map((step, i) => (
                      <li
                        key={step.line}
                        className="flex flex-wrap justify-between gap-2 rounded-md bg-muted px-2 py-1.5 text-sm"
                      >
                        <span className="min-w-0 flex-1 break-words">
                          <span className="mr-1 tabular-nums text-muted-foreground">{i + 1}.</span>
                          {step.title}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {step.seconds === null
                            ? t.untimed
                            : t.duration(Math.floor(step.seconds / 60), step.seconds % 60)}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">{t.smartPasteNoSteps}</p>
                )}
                {overflow > 0 && (
                  <p
                    role="status"
                    className="rounded-md border border-destructive bg-muted px-2 py-1.5 text-sm text-destructive"
                  >
                    {t.smartPasteOverflow(preview.steps.length)}
                  </p>
                )}
                {preview.issues.length > 0 && (
                  <div className="space-y-1 rounded-md border border-destructive bg-muted px-2 py-1.5 text-sm text-destructive">
                    <p className="font-semibold">{t.smartPasteFix}</p>
                    <ul className="list-disc space-y-1 pl-5">
                      {preview.issues.map((issue, i) => (
                        <li key={`${issue.kind}-${issue.line}-${i}`}>{describeIssue(issue, t)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={pending || preview.steps.length === 0 || preview.issues.length > 0}
                onClick={applySmartPaste}
              >
                {t.smartPasteApply}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => setSmartPasteOpen(false)}>
                {t.smartPasteClose}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{t.smartPasteNoChange}</p>
          </section>
        )}
        <form
          id={ROUTINE_EDITOR_FORM_ID}
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const invalid = draft.steps.find((step) => {
              const fields = timerFields[step.id] ?? formatTimerFields(step.seconds);
              const parsed = parseTimerFields(fields.minutes, fields.seconds);
              return !parsed.ok || (timerFor(step).enabled && parsed.seconds === null);
            });
            if (invalid) {
              const fields = timerFields[invalid.id] ?? formatTimerFields(invalid.seconds);
              const parsed = parseTimerFields(fields.minutes, fields.seconds);
              const fieldName =
                !parsed.ok && parsed.error === "secondsRange" ? "seconds" : "minutes";
              document.getElementById(`timer-${fieldName}-${invalid.id}`)?.focus();
              return;
            }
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
          <G2LivePreview draft={draft} language={language} t={t} />
          {draft.steps.map((s, i) => {
            const timer = timerFor(s);
            return (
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
                <button
                  type="button"
                  role="switch"
                  aria-checked={timer.enabled}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={() => setTimerEnabled(i, !timer.enabled)}
                >
                  {t.timer}
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${timer.enabled ? "bg-primary" : "bg-border"}`}
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${timer.enabled ? "translate-x-5" : "translate-x-0"}`}
                    />
                  </span>
                </button>
                {timer.enabled && (
                  <>
                    <TimerInput
                      stepId={s.id}
                      fields={timerFields[s.id] ?? formatTimerFields(s.seconds)}
                      t={t}
                      required
                      onChange={(fieldName, value) => updateTimerField(i, s, fieldName, value)}
                    />
                    <div className="flex flex-wrap gap-1" role="group" aria-label={t.timerPresets}>
                      {presetSeconds.map((seconds) => (
                        <Button
                          key={seconds}
                          variant={s.seconds === seconds ? "default" : "outline"}
                          aria-pressed={s.seconds === seconds}
                          className="px-3"
                          onClick={() => applyTimerPreset(i, s, seconds)}
                        >
                          {t.timerPresetLabel(seconds)}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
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
            );
          })}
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
        </form>
        <p className="mt-3 text-xs text-muted-foreground">{t.limit}</p>
      </Card>
    </div>
  );
}
