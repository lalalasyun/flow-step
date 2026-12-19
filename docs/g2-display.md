# G2 display — current action first

The active screen is a single 576 × 288 text container with 8px padding: about nine 28px lines across 560px. The current action owns the first two lines, and that position does not change between steps, timed or untimed, running or paused.

| Line | Content                                                                                                        | Role                      |
| ---- | -------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1–2  | Step title, wrapped over two lines                                                                             | Current action            |
| 3    | blank                                                                                                          | separator                 |
| 4    | `2/5   ·   Morning`                                                                                            | Progress and routine name |
| 5    | `04:32` (+ `時間です` / `Time is up`)                                                                          | Remaining time            |
| 6    | blank                                                                                                          | separator                 |
| 7    | Running: `タップで完了` / `Tap to complete`; paused: `中断中 · タップで再開` / `Paused · Tap to resume`        | Tap action                |
| 8    | Running: `下へスクロール：中断` / `Scroll down: pause`; paused: `下へスクロール：再開` / `Scroll down: resume` | Scroll action             |

Titles are wrapped before sending rather than left to the renderer, so a long title cannot push the layout or be clipped. A line holds 54 width units, where a full-width glyph costs 2.2 units, a space 0.6 and an upper-case letter or digit 1.3. The cost model is calibrated from the simulator framebuffer (17.7px per full-width glyph, 28px line pitch, 560px usable width) and keeps margin for the hardware font. The second title line ends with `…` when the title does not fit.

The routine name shares its line with progress. Progress (`2/5`, up to `20/20`) is laid out first and never elided; the routine name is shortened with `…` to fit the units left on the line, so the current position and total stay visible even for long Japanese and English names.

The remaining time has its own line, so a one-second update or the `時間です` / `Time is up` label at `00:00` changes only that line; the title, progress, routine name and hints keep their positions. Reaching zero never advances the step: the tap hint stays visible and a tap completes it.

Input hints follow the session state and show only the actions that work there. The idle selection screen shows `タップで開始` / `Tap to start` and `スクロールで選択` / `Scroll to select`. While a step runs, tapping completes it and scrolling down pauses; while paused, tapping or scrolling down resumes. Scrolling up does nothing during an active routine and is not shown.

## Measurements

Taken from `glassesText` against the container metrics above. These are layout measurements, not simulator or device captures.

| Case     | Title (characters) | Title lines | Elided | Widest line | Lines |
| -------- | ------------------ | ----------- | ------ | ----------- | ----- |
| EN short | `Drink water` (11) | 1 of 2      | no     | 17.5 units  | 8     |
| EN long  | 60                 | 2 of 2      | no     | 48.5 units  | 8     |
| JA short | `水を飲む` (4)     | 1 of 2      | no     | 22.0 units  | 8     |
| JA long  | 54                 | 2 of 2      | yes    | 53.8 units  | 8     |

Every case stays inside the 54-unit budget and uses 8 of the available 9 lines (224px of 272px). With the previous order the step title started on line 4 (y = 94px in the captured framebuffer, after the brand and routine name); it now starts on line 1 (y = 14px), which removes three line pitches of auxiliary text above the action.

The one-second comprehension target is a design goal rather than something these measurements prove: they establish that recognising the action needs no auxiliary line to be read first and that the whole title is visible or explicitly elided. Timing a person glancing at G2 needs hardware and a tester; use the [device QA procedure](../release/qa.md) with short and long titles in both languages, and record the result there.
