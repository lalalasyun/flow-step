import { parseTimerFields, type TimerInputError, type TimerInputFields } from "./domain/timerInput";
import type { copy } from "./i18n";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base";

type Copy = (typeof copy)[keyof typeof copy];

function timerErrorMessage(error: TimerInputError, t: Copy) {
  switch (error) {
    case "minutesRange":
      return t.timerMinutesRange;
    case "secondsRange":
      return t.timerSecondsRange;
    case "zero":
      return t.timerZero;
    case "tooLong":
      return t.timerTooLong;
  }
}

export function TimerInput({
  stepId,
  fields,
  t,
  required = false,
  onChange,
}: {
  stepId: string;
  fields: TimerInputFields;
  t: Copy;
  required?: boolean;
  onChange: (fieldName: keyof TimerInputFields, value: string) => void;
}) {
  const parsed = parseTimerFields(fields.minutes, fields.seconds);
  const errorId = `timer-error-${stepId}`;
  const invalid = !parsed.ok || (required && parsed.seconds === null);

  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className="text-sm">{t.timerOptional}</legend>
      <div className="grid grid-cols-2 gap-2">
        <label className="block min-w-0 text-sm">
          {t.minutes}
          <input
            id={`timer-minutes-${stepId}`}
            className={field}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={fields.minutes}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => onChange("minutes", event.target.value)}
          />
        </label>
        <label className="block min-w-0 text-sm">
          {t.seconds}
          <input
            id={`timer-seconds-${stepId}`}
            className={field}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={fields.seconds}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => onChange("seconds", event.target.value)}
          />
        </label>
      </div>
      {!parsed.ok ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {timerErrorMessage(parsed.error, t)}
        </p>
      ) : required && parsed.seconds === null ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {t.timerZero}
        </p>
      ) : parsed.seconds !== null ? (
        <p className="text-xs tabular-nums text-muted-foreground">
          {t.timerEquivalent(parsed.seconds)}
        </p>
      ) : null}
    </fieldset>
  );
}
