# Release acceptance — evidence required

The [hardware checklist](device-qa-2026-12-15.md) passed 13/13 on tester report. The matrix below covers additional procedures across several environments. Keep the [simulator results](simulator-7c2801b.md) separate.

Record exact GHCR digest, app version, SDK, CLI, simulator, phone OS, Even App, G2 firmware, R1 firmware, tester, date and result. All rows start NOT RUN unless actual evidence is attached.

| ID  | Mode      | Procedure / pass condition                                                                                                              |
| --- | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| S01 | Simulator | Clean launch: setup instruction visible, no blank framebuffer or boot errors.                                                           |
| S02 | Simulator | Save Morning and Work templates on phone; scroll, start, advance, pause/resume, complete. Capture actual framebuffer screenshots.       |
| S03 | Simulator | Root double click displays native confirmation; capture evidence.                                                                       |
| L01 | Local     | QR on LAN, test R1 and G2 taps, scrolling, Japanese titles, input focus and pinch controls.                                             |
| P01 | Private   | Install exact EHPK, no dev server, no permission prompt, create routine, exit and relaunch, verify storage.                             |
| B01 | Beta      | Active tester installs promoted build; launch from glasses with phone locked.                                                           |
| B02 | Beta      | Start a 6-minute step, lock phone 5 minutes; observe countdown during lock and finish while locked. Resume-only catch-up is NOT a pass. |
| B03 | Beta      | Complete routine with G2/R1 alone while locked; pause/resume, idle 2 minutes, switch phone apps and re-lock.                            |
| B04 | Beta      | Root double tap, cancel then confirm; phone WebView closes; Conversate launches without reboot.                                         |
| B05 | Beta      | Offline mode, reconnect, restart, data retention, reset and corrupt storage recovery.                                                   |
| B06 | Beta      | EN/JA, long titles, legibility, normal scrolling and input focus; no boot errors.                                                       |
| B07 | Beta      | Verify storage capacity, confidentiality and host backup behavior; review privacy obligations.                                          |
| P02 | Portal    | Manifest/package ID check, developer information, icon layers, screenshots, permission info, privacy URL, localized release notes.      |

Widgets, notifications and permission denial are not applicable: no such capability is declared.

## Execution order

For B02, note the G2 countdown at lock, after 1 and 5 minutes and at zero. Keep the phone locked through expiry. Verify the time-up message and tap to complete the step. Record the observed times and any freezes. A correct display only after unlocking fails this check.

For B05, use synthetic data. Finish a routine, delete it and check that its history remains. Confirm Delete all local data, then relaunch offline and verify that routines, session and history are empty.

For B07, record the host version and a vendor reference for encryption and backup behavior. SDK 0.0.16 documents string reads and writes. The 32 KiB limit is FlowStep's own write limit. Neither proves host capacity or encryption at rest.

1. Frozen install, formal CI, GHCR digest and checksum.
2. Simulator: start dev server with vp dev; in another terminal run vp run simulator http://localhost:5173 --automation-port 9898. Use a clean simulator profile and synthetic routines. Capture via screenshot button or GET /api/screenshot/glasses. Inspect console.
3. Local: vp run qr --url http://YOUR-LAN-IP:5173. Scan in Developer Mode.
4. Private: [0.1.3 is already uploaded and hash-verified](evenhub-2026-12-15.md). Install from Me → Apps → Private builds. For a new build, upload only the verified GHCR EHPK under a new version. No credentials in the repository.
5. Beta: 0.1.3 was assigned on December 15. With owner approval, invite the intended tester via Testing group. After acceptance, verify Active and the Beta pointer separately, then install from Me → Beta tester. Repeat the locked-phone test on this installation.
6. After all applicable checks pass, open Store listing → Publish to hub and select the verified build. For the [challenge](https://hub.evenrealities.com/challenge#full-rules), choose Add to submission → Routines and enter the track description before Submit for review. Saving the selection alone does not register the entry.
7. Check both review submission and campaign registration. If only registration fails, retry it against the same review record. After approval choose Publish to Even Hub. Verify the public listing and the nominated version in the campaign entry before 2026-12-21 01:00 JST (exclusive).

Official references: https://hub.evenrealities.com/docs/ship/app-submission and https://hub.evenrealities.com/docs/test/beta-testing.
