# Release checklist — Routines challenge

For versioning, tags and EHPK downloads, follow the [GitHub release procedure](github-releases.md). Complete the gates below separately for Even Hub.

**[Device checklist](../release/device-qa-2026-12-15.md) 13/13 passed.** See the [submission kit](../release/README.md) for the candidate checksum, open checks and unverified portal status.

Official rules: https://hub.evenrealities.com/challenge#full-rules  
Developer docs: https://hub.evenrealities.com/docs/  
Developer platform terms: https://support.evenrealities.com/hc/en-us/articles/15606676690703-Even-Hub-Developer-Platform-Terms-of-Service

## Contest constraints

The deadline confirmed on 2026-12-15 is 2026-12-21 01:00 JST (2026-12-21 00:00 GMT+8, exclusive); recheck official rules before entering. Public publication, not merely submission or review approval, is required before cutoff. User value 30%, engagement 30%, fit 20%, usability/reliability 20%. The first retention cohort has already closed; never attempt to fabricate metrics. Do not request campaign API credits for this no-AI app. Select Routines before submitting for review and verify both results.

## Gate 1 — reproducible source

- [x] Install Node 24 and Vite+ 1.10.0, generate and commit pnpm-lock.yaml.
- [x] Confirm Vite+ bundled Vite/Vitest version and any required package-manager overrides; do not introduce a duplicate toolchain.
- [x] Run vp fmt and vp check; ensure no warnings or suppressed failures are used as pass evidence.
- [x] Run explicit TypeScript check, unit and integration tests, Playwright, production build and local pack.
- [ ] Check CI on the actual main SHA; require frozen lockfile in release CI.
- [ ] Audit dependencies, license notices and packaged files; no secret, dev-only preview, unsupported permissions or external executable code.
- [ ] Measure bundle size and test actual app load time.

## Gate 2 — QA

- [ ] Test on Even Hub Simulator (startup, selection, complete step, pause/resume and reload).
- [ ] Test Even G2 and R1 on physical hardware, including gestures, Japanese glyphs, long titles, native exit and relaunch.
- [ ] Verify SDK storage limit, empty value reset behavior, durability and at-rest handling; avoid sensitive data and review terms if encryption is required.
- [ ] Test invalid snapshot, SDK false return, loss of connection, foreground re-entry, app termination, device clock changes, and fast repeated input.
- [ ] Verify real privacy policy accessibility, absence of independent analytics, and offline operation.
- [ ] Verify touch targets, contrast, keyboard/form interaction and screen reader labels on phone.
- [ ] Repeat the [0.1.1 regression checks](qa-0.1.1.md) on the candidate for G2 and R1 single press (including first item), scrolling, taps during countdown, and root double-press confirmation.
- [ ] Test the actual Beta install with phone backgrounded, app switched, and locked for five minutes; check whether the glasses stay live while the OS permits it and always verify correct remaining time on resume or cold launch. Local/Private Testing cannot establish published lifecycle behavior.
- [ ] Verify pinch-in/out suppression, single-finger scrolling, input selection and keyboard focus without auto-zoom on iOS/Android; verify accessibility text settings remain usable.
- [ ] Record firmware, Even App version, SDK version, test device and evidence. Do not treat browser preview as device QA.

## Gate 3 — listing and publication

- [x] Match registered FlowStep and uk.lalalasyun.flowstep to the project via the authenticated CLI and portal.
- [ ] Confirm final branding and public developer details.
- [x] Prepare 24x24 icon, required screenshots and EN/JA listing. Use only synthetic examples.
- [ ] Confirm public privacy URL (initial candidate: https://github.com/lalalasyun/flow-step/blob/main/PRIVACY.md), policy accuracy and support contact.
- [ ] Confirm third-party license obligations and owner decision on project source license.
- [x] Verify the [registered 0.1.3 EHPK](../release/evenhub-2026-12-15.md) against the pinned [GitHub Packages](distribution.md) download.
- [ ] Retest the [Beta defects](../release/beta-qa-2026-12-15.md) on the replacement build. Use Even CLI login/create/upload only when owner authorizes publication actions.
- [ ] Follow the [portal sequence](../release/qa.md#execution-order) to submit for review with Routines selected. Verify registration and publish after approval before cutoff.
- [ ] Verify public listing and contest submission status for the exact version; retain evidence.

Suggested store tagline: One step at a time.  
Description draft: Create your own everyday routines on your phone, then follow one action at a time on Even G2. Start, pause, resume and complete steps with optional timers. Routine data stays on your device; no account or cloud sync required.

## Deferred

No cloud synchronization, remote notifications, Dashboard Widget, AI or telemetry. No contest credit application. No claim of review approval or winner status.
