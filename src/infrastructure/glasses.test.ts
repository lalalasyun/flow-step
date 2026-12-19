import { OsEventTypeList, type TextContainerUpgrade } from "@evenrealities/even_hub_sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Controller } from "../application/controller";
import { emptySnapshot, type Routine } from "../domain/model";
import { transition, type Command } from "../domain/transition";
import { attachGlasses, G2_COMPLETION_MS, type Bridge } from "./glasses";

const routine: Routine = {
  id: "r1",
  name: "Morning",
  steps: [
    { id: "s1", title: "Focus", seconds: 60 },
    { id: "s2", title: "Finish", seconds: null },
  ],
};

type EventHandler = Parameters<Bridge["onEvenHubEvent"]>[0];

async function harness(active: boolean, language: "en" | "ja" = "en", name = "Morning") {
  const saved = { ...routine, name };
  let snapshot = transition(emptySnapshot(language), { type: "save", routine: saved }, Date.now());
  if (active)
    snapshot = transition(
      snapshot,
      { type: "start", routineId: routine.id, sessionId: "a1" },
      Date.now(),
    );
  const listeners = new Set<() => void>();
  const dispatch = vi.fn(async (command: Command) => {
    snapshot = transition(snapshot, command, Date.now());
    for (const listener of listeners) listener();
  });
  const controller: Controller = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch,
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
    dispatch,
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

  it("keeps the scrolled target when the phone reorders during a display update", async () => {
    const h = await harness(false);
    try {
      await h.controller.dispatch({
        type: "save",
        routine: { ...routine, id: "r2", name: "Work" },
      });
      h.emit({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } });
      const moved = h.controller.dispatch({ type: "moveRoutine", id: "r1", delta: 1 });
      h.emit({ sysEvent: {} });
      expect(h.controller.getSnapshot().active).toBeNull();
      await moved;
      await vi.advanceTimersByTimeAsync(0);
      expect(h.lastText()).toContain("Work");
      expect(h.lastText()).toContain("1/2");
      h.emit({ sysEvent: {} });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.routine.id).toBe("r2");
    } finally {
      h.detach();
    }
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

  it("waits for a tap after 00:00 and then completes the step", async () => {
    const h = await harness(true);
    try {
      await vi.advanceTimersByTimeAsync(60000);
      expect(h.lastText()).toContain("00:00   ·   Time is up");
      expect(h.lastText()).toContain("Tap to complete");
      await vi.advanceTimersByTimeAsync(5000);
      expect(h.controller.getSnapshot().active?.index).toBe(0);
      expect(h.controller.getSnapshot().history).toHaveLength(0);
      h.emit({ sysEvent: { eventSource: 2 } });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.index).toBe(1);
      expect(h.lastText()).toContain("Finish");
      expect(h.lastText()).not.toContain("Time is up");
      expect(h.lastText()).toContain("Tap to complete");
    } finally {
      h.detach();
    }
  });

  it.each(["false", "reject"])(
    "allows retry after shutdown returns %s without rebuilding",
    async (result) => {
      const h = await harness(false);
      try {
        const exit = { sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } };
        if (result === "false") h.sdk.shutDownPageContainer.mockResolvedValueOnce(false);
        else h.sdk.shutDownPageContainer.mockRejectedValueOnce(new Error("transport"));
        h.emit(exit);
        h.emit(exit);
        await vi.advanceTimersByTimeAsync(6000);
        expect(h.sdk.shutDownPageContainer).toHaveBeenCalledTimes(1);
        expect(h.report).toHaveBeenCalledWith(expect.stringContaining("Double-tap"));
        expect(h.sdk.rebuildPageContainer).not.toHaveBeenCalled();
        h.emit(exit);
        await vi.advanceTimersByTimeAsync(0);
        expect(h.sdk.shutDownPageContainer.mock.calls).toEqual([[1], [1]]);
        expect(h.report).toHaveBeenLastCalledWith("");
        // The host may cancel the dialog without closing the page.
        h.emit({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT } });
        await vi.advanceTimersByTimeAsync(0);
        expect(h.controller.getSnapshot().active?.routine.id).toBe("r1");
      } finally {
        h.detach();
      }
    },
  );

  it.each([OsEventTypeList.SYSTEM_EXIT_EVENT, OsEventTypeList.ABNORMAL_EXIT_EVENT])(
    "stops sending on host exit %i even during a pending request",
    async (eventType) => {
      const h = await harness(true);
      let finishExit!: (accepted: boolean) => void;
      const pending = new Promise<boolean>((resolve) => {
        finishExit = resolve;
      });
      try {
        h.sdk.shutDownPageContainer.mockReturnValueOnce(pending);
        h.emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } });
        expect(h.sdk.shutDownPageContainer).toHaveBeenCalledWith(1);
        h.emit({ sysEvent: { eventType } });
        finishExit(false);
        await vi.advanceTimersByTimeAsync(0);
        win.dispatchEvent(new Event("focus"));
        h.emit({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT } });
        await vi.advanceTimersByTimeAsync(10000);
        expect(h.sdk.textContainerUpgrade).not.toHaveBeenCalled();
        expect(h.sdk.rebuildPageContainer).not.toHaveBeenCalled();
        expect(h.report).not.toHaveBeenCalled();
        expect(h.controller.getSnapshot().active?.id).toBe("a1");
        expect(h.controller.dispatch).not.toHaveBeenCalled();
      } finally {
        h.detach();
      }
    },
  );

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

  it.each([
    ["en", "Morning", "Completed"],
    ["ja", "朝の準備", "完了"],
  ] as const)(
    "shows the routine name and completion briefly after the final step is saved (%s)",
    async (language, name, label) => {
      const h = await harness(true, language, name);
      try {
        h.emit({ sysEvent: {} });
        await vi.advanceTimersByTimeAsync(0);
        expect(h.controller.getSnapshot().active?.index).toBe(1);
        await vi.advanceTimersByTimeAsync(500);
        h.emit({ sysEvent: {} });
        await vi.advanceTimersByTimeAsync(0);
        expect(h.controller.getSnapshot().active).toBeNull();
        expect(h.lastText()).toContain(name);
        expect(h.lastText()).toContain(label);
        expect(h.lastText()).not.toMatch(/Tap to start|タップで開始/);

        // A tap during the confirmation neither dismisses it nor starts a routine.
        const dispatches = h.dispatch.mock.calls.length;
        h.emit({ sysEvent: {} });
        await vi.advanceTimersByTimeAsync(100);
        expect(h.dispatch).toHaveBeenCalledTimes(dispatches);
        expect(h.lastText()).toContain(label);

        await vi.advanceTimersByTimeAsync(G2_COMPLETION_MS);
        expect(h.lastText()).toMatch(/Tap to start|タップで開始/);
        expect(h.lastText()).not.toContain(label);
      } finally {
        h.detach();
      }
    },
  );

  it.each(["en", "ja"] as const)(
    "returns to selection without showing completion when a session is cancelled (%s)",
    async (language) => {
      const h = await harness(true, language, language === "ja" ? "朝の準備" : "Morning");
      try {
        const a = h.controller.getSnapshot().active!;
        await h.controller.dispatch({
          type: "cancel",
          expected: { id: a.id, revision: a.revision },
        });
        await vi.advanceTimersByTimeAsync(0);
        expect(h.controller.getSnapshot().active).toBeNull();
        expect(h.lastText()).toMatch(/Tap to start|タップで開始/);
        for (const [update] of h.sdk.textContainerUpgrade.mock.calls)
          expect(update.content).not.toMatch(/Completed|完了/);
      } finally {
        h.detach();
      }
    },
  );

  it("does not show completion when the final save fails, and accepts a retry", async () => {
    const h = await harness(true);
    try {
      h.emit({ sysEvent: {} });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.index).toBe(1);
      await vi.advanceTimersByTimeAsync(500);
      h.dispatch.mockRejectedValueOnce(new Error("SDK rejected save"));
      h.emit({ sysEvent: {} });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active?.index).toBe(1);
      expect(h.report).toHaveBeenCalledWith("Action could not be saved");
      expect(h.lastText()).toContain("Finish");
      for (const [update] of h.sdk.textContainerUpgrade.mock.calls)
        expect(update.content).not.toMatch(/Completed|完了/);

      // A repeated tap before the debounce expires does not dispatch again.
      h.emit({ sysEvent: {} });
      await vi.advanceTimersByTimeAsync(100);
      expect(h.dispatch).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(400);
      h.emit({ sysEvent: {} });
      await vi.advanceTimersByTimeAsync(0);
      expect(h.controller.getSnapshot().active).toBeNull();
      expect(h.lastText()).toContain("Completed");
    } finally {
      h.detach();
    }
  });
});
