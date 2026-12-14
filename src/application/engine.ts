import { Clock, Context, Effect, Layer, Semaphore, SubscriptionRef } from "effect";
import { initialLanguage, type Snapshot } from "../domain/model";
import { transition, type Command } from "../domain/transition";
import { Storage, type AppError } from "../infrastructure/storage";

interface EngineService {
  readonly state: SubscriptionRef.SubscriptionRef<Snapshot>;
  dispatch(command: Command): Effect.Effect<void, AppError>;
}
export const Engine = Context.Service<EngineService>("flowstep/Engine");

export const engineLayer = Layer.effect(
  Engine,
  Effect.gen(function* () {
    const storage = yield* Storage;
    const state = yield* SubscriptionRef.make(yield* storage.load(initialLanguage()));
    const mutex = yield* Semaphore.make(1);
    const dispatch = (command: Command) =>
      mutex.withPermits(1)(
        Effect.gen(function* () {
          const before = yield* SubscriptionRef.get(state);
          const now = yield* Clock.currentTimeMillis;
          const after = yield* Effect.try({
            try: () => transition(before, command, now),
            catch: () =>
              ({
                _tag: "CommandError",
                message: "The action is not valid or exceeds a limit",
              }) as const,
          });
          if (after === before) return;
          // Persist first. Never acknowledge an action that could not be saved.
          if (command.type === "clear") yield* storage.reset();
          else yield* storage.save(after);
          yield* SubscriptionRef.set(state, after);
        }),
      );
    return { state, dispatch };
  }),
);
