import {
  CreateStartUpPageContainer,
  RebuildPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
} from "@evenrealities/even_hub_sdk";
import type { Controller } from "../application/controller";
import { newId, type Language, type Snapshot } from "../domain/model";
import { remaining, token, type Command } from "../domain/transition";
import { glassesInput } from "./glasses-input";
import { onForegroundRecovery } from "./lifecycle";
import { KEY, type Driver } from "./storage";

export type Bridge = Awaited<ReturnType<typeof waitForEvenAppBridge>>;
export const evenDriver = (bridge: Bridge): Driver => ({
  read: () => bridge.getLocalStorage(KEY),
  write: async (raw) => {
    if (!(await bridge.setLocalStorage(KEY, raw))) throw new Error("SDK rejected save");
  },
});

const shorten = (text: string, length = 28) => {
  const chars = Array.from(text);
  return chars.length > length ? chars.slice(0, length - 1).join("") + "…" : text;
};

export function formatRemaining(ms: number | null) {
  if (ms === null) return "";
  const s = Math.ceil(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

export const G2_COMPLETION_MS = 2000;

// The page is 576×288 with 8px padding: about nine 28px lines across 560px.
// Widths are estimated from the simulator framebuffer (17.7px per full-width
// glyph, ~8.2px per half-width glyph) so a line stays inside the container.
export const G2_LINE_UNITS = 54;
const combiningMark = /^\p{M}+$/u;
const isGraphemeJoiner = (char: string) => {
  const code = char.codePointAt(0);
  return code === 0x200d || code === 0xfe0e || code === 0xfe0f;
};

// Keep combining marks and joined emoji sequences with their base character.
function graphemes(text: string): string[] {
  const clusters: string[] = [];
  for (const char of Array.from(text)) {
    const last = clusters[clusters.length - 1];
    if (
      last !== undefined &&
      (combiningMark.test(char) || isGraphemeJoiner(char) || last.endsWith("\u200d"))
    ) {
      clusters[clusters.length - 1] = last + char;
    } else {
      clusters.push(char);
    }
  }
  return clusters;
}

export function g2TextUnits(text: string): number {
  return graphemes(text).reduce((units, cluster) => {
    if (combiningMark.test(cluster)) return units;
    const char = Array.from(cluster)[0] ?? "";
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x2e80) return units + 2.2;
    if (char === " ") return units + 0.6;
    if ((char >= "A" && char <= "Z") || (char >= "0" && char <= "9")) return units + 1.3;
    return units + 1;
  }, 0);
}

const isSpace = (cluster: string) => /^\s+$/.test(cluster);

// Fit a routine name into the units left on a line after the fixed parts.
// The progress indicator and timer are never elided.
function elideToUnits(text: string, maxUnits: number): string {
  const tenths = (units: number) => Math.round(units * 10);
  if (tenths(g2TextUnits(text)) <= tenths(maxUnits)) return text;
  const ellipsis = "…";
  const limit = tenths(maxUnits) - tenths(g2TextUnits(ellipsis));
  if (limit < 0) return "";
  const kept: string[] = [];
  let used = 0;
  for (const cluster of graphemes(text)) {
    const width = tenths(g2TextUnits(cluster));
    if (used + width > limit) break;
    kept.push(cluster);
    used += width;
  }
  while (kept.length && isSpace(kept[kept.length - 1])) kept.pop();
  return kept.join("") + ellipsis;
}

// Break on spaces for Latin text and between graphemes for Japanese. The last
// line ends with an ellipsis rather than letting the renderer clip it.
function stepTitleLines(title: string, count = 2): string[] {
  const lines: string[] = [];
  let rest = graphemes(title.trim());
  const cjk = rest.some((cluster) => (cluster.codePointAt(0) ?? 0) >= 0x2e80);
  while (rest.length && lines.length < count) {
    let headCount = 0;
    let units = 0;
    for (const cluster of rest) {
      const width = g2TextUnits(cluster);
      if (headCount > 0 && units + width > G2_LINE_UNITS) break;
      units += width;
      headCount++;
    }
    if (headCount >= rest.length) {
      lines.push(rest.join(""));
      rest = [];
      break;
    }
    let breakAt = headCount;
    if (!cjk) {
      for (let i = headCount - 1; i > 0; i--) {
        if (isSpace(rest[i])) {
          breakAt = i;
          break;
        }
      }
    }
    const head = rest.slice(0, breakAt);
    while (head.length && isSpace(head[head.length - 1])) head.pop();
    lines.push(head.join(""));
    rest = rest.slice(breakAt);
    while (rest.length && isSpace(rest[0])) rest.shift();
  }
  if (rest.length) {
    const last = graphemes(lines[count - 1] ?? "");
    while (last.length && g2TextUnits(last.join("") + "…") > G2_LINE_UNITS) last.pop();
    while (last.length && isSpace(last[last.length - 1])) last.pop();
    lines[count - 1] = last.join("") + "…";
  }
  return lines;
}

export function glassesCompletionText(language: Language, routineName: string): string {
  return [
    "FLOWSTEP",
    "",
    stepTitleLines(routineName, 1)[0] ?? "",
    "",
    language === "ja" ? "完了" : "Completed",
  ].join("\n");
}

export function glassesText(s: Snapshot, selected: number, now: number): string {
  const ja = s.language === "ja";
  const a = s.active;
  if (a) {
    // The current action owns the first two lines and never moves. Progress
    // and routine name share a line; the remaining time stays on its own line
    // so timer updates and the time-up message never reflow it. The name is
    // elided to fit so the current position and total stay visible.
    const paused = a.status === "paused";
    const title = stepTitleLines(a.routine.steps[a.index].title);
    const time = formatRemaining(remaining(a, now));
    const timer =
      time === ""
        ? ""
        : time === "00:00"
          ? `${time}   ·   ${ja ? "時間です" : "Time is up"}`
          : time;
    const progress = `${a.index + 1}/${a.routine.steps.length}`;
    const separator = "   ·   ";
    const name = elideToUnits(
      a.routine.name,
      G2_LINE_UNITS - g2TextUnits(progress) - g2TextUnits(separator),
    );
    const meta = [progress, name].filter(Boolean).join(separator);
    return [
      title[0] ?? "",
      title[1] ?? "",
      "",
      meta,
      timer,
      "",
      paused
        ? ja
          ? "中断中 · タップで再開"
          : "Paused · Tap to resume"
        : ja
          ? "タップで完了"
          : "Tap to complete",
      // Show only what scrolling down does in the current state.
      paused
        ? ja
          ? "下へスクロール：再開"
          : "Scroll down: resume"
        : ja
          ? "下へスクロール：中断"
          : "Scroll down: pause",
    ].join("\n");
  }
  const routine = s.routines[selected];
  return [
    "FLOWSTEP",
    "",
    routine ? shorten(routine.name) : ja ? "スマホで手順を追加" : "Add a routine on your phone",
    routine
      ? selected +
        1 +
        "/" +
        s.routines.length +
        "   ·   " +
        routine.steps.length +
        (ja ? " ステップ" : " steps")
      : "",
    "",
    routine ? (ja ? "タップで開始" : "Tap to start") : "",
    routine ? (ja ? "スクロールで選択" : "Scroll to select") : "",
  ].join("\n");
}

export async function attachGlasses(
  bridge: Bridge,
  controller: Controller,
  report: (error: string) => void,
) {
  let displayed = controller.getSnapshot();
  let selectedId = displayed.routines[0]?.id;
  let displayedSelection = 0;
  let shown = "";
  let knownHistoryId = displayed.history[0]?.id;
  let completion: { routineName: string; until: number } | null = null;
  let completionTimer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let dirty = false;
  let closed = false;
  let lastTap = -Infinity;
  let commandPending = false;
  let exitRequested = false;
  let exitInFlight = false;
  let exitFailed = false;
  let forceRefresh = false;
  let needsRebuild = false;
  let displayHealthy = true;
  let retryAt = 0;
  let slowSend: ReturnType<typeof setTimeout> | undefined;
  const trace = (operation: string, ok: boolean) => {
    if (import.meta.env.DEV && !import.meta.env.TEST)
      console.debug("[FlowStep] " + operation + " result=" + ok);
  };
  const page = (content: string) => ({
    containerTotalNum: 1,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: "flow",
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        paddingLength: 8,
        borderWidth: 0,
        content,
        isEventCapture: 1,
      }),
    ],
  });
  shown = glassesText(displayed, displayedSelection, Date.now());
  if (
    (await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page(shown)))) !== 0
  ) {
    throw new Error("G2 startup failed; reopen FlowStep");
  }
  const connectionError = () =>
    controller.getSnapshot().language === "ja"
      ? "G2との通信が中断しました。復帰しない場合はFlowStepを開き直してください。"
      : "G2 connection interrupted. Reopen FlowStep if it does not recover.";
  const clearCompletion = () => {
    completion = null;
    if (completionTimer !== undefined) {
      clearTimeout(completionTimer);
      completionTimer = undefined;
    }
  };
  const startCompletion = (routineName: string) => {
    clearCompletion();
    const active = { routineName, until: Date.now() + G2_COMPLETION_MS };
    completion = active;
    completionTimer = setTimeout(() => {
      if (closed || completion !== active) return;
      completion = null;
      completionTimer = undefined;
      void render();
    }, G2_COMPLETION_MS);
  };

  // There is only one transport writer. A slow tick must not consume a tap on
  // the same displayed step, but a new step/selection must be displayed first.
  const render = async (force = false) => {
    if (closed) return;
    forceRefresh ||= force;
    dirty = true;
    if (busy || (needsRebuild && !forceRefresh && !exitRequested && Date.now() < retryAt)) return;
    busy = true;
    try {
      do {
        dirty = false;
        if (exitRequested) {
          if (commandPending) return;
          exitRequested = false;
          // This is the root page, so the platform's confirmation is mandatory.
          exitInFlight = true;
          try {
            const accepted = await bridge.shutDownPageContainer(1);
            trace("shutDownPageContainer(1)", accepted);
            if (closed) return;
            // An acknowledgement alone does not establish that the page closed.
            if (!accepted) throw new Error("Exit request refused");
            if (exitFailed && displayHealthy) report("");
            exitFailed = false;
          } catch {
            if (closed) return;
            exitFailed = true;
            report(
              controller.getSnapshot().language === "ja"
                ? "終了をリクエストできませんでした。もう一度ダブルタップしてください。"
                : "Could not request exit confirmation. Double-tap to retry.",
            );
          } finally {
            exitInFlight = false;
          }
          return;
        }
        const refresh = forceRefresh;
        forceRefresh = false;
        const state = controller.getSnapshot();
        const now = Date.now();
        const latest = state.history[0];
        if (latest?.id !== knownHistoryId) {
          knownHistoryId = latest?.id;
          clearCompletion();
          if (latest?.outcome === "completed" && !state.active) {
            startCompletion(latest.name);
          }
        }
        if (state.active || (completion && completion.until <= now)) clearCompletion();
        const position = state.routines.findIndex((r) => r.id === selectedId);
        const index =
          position >= 0
            ? position
            : Math.max(0, Math.min(displayedSelection, state.routines.length - 1));
        selectedId = state.routines[index]?.id;
        const content =
          !state.active && completion
            ? glassesCompletionText(state.language, completion.routineName)
            : glassesText(state, index, now);
        if (content !== shown || refresh || needsRebuild) {
          slowSend = setTimeout(() => {
            if (!closed) {
              displayHealthy = false;
              report(connectionError());
            }
          }, 8000);
          try {
            // The layout is fixed. In-place text updates preserve the capture
            // container; rebuild only after an explicit transport failure.
            const ok = needsRebuild
              ? await bridge.rebuildPageContainer(new RebuildPageContainer(page(content)))
              : await bridge.textContainerUpgrade(
                  new TextContainerUpgrade({
                    containerID: 1,
                    containerName: "flow",
                    content,
                  }),
                );
            if (!ok) {
              trace(needsRebuild ? "rebuildPageContainer" : "textContainerUpgrade", ok);
              throw new Error("G2 display update failed");
            }
          } finally {
            clearTimeout(slowSend);
          }
          if (closed) return;
          shown = content;
          needsRebuild = false;
          if (!displayHealthy) report("");
          displayHealthy = true;
        }
        displayed = state;
        displayedSelection = index;
      } while (dirty && !closed);
    } catch {
      if (closed) return;
      displayHealthy = false;
      needsRebuild = true;
      retryAt = Date.now() + 5000;
      report(connectionError());
    } finally {
      busy = false;
    }
  };

  const unsubscribeState = controller.subscribe(() => {
    void render();
  });
  const handleEvent: Parameters<Bridge["onEvenHubEvent"]>[0] = (event) => {
    if (closed) return;
    const input = glassesInput(event);
    if (input === "closed") {
      detach();
      return;
    }
    if (input === "refresh") {
      void render(true);
      return;
    }
    if (input === "exit") {
      if (exitInFlight) return;
      exitRequested = true;
      void render();
      return;
    }
    if (!input || commandPending || exitRequested || exitInFlight) return;
    if (!displayHealthy) {
      void render(true);
      return;
    }
    if (completion) {
      // Keep the confirmation visible and absorb repeated taps so a burst
      // cannot select or start a routine when the selection screen returns.
      if (input === "tap") lastTap = Date.now();
      return;
    }
    if (
      displayed !== controller.getSnapshot() ||
      selectedId !== displayed.routines[displayedSelection]?.id
    )
      return;
    const a = displayed.active;
    let command: Command | undefined;
    if (input === "up" || input === "down") {
      if (!a) {
        const index = Math.max(
          0,
          Math.min(displayed.routines.length - 1, displayedSelection + (input === "up" ? -1 : 1)),
        );
        selectedId = displayed.routines[index]?.id;
        void render();
      } else if (input === "down") {
        command = { type: "togglePause", expected: token(a) };
      }
    } else if (input === "tap") {
      const now = Date.now();
      if (now - lastTap < 450) return;
      lastTap = now;
      if (a) command = { type: a.status === "paused" ? "togglePause" : "next", expected: token(a) };
      else {
        const routine = displayed.routines[displayedSelection];
        if (routine) command = { type: "start", routineId: routine.id, sessionId: newId() };
      }
    }
    if (command) {
      commandPending = true;
      void controller
        .dispatch(command)
        .catch(() => report("Action could not be saved"))
        .finally(() => {
          commandPending = false;
          void render();
        });
    }
  };
  // The phone's document can be hidden while the glasses are still in use.
  // Keep updating if the host allows execution. When it suspends JavaScript,
  // recompute from the persisted deadline at the next tick/recovery event.
  const interval = setInterval(() => {
    void render();
  }, 1000);
  const unsubscribeRecovery = onForegroundRecovery(() => {
    void render(true);
  });
  let unsubscribeEvents: (() => void) | undefined;
  function detach() {
    if (closed) return;
    closed = true;
    clearInterval(interval);
    clearTimeout(slowSend);
    clearCompletion();
    unsubscribeRecovery();
    unsubscribeState();
    unsubscribeEvents?.();
  }
  try {
    unsubscribeEvents = bridge.onEvenHubEvent(handleEvent);
    if (closed) unsubscribeEvents();
  } catch (error) {
    detach();
    throw error;
  }
  return detach;
}
