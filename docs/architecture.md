# Architecture and persistence

## Components

```
React phone UI / G2 + R1 event adapter
             │ commands with session tokens
             ▼
Effect ManagedRuntime
  Engine (SubscriptionRef + Semaphore + Clock)
  pure domain transition + Valibot validation
             │ persist before publishing
             ▼
Storage service (Context / Layer)
  Even SDK local storage | in-memory tests | dev preview
```

The phone uses useSyncExternalStore and the same snapshot as the glasses renderer. The glasses adapter maps documented SDK events to commands and coalesces serialized page redraws. A browser preview uses localStorage only when a development build is explicitly opened with preview=1; no production fallback. The SDK bridge is initialized before storage is accessed.

## Persistent model

One versioned JSON snapshot under `flowstep.snapshot.v1`:

- version = 1, language
- routines with immutable IDs and ordered steps (optional seconds)
- one active session with a copy of the routine, index, status, revision, startedAt, deadline/remainingMs
- up to 100 completed/cancelled session records, newest first

One snapshot deliberately avoids consistency hazards across multiple KVS keys. SDK does not expose a database transaction or compare-and-swap API. This is single-WebView serialization, **not** a guarantee of atomic durability across processes or concurrent WebViews. SDK capacity and encryption are unverified. App policy limits snapshots to 32 KiB UTF-8, 30 routines, 20 steps per routine and 60-character titles. Capacity failures are surfaced and old state is retained. Review actual limits on device before publication.

The snapshot version must be validated. A future migration needs an explicit validated reader and migration tests, rather than treating an unknown version as empty. A malformed snapshot must not be silently reset. All-data deletion writes an empty value to the app key; physical secure erasure and host backups are outside the public SDK guarantee.

## State machine

Idle → Running → Paused ↔ Running → Completed/Cancelled → Idle.

An active session copies the routine so edits cannot change a session mid-flight. Delete of the active routine is blocked. Start is ignored while a session exists. Every next/pause/cancel carries session ID and revision; stale commands are ignored. A single Semaphore serializes transitions from both input sources. A write rejected by the SDK does not update the shared snapshot.

Running timers store deadline (wall clock). Paused timers store remaining milliseconds. Expiration does not trigger another mutation. The display computes remaining time from the current clock and clamps to zero. Do not stop the glasses tick merely because the phone document is hidden. iOS/Android may suspend or destroy the WebView regardless; actual continuous background execution is not guaranteed. Both SDK foreground events and browser visibility/focus/pageshow request a refresh; a cold launch restores the stored deadline. Clock changes can change displayed remaining time. No background alarm or automatic advancement is promised.

## Input

Idle: scroll up/down to select, tap to start. Running: tap to complete, scroll down to pause. Paused: tap or scroll down to resume. Cancel/edit/delete on phone only. Text capture delivers a single press on sysEvent, including omitted eventType (CLICK_EVENT = 0); textEvent handles scroll boundaries. Do not default unrelated payloads to clicks. Debounce tap bursts and reject commands while a mutation or a new step/selection is pending; a timer-only update must not block valid input. Root double-click requests the native confirmation via shutDownPageContainer(1), without clearing the session. Use textContainerUpgrade on the existing capture container; serialize transport writes and recover via rebuildPageContainer after a failed update. A hung transport is reported after 8 seconds; do not overlap another send while the first is unresolved. If the host does not recover, reopen the plugin. Actual behavior needs hardware verification.

## G2 display

The active screen puts the current step title in the first two lines, the progress and routine name on one line, the remaining time on its own line and the input hints below them; long titles are wrapped and long routine names are elided before the update is sent so progress stays visible. The title position never depends on the step state. See [G2 display](g2-display.md).

## External traffic

The production code does not implement network requests to a third-party backend. All assets, policy and third-party notices are packaged. No external font, script or analytics. The Even host may perform its own network traffic and platform analytics; not controlled by FlowStep. Validate the production package, CSP and actual host network behavior on device.
