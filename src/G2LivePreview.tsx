import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "./components/ui/button";
import { newId, type Language, type Routine, type Snapshot } from "./domain/model";
import type { copy } from "./i18n";
import {
  isPreviewCompleting,
  makePreviewSnapshot,
  previewGesture,
  previewText,
  previewWarnings,
  startPreview,
  syncPreviewSnapshot,
  toPreviewRoutine,
  type PreviewGesture,
} from "./infrastructure/livePreview";

export function G2LivePreview({
  draft,
  language,
  t,
}: {
  draft: Routine;
  language: Language;
  t: (typeof copy)[keyof typeof copy];
}) {
  const previewRoutine = useMemo(
    () => toPreviewRoutine(draft, t.g2UntitledRoutine, t.g2UntitledStep),
    [draft, t.g2UntitledRoutine, t.g2UntitledStep],
  );
  const [preview, setPreview] = useState<Snapshot>(() =>
    makePreviewSnapshot(language, previewRoutine),
  );
  const [previewNow, setPreviewNow] = useState(() => Date.now());
  const previewNowRef = useRef(previewNow);
  previewNowRef.current = previewNow;

  useEffect(() => {
    setPreview((current) =>
      syncPreviewSnapshot(
        current,
        previewRoutine,
        language,
        Math.max(previewNowRef.current, Date.now()),
      ),
    );
  }, [previewRoutine, language]);

  const active = preview.active;
  const completing = isPreviewCompleting(preview, previewNow);
  const canAdvance = active !== null && active.status === "running" && active.deadline !== null;
  useEffect(() => {
    if (!canAdvance && !completing) return;
    const interval = setInterval(() => {
      setPreviewNow((now) => Math.max(now + 1000, Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, [canAdvance, completing]);

  const warnings = useMemo(
    () => previewWarnings(previewRoutine, language),
    [previewRoutine, language],
  );
  const paused = active?.status === "paused";
  const mode = active ? "active" : "selection";
  const screenText = previewText(preview, previewNow);
  const hint = completing
    ? t.g2HintCompleted
    : paused
      ? t.g2HintPaused
      : active
        ? t.g2HintRunning
        : t.g2HintSelection;

  const act = (gesture: PreviewGesture) => {
    if (completing) return;
    const now = Math.max(previewNow, Date.now());
    const current = syncPreviewSnapshot(preview, previewRoutine, language, now);
    setPreview(previewGesture(current, gesture, now, newId()));
    setPreviewNow(now);
  };
  const chooseMode = (next: "selection" | "active") => {
    const now = Math.max(previewNow, Date.now());
    const current = syncPreviewSnapshot(preview, previewRoutine, language, now);
    setPreviewNow(now);
    setPreview(
      next === "selection"
        ? makePreviewSnapshot(language, previewRoutine)
        : startPreview(current, now, newId()),
    );
  };
  const advance = () => setPreviewNow((now) => Math.max(now, Date.now()) + 10000);
  const reset = () => {
    const now = Math.max(previewNow, Date.now());
    setPreview(makePreviewSnapshot(language, previewRoutine));
    setPreviewNow(now);
  };

  return (
    <section
      aria-label={t.g2Preview}
      className="space-y-3 rounded-xl border border-border bg-muted p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-base font-semibold">{t.g2Preview}</h2>
        <span className="rounded-full border border-border bg-white px-2 py-0.5 text-xs font-semibold text-muted-foreground">
          {t.g2ReferenceBadge}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{t.g2ReferenceNote}</p>
      <div role="group" aria-label={t.g2DisplayMode} className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">{t.g2DisplayMode}</p>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant={mode === "selection" ? "default" : "outline"}
            aria-pressed={mode === "selection"}
            className="px-2"
            onClick={() => chooseMode("selection")}
          >
            {t.g2ModeSelection}
          </Button>
          <Button
            variant={mode === "active" ? "default" : "outline"}
            aria-pressed={mode === "active"}
            className="px-2"
            onClick={() => chooseMode("active")}
          >
            {t.g2ModeActive}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t.g2ModeHelp}</p>
      </div>
      <div
        role="group"
        aria-label={t.g2ScreenLabel}
        className="mx-auto aspect-[2/1] w-full overflow-hidden rounded-xl border border-border bg-[#101b16] p-[3%] text-green-300 shadow-inner [container-type:inline-size]"
      >
        <pre
          className="h-full w-full whitespace-pre font-mono"
          style={{ fontSize: "clamp(7px, 3.4cqw, 13px)", lineHeight: 1.3 }}
        >
          {screenText}
        </pre>
      </div>
      <p role="status" aria-live="polite" className="text-sm font-medium">
        {hint}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Button disabled={completing} onClick={() => act("tap")}>
          {t.g2SimulateTap}
        </Button>
        <Button
          variant="outline"
          disabled={completing || !active}
          onClick={() => act("scrollDown")}
        >
          {t.g2SimulateScrollDown}
        </Button>
        <Button variant="outline" disabled={!canAdvance} onClick={advance}>
          {t.g2AdvanceTime}
        </Button>
        <Button variant="ghost" onClick={reset}>
          {t.g2ResetPreview}
        </Button>
      </div>
      {warnings.length > 0 && (
        <div
          role="status"
          className="space-y-1 rounded-lg border border-amber-600 bg-amber-50 px-2.5 py-2 text-sm text-amber-950"
        >
          <p className="font-semibold">{t.g2LongWarning}</p>
          <ul className="list-disc space-y-1 pl-5">
            {warnings.map((warning) => (
              <li key={warning.kind === "routineName" ? "routine-name" : `step-${warning.step}`}>
                {warning.kind === "routineName" ? t.g2LongRoutineName : t.g2LongStep(warning.step)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
