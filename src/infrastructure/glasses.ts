import {
  CreateStartUpPageContainer,
  OsEventTypeList,
  RebuildPageContainer,
  TextContainerProperty,
  waitForEvenAppBridge,
} from "@evenrealities/even_hub_sdk";
import type { Controller } from "../application/controller";
import { newId, type Snapshot } from "../domain/model";
import { remaining, token, type Command } from "../domain/transition";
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

export function glassesText(s: Snapshot, selected: number, now: number): string {
  const ja = s.language === "ja";
  const a = s.active;
  if (a) {
    const time = formatRemaining(remaining(a, now));
    return [
      "FLOWSTEP   " + (a.index + 1) + "/" + a.routine.steps.length,
      shorten(a.routine.name, 24),
      "",
      a.routine.steps[a.index].title,
      time ? time + (time === "00:00" ? (ja ? "  時間です" : "  Time is up") : "") : "",
      "",
      a.status === "paused"
        ? ja
          ? "中断中 · タップで再開"
          : "Paused · Tap to resume"
        : ja
          ? "タップで完了"
          : "Tap to complete",
      ja ? "下へスクロール：中断 / 再開" : "Scroll down: pause / resume",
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
  let selection = 0;
  let displayed = controller.getSnapshot();
  let displayedSelection = 0;
  let shown = "";
  let busy = false;
  let dirty = false;
  let closed = false;
  let lastTap = 0;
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
  shown = glassesText(displayed, selection, Date.now());
  if (
    (await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page(shown)))) !== 0
  ) {
    throw new Error("G2 startup failed; reopen FlowStep");
  }
  const render = async () => {
    if (closed) return;
    if (busy) {
      dirty = true;
      return;
    }
    busy = true;
    try {
      do {
        dirty = false;
        const state = controller.getSnapshot();
        selection = Math.max(0, Math.min(selection, state.routines.length - 1));
        const index = selection;
        const content = glassesText(state, index, Date.now());
        if (content !== shown) {
          if (!(await bridge.rebuildPageContainer(new RebuildPageContainer(page(content))))) {
            report("G2 display update failed");
            return;
          }
          shown = content;
        }
        displayed = state;
        displayedSelection = index;
      } while (dirty && !closed);
    } catch {
      report("G2 connection interrupted");
    } finally {
      busy = false;
    }
  };
  const unsubscribeState = controller.subscribe(() => {
    void render();
  });
  let commandPending = false;
  const unsubscribeEvents = bridge.onEvenHubEvent((event) => {
    const textEvent = event.textEvent;
    const kind = textEvent?.eventType ?? event.sysEvent?.eventType;
    if (kind === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
      void render();
      return;
    }
    if (!textEvent && kind === undefined) return;
    if (busy || commandPending || closed) return;
    const a = displayed.active;
    let command: Command | undefined;
    if (kind === OsEventTypeList.SCROLL_TOP_EVENT || kind === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
      if (!a) {
        selection = Math.max(
          0,
          Math.min(
            displayed.routines.length - 1,
            displayedSelection + (kind === OsEventTypeList.SCROLL_TOP_EVENT ? -1 : 1),
          ),
        );
        void render();
      } else if (kind === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
        command = { type: "togglePause", expected: token(a) };
      }
    } else if (kind === OsEventTypeList.CLICK_EVENT || (textEvent && kind === undefined)) {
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
  });
  const interval = setInterval(() => {
    if (document.visibilityState !== "hidden") void render();
  }, 1000);
  const onVisible = () => {
    if (document.visibilityState === "visible") void render();
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    closed = true;
    clearInterval(interval);
    document.removeEventListener("visibilitychange", onVisible);
    unsubscribeState();
    unsubscribeEvents();
  };
}
