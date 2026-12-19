import { useEffect, useRef } from "react";
import { Button } from "./components/ui/button";
import type { Session } from "./domain/model";
import { remaining } from "./domain/transition";
import { formatRemaining } from "./infrastructure/glasses";
import type { copy } from "./i18n";

// A dedicated phone screen for the active session. It keeps the current step
// and its controls in one place while hiding Home, navigation and settings.
export function FocusScreen({
  session: a,
  t,
  pending,
  now,
  preview,
  error,
  onHome,
  onNext,
  onTogglePause,
  onCancel,
}: {
  session: Session;
  t: (typeof copy)[keyof typeof copy];
  pending: boolean;
  now: number;
  preview: boolean;
  error: string;
  onHome: () => void;
  onNext: () => void;
  onTogglePause: () => void;
  onCancel: () => void;
}) {
  const status = a.status === "paused" ? t.paused : t.active;
  const timer = formatRemaining(remaining(a, now));
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex h-dvh flex-col bg-[#142d21] text-white">
      <main
        ref={main}
        tabIndex={-1}
        className="flex-1 overflow-y-auto [overflow-wrap:anywhere] focus:outline-none"
      >
        <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 py-3 sm:px-6 sm:py-6">
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              className="-ml-2 text-green-100 hover:bg-white/10 hover:text-white"
              onClick={onHome}
            >
              <span aria-hidden="true">←</span> {t.backToHome}
            </Button>
            <span className="shrink-0 text-sm font-semibold text-green-200">{status}</span>
          </div>
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-destructive bg-white p-3 text-destructive"
            >
              {error}
            </p>
          )}
          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-green-200">
            <span className="truncate">{a.routine.name}</span>
            <span className="shrink-0 tabular-nums">
              {a.index + 1}/{a.routine.steps.length}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-green-300"
              style={{ width: ((a.index + 1) / a.routine.steps.length) * 100 + "%" }}
            />
          </div>
          <section className="flex flex-1 flex-col justify-center py-6">
            <h1 className="break-words text-3xl font-semibold leading-tight sm:text-4xl">
              {a.routine.steps[a.index].title}
            </h1>
            <p className="my-4 text-5xl font-light tabular-nums">
              {timer || <span className="text-base text-green-200">{t.untimed}</span>}
            </p>
            {timer === "00:00" && <p className="mb-3 text-green-200">{t.done}</p>}
            {!preview && timer && (
              <p className="mb-3 text-xs text-green-200">{t.timerBackground}</p>
            )}
          </section>
          <div className="flex flex-col gap-2 pb-[env(safe-area-inset-bottom)]">
            <Button
              className="min-h-14 bg-white text-base text-[#142d21] hover:bg-white/90"
              disabled={pending || a.status === "paused"}
              onClick={onNext}
            >
              {t.next}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="min-w-28 flex-1"
                disabled={pending}
                onClick={onTogglePause}
              >
                {a.status === "paused" ? t.resume : t.pause}
              </Button>
              <Button
                variant="ghost"
                className="min-w-28 flex-1 text-green-200 hover:bg-white/10 hover:text-white"
                disabled={pending}
                onClick={() => {
                  if (confirm(t.cancelConfirm)) onCancel();
                }}
              >
                {t.finish}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
