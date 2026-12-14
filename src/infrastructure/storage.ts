import { Context, Effect, Layer } from "effect";
import * as v from "valibot";
import { emptySnapshot, SnapshotSchema, type Language, type Snapshot } from "../domain/model";

export const KEY = "flowstep.snapshot.v1";
export const MAX_BYTES = 32768; // Conservative app policy; not an SDK capacity guarantee.
export type AppError = {
  readonly _tag: "StorageError" | "InvalidData" | "CommandError";
  readonly message: string;
};
const error = (_tag: AppError["_tag"], message: string): AppError => ({ _tag, message });

export interface Driver {
  read(): Promise<string>;
  write(raw: string): Promise<void>;
}
interface Store {
  load(language: Language): Effect.Effect<Snapshot, AppError>;
  save(snapshot: Snapshot): Effect.Effect<void, AppError>;
  reset(): Effect.Effect<void, AppError>;
}
export const Storage = Context.Service<Store>("flowstep/Storage");

export const storageLayer = (driver: Driver) => {
  const write = (raw: string) =>
    Effect.tryPromise({
      try: () => driver.write(raw),
      catch: () => error("StorageError", "Could not save on this device"),
    });
  return Layer.succeed(Storage, {
    load: (language: Language) =>
      Effect.tryPromise({
        try: () => driver.read(),
        catch: () => error("StorageError", "Could not read local data"),
      }).pipe(
        Effect.flatMap((raw) =>
          Effect.try({
            try: () =>
              raw === "" ? emptySnapshot(language) : v.parse(SnapshotSchema, JSON.parse(raw)),
            catch: () =>
              error("InvalidData", "Saved data could not be read; it has not been overwritten"),
          }),
        ),
      ),
    save: (snapshot: Snapshot) =>
      Effect.try({
        try: () => {
          const raw = JSON.stringify(v.parse(SnapshotSchema, snapshot));
          if (new TextEncoder().encode(raw).byteLength > MAX_BYTES)
            throw new Error("Storage limit");
          return raw;
        },
        catch: () => error("InvalidData", "Data is invalid or the local size limit was reached"),
      }).pipe(Effect.flatMap(write)),
    reset: () => write(""),
  });
};

export function memoryDriver(initial = ""): Driver {
  let raw = initial;
  return {
    read: async () => raw,
    write: async (value) => {
      raw = value;
    },
  };
}

export function previewDriver(): Driver {
  return {
    read: async () => localStorage.getItem(KEY) ?? "",
    write: async (value) => {
      if (value === "") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, value);
    },
  };
}
