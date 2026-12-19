import { RoutineActions } from "./RoutineActions";
import { FocusScreen } from "./FocusScreen";
import { RoutineEditor, ROUTINE_EDITOR_FORM_ID } from "./RoutineEditor";
import { TemplatePreview } from "./TemplatePreview";
import { Help } from "./Help";
import { Toast, useToast } from "./Toast";
import { completedToday } from "./domain/completedToday";
import { hasUnsavedChanges } from "./domain/draft";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as v from "valibot";
import type { Controller } from "./application/controller";
import { Button } from "./components/ui/button";
import { Card } from "./components/ui/card";
import { lastRunnableRoutine, newId, RoutineSchema, type Routine } from "./domain/model";
import { remaining, token, type Command } from "./domain/transition";
import { makeTemplates } from "./domain/templates";
import { copy, routineSummary } from "./i18n";
import { formatRemaining, glassesText } from "./infrastructure/glasses";
import { onForegroundRecovery } from "./infrastructure/lifecycle";

const tabs = ["home", "historyTab", "settings"] as const;
const field = "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base";
const blank = (): Routine => ({
  id: newId(),
  name: "",
  steps: [{ id: newId(), title: "", seconds: null }],
});

function Tabs({
  tab,
  onSelect,
  t,
}: {
  tab: (typeof tabs)[number];
  onSelect: (tab: (typeof tabs)[number]) => void;
  t: (typeof copy)[keyof typeof copy];
}) {
  return (
    <nav className="shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-2xl grid-cols-3 gap-1 p-2">
        {tabs.map((id) => (
          <Button
            key={id}
            variant={tab === id ? "default" : "ghost"}
            aria-current={tab === id ? "page" : undefined}
            className="px-1 aria-current:underline underline-offset-4"
            onClick={() => onSelect(id)}
          >
            {t[id]}
          </Button>
        ))}
      </div>
    </nav>
  );
}

