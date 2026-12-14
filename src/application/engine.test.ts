import { describe, expect, it } from "vite-plus/test";
import { Layer, ManagedRuntime, SubscriptionRef } from "effect";
import { Engine, engineLayer } from "./engine";
import { memoryDriver, storageLayer, type Driver } from "../infrastructure/storage";
import { token } from "../domain/transition";
import type { Routine } from "../domain/model";

const routine: Routine = {
  id: "r1",
  name: "Test routine",
  steps: [
    { id: "s1", title: "First", seconds: 60 },
    { id: "s2", title: "Second", seconds: null },
  ],
};
const setup = (driver: Driver) =>
  ManagedRuntime.make(engineLayer.pipe(Layer.provide(storageLayer(driver))));

describe("Effect engine persistence", () => {
  it("restores the exact session with the same driver", async () => {
    const driver = memoryDriver();
    const one = setup(driver);
    let saved;
    try {
      const engine = await one.runPromise(Engine);
      await one.runPromise(engine.dispatch({ type: "save", routine }));
      await one.runPromise(
        engine.dispatch({ type: "start", routineId: routine.id, sessionId: "a1" }),
      );
      saved = await one.runPromise(SubscriptionRef.get(engine.state));
    } finally {
      await one.dispose();
    }
    const two = setup(driver);
    try {
      const engine = await two.runPromise(Engine);
      expect(await two.runPromise(SubscriptionRef.get(engine.state))).toEqual(saved);
      await two.runPromise(engine.dispatch({ type: "clear" }));
      expect(await driver.read()).toBe("");
    } finally {
      await two.dispose();
    }
  });

  it("does not publish state when a storage write fails", async () => {
    const driver: Driver = {
      read: async () => "",
      write: async () => {
        throw new Error("disk failure");
      },
    };
    const runtime = setup(driver);
    try {
      const engine = await runtime.runPromise(Engine);
      const before = await runtime.runPromise(SubscriptionRef.get(engine.state));
      await expect(
        runtime.runPromise(engine.dispatch({ type: "save", routine })),
      ).rejects.toBeDefined();
      expect(await runtime.runPromise(SubscriptionRef.get(engine.state))).toEqual(before);
    } finally {
      await runtime.dispose();
    }
  });

  it("serializes concurrent phone and glasses commands", async () => {
    const runtime = setup(memoryDriver());
    try {
      const engine = await runtime.runPromise(Engine);
      await runtime.runPromise(engine.dispatch({ type: "save", routine }));
      await runtime.runPromise(
        engine.dispatch({ type: "start", routineId: routine.id, sessionId: "a1" }),
      );
      const before = await runtime.runPromise(SubscriptionRef.get(engine.state));
      const cmd = { type: "next" as const, expected: token(before.active!) };
      await Promise.all([
        runtime.runPromise(engine.dispatch(cmd)),
        runtime.runPromise(engine.dispatch(cmd)),
      ]);
      const after = await runtime.runPromise(SubscriptionRef.get(engine.state));
      expect(after.active!.index).toBe(1);
      expect(after.history).toHaveLength(0);
    } finally {
      await runtime.dispose();
    }
  });

  it("does not overwrite corrupt storage", async () => {
    const driver = memoryDriver("invalid json");
    const runtime = setup(driver);
    try {
      await expect(runtime.runPromise(Engine)).rejects.toBeDefined();
      expect(await driver.read()).toBe("invalid json");
    } finally {
      await runtime.dispose();
    }
  });
});
