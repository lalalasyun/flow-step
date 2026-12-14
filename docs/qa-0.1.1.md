# 0.1.1 — hardware feedback regression plan

Source: device feedback on the initial FlowStep build (R1 tap, background timer, pinch zoom and input-focus zoom).

## Findings and fixes

- The SDK uses system events for clicks on a text capture container. A single click is numeric zero, so the host may omit eventType. Interpret the missing field only inside a real system event. Scroll remains a text event.
- The previous glasses interval explicitly skipped hidden documents. Remove that app-side condition, use in-place text updates rather than rebuilding once per second, and force a refresh on lifecycle recovery. A deadline, not a tick count, is persisted.
- Add viewport and touch-action zoom controls and suppress WebKit gesture events/multitouch moves. Keep normal one-finger scrolling and form interaction. The unlayered form CSS used font: inherit, overriding the text-base utility within 14px labels; specify at least 16px.
- Preserve a single capture container and use the system exit confirmation on double press. Do not tear down state when the OS contextual menu closes.

## Hardware acceptance (not yet executed)

Use a Beta install of the 0.1.1 .ehpk, with Even App and firmware versions recorded. Test both phone OSes before publication.

1. Save two routines with at least three steps; include a timed step and Japanese titles. On G2 and R1, scroll between routines, single press to start, single press to complete, scroll down to pause, tap to resume. A single action must change exactly one step. Repeat during countdown. Double press should show the native confirmation; canceling it must not delete data.
2. Start a two-minute step. Switch to another app for 30 seconds, then return. Repeat with screen lock for five minutes. While WebView execution is allowed, G2 should continue updating; if the OS suspends it, relaunch/resume should show the correct deadline-derived remaining time (zero after expiry) with the same step. Never advance automatically or erase the session. Repeat with a paused timer.
3. Temporarily disconnect and reconnect the glasses. Verify that updates recover or the app reports a problem and reopening restores the state. No stale or double completion.
4. Pinch both directions in the phone app, focus each text/number field and language selector, scroll one-handed, type and save. Verify normal scale and no focus zoom; check keyboard/assistive accessibility behavior. Native host accessibility policies can override zoom restrictions.

## Platform limit

The public Plugin API does not grant a background execution entitlement or a native local countdown on the glasses. Widget/notification support is a separate host-managed polling capability, not a continuously running local plugin. No backend, permissions or private APIs are introduced here.

Official references:

- https://hub.evenrealities.com/docs/build/device-apis
- https://hub.evenrealities.com/docs/build/page-lifecycle
- https://hub.evenrealities.com/docs/build/background-lifecycle
- https://hub.evenrealities.com/docs/build/contextual-menu
- https://hub.evenrealities.com/docs/test/beta-testing