export function App({
  controller,
  preview,
  deviceError,
}: {
  controller: Controller;
  preview: boolean;
  deviceError: string;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const t = copy[state.language];
  const a = state.active;
  const active = a !== null;
  const atRoutineLimit = state.routines.length >= 30;
  const firstRun = state.routines.length === 0;
  const [tab, setTab] = useState<(typeof tabs)[number]>("home");
  const [focus, setFocus] = useState(false);
  const wasActive = useRef(active);
  const [draft, setDraft] = useState<Routine | null>(null);
  const [initialDraft, setInitialDraft] = useState<Routine | null>(null);
  const [templatePreview, setTemplatePreview] = useState<Routine | null>(null);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const groups = [...new Set(state.routines.map((r) => r.group ?? ""))].sort();
  const selectedGroup = filter.slice("group:".length);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const { toast, notify } = useToast();
  const saveButton = useRef<HTMLButtonElement>(null);
  const saving = useRef(false);
  const [now, setNow] = useState(Date.now);
  const [templates, setTemplates] = useState(() => makeTemplates(state.language));
  useEffect(() => {
    setTemplates(makeTemplates(state.language));
    document.documentElement.lang = state.language;
  }, [state.language]);
  useEffect(() => {
    // Enter the focus screen whenever a session starts, including from G2.
    // Returning Home is explicit, and finishing or cancelling closes it.
    if (active && !wasActive.current) {
      setTab("home");
      setFocus(true);
    } else if (!active) {
      setFocus(false);
    }
    wasActive.current = active;
  }, [active]);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = setInterval(update, 1000);
    const unsubscribeRecovery = onForegroundRecovery(update);
    return () => {
      clearInterval(interval);
      unsubscribeRecovery();
    };
  }, []);

  const send = async (command: Command) => {
    setError("");
    setPending(true);
    try {
      await controller.dispatch(command);
      return true;
    } catch {
      setError(t.invalid);
      return false;
    } finally {
      setPending(false);
    }
  };
  const status = a?.status === "paused" ? t.paused : t.active;
  const recent = lastRunnableRoutine(state);
  const completedIds = completedToday(state.history, now);
  const starting = useRef(false);
  const start = async (routineId: string) => {
    if (starting.current || pending || a) return;
    starting.current = true;
    try {
      await send({ type: "start", routineId, sessionId: newId() });
    } finally {
      starting.current = false;
    }
  };
  const homeRoutines = [...state.routines].sort(
    (left, right) => Number(!!right.pinned) - Number(!!left.pinned),
  );
  const visible = homeRoutines.filter((r) => !filter || filter === "group:" + (r.group ?? ""));
  const timer = a ? formatRemaining(remaining(a, now)) : "";
  const save = async () => {
    if (saving.current) return;
    const parsed = v.safeParse(
      RoutineSchema,
      draft && { ...draft, group: draft.group?.trim() || undefined },
    );
    if (!parsed.success) {
      setError(t.invalid);
      return;
    }
    saving.current = true;
    try {
      if (await send({ type: "save", routine: parsed.output })) {
        if (selectedGroup !== (parsed.output.group ?? "")) setFilter("");
        setReturnTo(parsed.output.id);
        setDraft(null);
        setInitialDraft(null);
        // The engine persisted and verified the write before publishing state.
        notify(t.saveToast);
      } else {
        // A rejected write keeps the draft open and the focus where the user was.
        saveButton.current?.focus({ preventScroll: true });
      }
    } finally {
      saving.current = false;
    }
  };
  const draftChanged =
    draft !== null && initialDraft !== null && hasUnsavedChanges(initialDraft, draft);
  const confirmDiscard = () => !draftChanged || confirm(t.discardConfirm);
  const beginDraft = (routine: Routine) => {
    if (!confirmDiscard()) return false;
    setError("");
    setDraft(routine);
    setInitialDraft(structuredClone(routine));
    return true;
  };
  const closeDraft = () => {
    if (!confirmDiscard()) return;
    setError("");
    setDraft(null);
    setInitialDraft(null);
  };

  const templateButtons = (
    <div className="flex flex-wrap gap-2">
      {templates.map((r) => (
        <Button
          key={r.id}
          variant="outline"
          onClick={() => {
            setError("");
            setTemplatePreview(r);
          }}
          disabled={pending || atRoutineLimit}
        >
          {r.name}
        </Button>
      ))}
    </div>
  );
  const templatesCard = (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">{t.templates}</h2>
      {templateButtons}
    </Card>
  );
  const previewCard = preview ? (
    <Card className="bg-[#101b16] text-green-300">
      <h2 className="text-xs tracking-widest">G2 PREVIEW</h2>
      <pre className="mt-3 whitespace-pre-wrap font-mono text-sm">{glassesText(state, 0, now)}</pre>
    </Card>
  ) : null;

  // Keep the focus screen ahead of other full-screen views so a session
  // started from G2 is always shown immediately.
  if (focus && a)
    return (
      <FocusScreen
        session={a}
        t={t}
        pending={pending}
        now={now}
        preview={preview}
        error={error || deviceError}
        onHome={() => setFocus(false)}
        onNext={() => {
          void send({ type: "next", expected: token(a) });
        }}
        onTogglePause={() => {
          void send({ type: "togglePause", expected: token(a) });
        }}
        onCancel={() => {
          void send({ type: "cancel", expected: token(a) });
        }}
      />
    );

  // Saving leaves the dedicated editor and returns to the routine's card.
  const restore = (node: HTMLElement | null) => {
    if (!node) return;
    node.scrollIntoView({ block: "nearest" });
    node.focus({ preventScroll: true });
    setReturnTo(null);
  };

  if (templatePreview && tab === "home")
    return (
      <div className="flex h-dvh flex-col">
        <main className="flex-1 overflow-y-auto [overflow-wrap:anywhere]">
          <TemplatePreview
            template={templatePreview}
            language={state.language}
            t={t}
            pending={pending}
            onApply={() => {
              const routine = {
                ...templatePreview,
                id: newId(),
                steps: templatePreview.steps.map((step) => ({ ...step, id: newId() })),
              };
              if (beginDraft(routine)) setTemplatePreview(null);
            }}
            onCancel={() => {
              setError("");
              setTemplatePreview(null);
            }}
          />
        </main>
        <Tabs tab={tab} onSelect={setTab} t={t} />
      </div>
    );

  if (draft && tab === "home")
    return (
      <div className="flex h-dvh flex-col">
        <main className="min-h-0 flex-1 overflow-y-auto [overflow-wrap:anywhere]">
          <RoutineEditor
            draft={draft}
            existing={state.routines.some((routine) => routine.id === draft.id)}
            language={state.language}
            t={t}
            pending={pending}
            error={error}
            groups={groups}
            onChange={setDraft}
            onSave={save}
            onCancel={closeDraft}
          />
        </main>
        {/* Keep the actions outside the scroll area so long routines, the
            on-screen keyboard and the safe-area tab bar never cover them. */}
        <div className="mx-auto flex w-full max-w-2xl shrink-0 flex-wrap items-center gap-2 border-t border-border bg-card px-4 py-2">
          <Button form={ROUTINE_EDITOR_FORM_ID} type="submit" ref={saveButton} disabled={pending}>
            {t.save}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={closeDraft}>
            {t.cancel}
          </Button>
        </div>
        <Tabs tab={tab} onSelect={setTab} t={t} />
      </div>
    );

  return (
    <div className="flex h-dvh flex-col">
      {tab === "home" && a && (
        <button
          type="button"
          className="mx-auto block w-full max-w-2xl shrink-0 bg-primary px-4 py-2 text-left text-primary-foreground shadow-md"
          onClick={() => setFocus(true)}
        >
          <span className="flex items-center gap-2 text-sm">
            <span className="shrink-0 text-green-200">{status}</span>
            <span className="truncate">{a.routine.name}</span>
            <span className="ml-auto shrink-0 tabular-nums">
              {a.index + 1}/{a.routine.steps.length}
            </span>
          </span>
          <span className="block truncate font-semibold">{a.routine.steps[a.index].title}</span>
          <span className="block text-sm underline">{t.backToSession}</span>
        </button>
      )}
      <main key={tab} className="flex-1 overflow-y-auto [overflow-wrap:anywhere]">
        <div className="mx-auto max-w-2xl space-y-3 px-3 py-3 sm:space-y-5 sm:px-4 sm:py-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <div className="hidden text-xs font-semibold tracking-[.23em] sm:block text-primary">
                FLOWSTEP / 01
              </div>
              <h1 className="text-2xl sm:mt-2 sm:text-4xl font-bold tracking-tight">FlowStep</h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">{t.tagline}</p>
            </div>
            <select
              aria-label={t.language}
              className="rounded-lg border border-border bg-white p-2 min-h-11"
              value={state.language}
              disabled={pending}
              onChange={(e) => {
                void send({ type: "language", language: e.target.value === "ja" ? "ja" : "en" });
              }}
            >
              <option value="en">EN</option>
              <option value="ja">日本語</option>
            </select>
          </header>
          <p className="text-xs text-muted-foreground">
            {preview ? t.preview : t.connected} · {t.storageLocation}
          </p>
          {(error || deviceError) && (
            <p
              role="alert"
              className="rounded-lg border border-destructive bg-white p-3 text-destructive"
            >
              {error || deviceError}
            </p>
          )}
          {tab === "home" && (
            <>
              {recent && (
                <Card
                  aria-label={t.lastRun}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-auto">
                    <h2 className="text-sm text-muted-foreground">{t.lastRun}</h2>
                    <p className="break-words text-lg font-semibold">{recent.name}</p>
                  </div>
                  <Button disabled={pending} onClick={() => void start(recent.id)}>
                    {t.runAgain}
                  </Button>
                </Card>
              )}
              {a && (
                <Card className="border-0 bg-[#142d21] text-white">
                  <div className="flex items-center justify-between text-xs tracking-wider text-green-200">
                    <span>
                      {status} · {a.routine.name}
                    </span>
                    <span>
                      {a.index + 1}/{a.routine.steps.length}
                    </span>
                  </div>
                  <div className="my-5 h-1.5 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-green-300"
                      style={{ width: ((a.index + 1) / a.routine.steps.length) * 100 + "%" }}
                    />
                  </div>
                  <h2 className="break-words text-2xl font-semibold">
                    {a.routine.steps[a.index].title}
                  </h2>
                  <p className="my-3 text-4xl font-light tabular-nums">
                    {timer || <span className="text-sm text-green-200">{t.untimed}</span>}
                  </p>
                  {timer === "00:00" && <p className="mb-3 text-green-200">{t.done}</p>}
                  {!preview && timer && (
                    <p className="mb-3 text-xs text-green-200">{t.timerBackground}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="bg-white text-[#142d21]"
                      disabled={pending || a.status === "paused"}
                      onClick={() => {
                        void send({ type: "next", expected: token(a) });
                      }}
                    >
                      {t.next}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={pending}
                      onClick={() => {
                        void send({ type: "togglePause", expected: token(a) });
                      }}
                    >
                      {a.status === "paused" ? t.resume : t.pause}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-green-200"
                      disabled={pending}
                      onClick={() => {
                        if (confirm(t.cancelConfirm))
                          void send({ type: "cancel", expected: token(a) });
                      }}
                    >
                      {t.finish}
                    </Button>
                  </div>
                </Card>
              )}
              {firstRun && previewCard}
              {firstRun && (
                <Card>
                  <h2 className="mb-2 text-lg font-semibold">{t.getStarted}</h2>
                  <p className="mb-4 text-sm text-muted-foreground">{t.empty}</p>
                  <h3 className="mb-2 text-sm font-medium">{t.templates}</h3>
                  {templateButtons}
                </Card>
              )}
              {!firstRun && (
                <Card className="p-3 sm:p-5">
                  <h2 className="mb-2 text-lg font-semibold sm:mb-4">{t.routines}</h2>
                  {groups.length > 0 && (
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="min-w-40 flex-1 text-sm font-medium">
                        {t.filterGroup}
                        <select
                          className={field}
                          value={filter}
                          onChange={(e) => setFilter(e.target.value)}
                        >
                          <option value="">{t.all}</option>
                          {groups.map((group) => (
                            <option key={group} value={"group:" + group}>
                              {group || t.ungrouped}
                            </option>
                          ))}
                        </select>
                      </label>
                      {filter && (
                        <Button variant="outline" onClick={() => setFilter("")}>
                          {t.clearFilter}
                        </Button>
                      )}
                      {selectedGroup && (
                        <Button
                          variant="ghost"
                          className="text-destructive"
                          disabled={pending}
                          onClick={async () => {
                            if (
                              confirm(t.deleteGroupConfirm(selectedGroup)) &&
                              (await send({ type: "deleteGroup", group: selectedGroup }))
                            )
                              setFilter("");
                          }}
                        >
                          {t.deleteGroup}
                        </Button>
                      )}
                    </div>
                  )}
                  <div className="divide-y divide-border">
                    {visible.map((r, index) => (
                      <article
                        key={r.id}
                        ref={returnTo === r.id ? restore : undefined}
                        tabIndex={-1}
                        className="flex flex-wrap items-center gap-2 py-2 sm:py-3"
                      >
                        <div className="flex w-full items-center gap-2">
                          <div className="min-w-0 flex-1 break-words">
                            <h3 className="break-words font-semibold">{r.name}</h3>
                            <p className="break-words text-sm text-primary">
                              {r.group ?? t.ungrouped}
                            </p>
                            {completedIds.has(r.id) && (
                              <p className="text-xs font-semibold text-primary">
                                <span aria-hidden="true">✓</span> {t.completedToday}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground">
                              <span>{routineSummary(r.steps, state.language)}</span> ·{" "}
                              {r.steps
                                .map((s) => s.title)
                                .join(" → ")
                                .slice(0, 80)}
                            </p>
                          </div>
                          <Button
                            className="min-w-20 shrink-0"
                            disabled={pending || !!a}
                            onClick={() => void start(r.id)}
                          >
                            {t.start}
                          </Button>
                        </div>
                        {state.routines.length > 1 && (
                          <div className="flex gap-1">
                            {([-1, 1] as const).map((delta) => (
                              <Button
                                key={delta}
                                variant="outline"
                                className="min-w-11 px-2"
                                aria-label={`${delta === -1 ? t.moveUp : t.moveDown} · ${r.name}`}
                                disabled={
                                  pending ||
                                  !visible[index + delta] ||
                                  !!visible[index + delta].pinned !== !!r.pinned
                                }
                                onClick={() =>
                                  void send({
                                    type: "moveRoutine",
                                    id: r.id,
                                    delta,
                                    withinGroup: !!filter,
                                  })
                                }
                              >
                                {delta === -1 ? "↑" : "↓"}
                              </Button>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1 max-sm:[&>button]:px-2 max-sm:[&>button]:min-w-11">
                          <Button
                            variant={r.pinned ? "outline" : "ghost"}
                            className="px-2"
                            disabled={pending}
                            onClick={() =>
                              void send({ type: "setPinned", id: r.id, pinned: !r.pinned })
                            }
                          >
                            {r.pinned ? t.unpin : t.pin}
                          </Button>
                          <RoutineActions
                            routine={r}
                            t={t}
                            pending={pending}
                            atLimit={atRoutineLimit}
                            active={a?.routine.id === r.id}
                            onDraft={beginDraft}
                            onDelete={async () => {
                              if (
                                (await send({ type: "delete", id: r.id })) &&
                                visible.length === 1
                              )
                                setFilter("");
                            }}
                          />
                        </div>
                      </article>
                    ))}
                  </div>
                </Card>
              )}
              {!firstRun && templatesCard}
              {!firstRun && previewCard}
            </>
          )}
          {tab === "historyTab" && (
            <Card>
              <h2 className="mb-3 text-lg font-semibold">{t.history}</h2>
              {state.history.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.noHistory}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {state.history.slice(0, 10).map((h) => (
                    <li className="flex justify-between gap-2 py-2 text-sm" key={h.id}>
                      <span>
                        {h.name} · {t[h.outcome]}
                      </span>
                      <time>{new Date(h.finishedAt).toLocaleString(state.language)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          {tab === "settings" && (
            <Card>
              <h2 className="mb-3 text-lg font-semibold">{t.settings}</h2>
              <p className="mb-4 text-sm text-muted-foreground">{t.info}</p>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() => {
                  if (confirm(t.clearConfirm)) {
                    void send({ type: "clear" }).then((ok) => {
                      if (ok) {
                        setFilter("");
                        setDraft(null);
                        setInitialDraft(null);
                        setTemplatePreview(null);
                      }
                    });
                  }
                }}
              >
                {t.clear}
              </Button>
              <Help language={state.language} />
            </Card>
          )}
        </div>
      </main>
      {tab === "home" && (
        <div className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-end gap-3 border-t border-border bg-card px-4 py-2">
          {atRoutineLimit && (
            <p id="routine-limit" role="status" className="text-sm text-muted-foreground">
              {t.routineLimit}
            </p>
          )}
          <Button
            className="shrink-0"
            disabled={pending || atRoutineLimit}
            aria-describedby={atRoutineLimit ? "routine-limit" : undefined}
            onClick={() => beginDraft(blank())}
          >
            {t.add}
          </Button>
        </div>
      )}
      <Tabs tab={tab} onSelect={setTab} t={t} />
      <Toast toast={toast} />
    </div>
  );
}
