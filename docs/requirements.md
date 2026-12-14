# FlowStep — Requirements v0.1

## Product

One step at a time. The Routines category of the Even Hub Daily Utility Challenge is the target. A user creates a repeatable sequence on their phone, then selects a routine and executes each action on G2 without repeatedly unlocking the phone.

## P0 — release criteria

| ID  | Requirement          | Acceptance                                                                                                                                              |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R01 | Routine CRUD         | Create, edit, reorder steps and delete from phone; validate non-empty names, step titles and optional positive integer seconds.                         |
| R02 | Standalone execution | G2 displays routine name, current step and position. Scroll selects an idle routine, tap starts or completes a step. Phone and G2 share the same state. |
| R03 | Timer                | Optional per-step countdown; reaching zero does not auto-complete; user explicitly confirms.                                                            |
| R04 | Interruption         | Pause, resume and cancel; persist every mutation; restore the exact session after reopening; stale inputs must not complete a second step.              |
| R05 | Storage              | SDK local KVS only in production. Invalid data is not overwritten; offer explicit recovery/reset.                                                       |
| R06 | Localization         | English and Japanese UI and templates; language switch saved locally.                                                                                   |
| R07 | Onboarding           | Morning, work-start and evening templates editable before saving.                                                                                       |
| R08 | Privacy              | No account, custom telemetry, API keys, sensor access or remote storage. In-app privacy policy, public HTTPS policy and confirmed all-data deletion.    |
| R09 | Reliability          | Verify writes, handle errors and lost connection without falsely reporting success. Test simulator and physical G2/R1 on supported app and firmware.    |
| R10 | Distribution         | Valid manifest, third-party license notices, successful package, public review and contest submission.                                                  |
| R11 | Tooling              | Vite+, Effect, Valibot, React, shadcn-style UI, Tailwind, Vitest via Vite+, Playwright, GitHub Actions and Dependabot.                                  |

## P1 — after P0

- Recent execution history (initial implementation includes the latest 100 records, displaying 10).
- Completion rate and streaks with explicit definitions.
- Weekday/time scheduling (foreground-only suggestions, no promised background alarms).
- Validated JSON import/export and user-initiated backup, after WebView support and privacy review.
- Additional language and template refinements.

## P2 / not included in MVP

Dashboard Widgets, remote notifications, AI routine generation, shared templates. Widgets/notifications may require a server; do not add one without revisiting privacy and cost. Cloud sync and user authentication are explicitly out of scope.

## Review constraints

The release is a generic task runner, not medical advice or a diagnostic, medication or safety service. Use synthetic data in public demos. Do not request OpenRouter/Soniox credits: the MVP needs neither. No artificial installs, automated engagement or inflated session metrics.

## Open validation items

- Current challenge rules and public publication deadline; see release checklist.
- SDK storage capacity, confidentiality/at-rest encryption and durability across restarts.
- SDK behavior on G2/R1, Japanese glyphs, long text, reconnect and sleep.
- Browser engine compatibility, runtime/bundle size, CSP and package validation.
- Official CI and dependency/license review. No test or review result is claimed by this spec.
