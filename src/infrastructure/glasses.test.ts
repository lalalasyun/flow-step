import { OsEventTypeList, type TextContainerUpgrade } from "@evenrealities/even_hub_sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Controller } from "../application/controller";
import { emptySnapshot, type Routine } from "../domain/model";
import { transition, type Command } from "../domain/transition";
import { attachGlasses, type Bridge } from "./glasses";

const routine: Routine = {
  id: "r1",
  name: "Morning",
  steps: [
    { id: "s1", title: "Focus", seconds: 60 },
    { id: "s2", title: "Finish", seconds: null },
  ],
};

type EventHandler = Parameters<Bridge["onEvenHubEvent"]>[0];

async function harness(active: boolean) {
  let snapshot = transition(emptySnapshot("en"), { type: "save", routine }, Date.now());
  if (active)
    snapshot = transition(
      snapshot,
      { type: "start", routineId: routine.id, sessionId: "a1" },
      Date.now(),
    );
  const listeners = new Set<() => void>();
  const controller: Controller = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch: vi.fn(async (command: Command) => {
      snapshot = transition(snapshot, command, Date.now());
      for (const listener of listeners) listener();
    }),
    dispose: async () => {},
  };
  let handler: EventHandler | undefined;
  const sdk = {
    createStartUpPageContainer: vi.fn(async () => 0),
    textContainerUpgrade: vi.fn(async (_update: TextContainerUpgrade) => true),
    rebuildPageContainer: vi.fn(async () => true),
    shutDownPageContainer: vi.fn(async (_mode: number) => true),
    onEvenHubEvent: (callback: EventHandler) => {
      handler = callback;
      return () => {
        handler = undefined;
      };
    },
  };
  const report = vi.fn();
  const detach = await attachGlasses(sdk as unknown as Bridge, controller, report);
  return {
    controller,
    sdk,
    report,
    detach,
    emit: (event: unknown) => handler?.(event as Parameters<EventHandler>[0]),
    lastText: () => sdk.textContainerUpgrade.mock.lastCall?.[0].content,
  };
}

describe("glasses runtime regression", () => {
  let doc: EventTarget & { visibilityState: string };
  let win: EventTarget;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10000);
    doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    win = new EventTarget();
    vi.stubGlobal("document", doc);
    vi.stubGlobal("window", win);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("starts from an R1 system click even when eventType is omitted", async () => {
    const h = await harness(false);
    try {
      h.emit({ sysEvent: { eventSource: 2 } });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.routine.id).toBe("r1");
      expect(h.lastText()).toContain("Focus");
      expect(h.sdk.createStartUpPageContainer).toHaveBeenCalledTimes(1);
      expect(h.sdk.rebuildPageContainer).not.toHaveBeenCalled();
    } finally {
      h.detach();
    }
  });

  it("updates a hidden WebView and catches up from a deadline on foreground", async () => {
    const h = await harness(true);
    try {
      doc.visibilityState = "hidden";
      doc.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(1000);
      expect(h.lastText()).toContain("00:59");
      vi.setSystemTime(90000);
      h.emit({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_EXIT_EVENT } });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.lastText()).toContain("00:00");
      expect(h.controller.getSnapshot().active?.index).toBe(0);
      const sends = h.sdk.textContainerUpgrade.mock.calls.length;
      doc.visibilityState = "visible";
      doc.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
      expect(h.sdk.textContainerUpgrade).toHaveBeenCalledTimes(sends + 1);
      expect(h.sdk.createStartUpPageContainer).toHaveBeenCalledTimes(1);
    } finally {
      h.detach();
    }
  });

  it("does not drop a single tap during a pending timer-only text update", async () => {
    const h = await harness(true);
    let finishTick: (ok: boolean) => void = () => {};
    try {
      h.sdk.textContainerUpgrade.mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            finishTick = resolve;
          }),
      );
      await vi.advanceTimersByTimeAsync(1000);
      expect(h.sdk.textContainerUpgrade).toHaveBeenCalledTimes(1);
      h.emit({ sysEvent: { eventSource: 2 } });
      h.emit({ sysEvent: { eventSource: 2 } });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.index).toBe(1);
      expect(h.sdk.textContainerUpgrade).toHaveBeenCalledTimes(1);
      finishTick(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(h.lastText()).toContain("Finish");
      expect(h.controller.getSnapshot().history).toHaveLength(0);
    } finally {
      finishTick(true);
      h.detach();
    }
  });

  it("recovers a failed display without restarting or changing the session", async () => {
    const h = await harness(true);
    try {
      h.sdk.textContainerUpgrade.mockResolvedValueOnce(false);
      await vi.advanceTimersByTimeAsync(1000);
      expect(h.report).toHaveBeenCalledWith(expect.stringContaining("interrupted"));
      win.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(0);
      expect(h.sdk.rebuildPageContainer).toHaveBeenCalledTimes(1);
      expect(h.report).toHaveBeenLastCalledWith("");
      expect(h.sdk.createStartUpPageContainer).toHaveBeenCalledTimes(1);
      expect(h.controller.getSnapshot().active?.index).toBe(0);
      h.emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.sdk.shutDownPageContainer).toHaveBeenCalledWith(1);
      expect(h.controller.getSnapshot().active?.id).toBe("a1");
    } finally {
      h.detach();
    }
  });
});
