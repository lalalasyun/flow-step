# FlowStep 0.1.3 simulator report

**Hold for review.** S01 and S03 remain open. This simulator run did not exercise Local, Private, Beta or Portal procedures. See the subsequent [device report](device-qa-2026-12-15.md) for hardware results.

## Build and scope

- 2026-12-15 10:47–10:50 JST, automated by Codex on Windows x64. Simulator 0.9.5, SDK 0.0.16, CLI 0.3.1. No physical phone, G2 or R1 involved.
- [CI run 49441040775](https://github.com/lalalasyun/flow-step/actions/runs/49441040775) verified and published commit `7c2801b8bc7232a2b1c71a52cf23ab013b97fbc8`.
- Pulled `ghcr.io/lalalasyun/flow-step@sha256:5a6b3aad2c18607a701923cb6322c740af018e4c59b2e1f04353d1123e3fe08c`. EHPK matched the supplied SHA-256 `11fbb729e56384fbb956a86a017b8e62c42fc1554e8279b850666e413b8df53d`.
- Simulator loaded the development URL for that source revision with the SDK bridge. The EHPK itself still needs Private and Beta installation.

## Observations

- **S01 — FAIL.** [Setup](screenshots/setup.png) showed the Japanese prompt to add a routine. The simulator console recorded five failed fetches to `http://ipc.localhost/console_log` and five Tauri IPC warnings at startup. The source of the failures needs confirmation. An HTTP 200 from the console endpoint alone cannot establish a clean startup.
- **S02 — PASS in Simulator.** Saved Morning and Start work from the phone templates. Scrolled down to [Start work](screenshots/selection.png), tapped to start and advanced twice to the [25-minute step](screenshots/active.png). Scrolled down to [pause](screenshots/paused.png), tapped to [resume](screenshots/resumed.png) and tapped to [complete](screenshots/completed.png). Phone history showed completion. This run did not wait for timer expiry.
- **S03 — FAIL.** From selection after completion, sent a double click. The bridge logged system event 3. No native confirmation was visible. The [glasses display](screenshots/exit-observed.png) went blank and the [phone view](screenshots/exit-phone.png) stayed open with a connection warning. The app requests mode 1. Determine how the simulator handles that request and verify cancel and confirm on the host before accepting exit behavior.

Only selection, active and paused are store candidates. All glasses captures are original 576 × 288 RGBA frames. Inspect with transparency on a dark background. Keep the remaining images as QA evidence only.

## S03 follow-up on 2026-12-15 at 11:00 JST

This second run used the working tree with development diagnostics on Windows, Simulator 0.9.5 and SDK 0.0.16. It did not run the packaged build. The same five IPC fetch errors appeared before the SDK initialization log.

1. From the empty setup screen, send `double_click` through the [Simulator HTTP API](https://hub.evenrealities.com/docs/test/simulator). The event was type 3. The public SDK call `shutDownPageContainer(1)` returned `true`.
2. After a 550 ms wait the frame matched the first run's blank exit PNG byte for byte. The setup frame had 1,247 pixels with nonzero alpha. The exit frame had zero. The display remained blank on inspection. A change in PNG size alone would miss this failure.
3. No system or abnormal exit event appeared in the captured events. About 22 seconds after the acknowledgement, focusing the phone window triggered a text update that returned `false`. The subsequent rebuild also returned `false`. This explains the connection warning. The blank frame preceded both failures.

The adapter now handles a refused exit request separately from a display failure and detaches on explicit host exit events. Neither case was observed during this replay. S03 remains **FAIL**. Keep [mode 1](https://hub.evenrealities.com/docs/ship/app-submission) and verify the dialog, cancellation, confirmation, WebView closure and Conversate on G2 with the Even App. The simulator evidence alone cannot distinguish SDK behavior from host behavior.
