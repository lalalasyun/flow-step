import { Effect, Fiber, Layer, ManagedRuntime, Stream, SubscriptionRef } from "effect";
import type { Snapshot } from "../domain/model";
import type { Command } from "../domain/transition";
import { storageLayer, type Driver } from "../infrastructure/storage";
import { Engine, engineLayer } from "./engine";

export async function createController(driver: Driver) {
  const runtime = ManagedRuntime.make(engineLayer.pipe(Layer.provide(storageLayer(driver))));
  try {
    const engine = await runtime.runPromise(Engine);
    let snapshot = await runtime.runPromise(SubscriptionRef.get(engine.state));
    const listeners = new Set<() => void>();
    const fiber = runtime.runFork(
      SubscriptionRef.changes(engine.state).pipe(
        Stream.runForEach((value) =>
          Effect.sync(() => {
            snapshot = value;
            for (const notify of listeners) notify();
          }),
        ),
      ),
    );
    return {
      getSnapshot: () => snapshot,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      dispatch: (command: Command) => runtime.runPromise(engine.dispatch(command)),
      dispose: async () => {
        await runtime.runPromise(Fiber.interrupt(fiber));
        listeners.clear();
        await runtime.dispose();
      },
    };
  } catch (cause) {
    await runtime.dispose();
    throw cause;
  }
}
export type Controller = Awaited<ReturnType<typeof createController>>;
export type { Snapshot };
