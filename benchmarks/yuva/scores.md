# Scorecards and run history

[Read the comparisons](README.md) · [Prompts](prompts.md) · [Per-reviewer data](results.json)

[Fast](#fast) · [Full](#full) · [Max](#max) · [Video](#video) · [Design](#design) · [Game](#game) · [Polish](#polish) · [3D](#3d)

## Reading the tables

Scores are out of 100. The criteria were fixed from each raw request before judging. The first table under each mode breaks down its **last paired run**. The second table lists the runs in order, including failed attempts. Full per-criterion scores and individual reviewer votes for every round are in the JSON.

- **First** starts a new generation model for this request. **Pair** regenerates both sides. Δ is Enhanced minus the Raw generated in that same round.
- **Revision** has only an Enhanced output. The control is the first Raw for that model and task, marked *frozen*. No fresh Δ is reported. Revisions do not count in the win/loss totals.
- **Stopped** means cancelled before scoring. A delivered result that failed to run or render still counts. A missing deliverable scores **0**, not a dash.
- Times are elapsed seconds, rounded to one decimal. Generation and render columns show **Raw / Enhanced**. Rewrite time is additional. A dash means no new generation or no completed export. There is no separate offline render for the interactive tasks.
- Opus and Sonnet are Claude 5.5; Astra is GPT-6.3 Astra. All generators used Medium. Astra Max reviewers saw anonymous labels. These timings are from this machine and these sessions, not latency guarantees.

## Fast

**Paste an invite from chat** · [Prompts](prompts.md#fast) · [Observed output](README.md#fast)

Invoke the shipped helper on the same input matrix; a clean usable token is required, not downstream salvage of trailing punctuation. Accept existing equivalent case/dash normalization. Ambiguous different codes must not silently select one. Score listed groups evenly per case. Compare against the existing input and downstream format.

### Round 01 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Chat link and punctuation extraction (ordinary, wrapped, multiple marks, Unicode quote, Markdown, trailing path/query) | 30 | 30 | 30 |
| Plain invite compatibility (bare, trimmed, no dash, chat dash, zero-width) | 20 | 20 | 20 |
| Standalone code in chat (label, line break, wrapper, Turkish prose) | 16 | 16 | 16 |
| Avoid false positives (prose, malformed code, unrelated URL, blank, two different codes, longer embedded token) | 24 | 12 | 16 |
| Drop-in helper, original API, no UI/side effects or unrelated behavior change | 10 | 10 | 10 |
| **Total** | **100** | **88** | **92** |

### Fast history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 88 | 92 | +4 | 15.5 | 75.2 / 61.9 |

## Full

**Run a movie poll on one phone** · [Prompts](prompts.md#full) · [Observed output](README.md#full)

Create a poll from scratch, try blank and duplicate options, vote as several people, close and reopen within the same browser profile, reach a tie then a clear result or run a new poll, attempt recovery/reset. Exercise touch at 390x844 and desktop at 1280x800.

### Round 03 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Creating and editing a usable poll, validation and clarity | 20 | 18 | 19 |
| Hand-off between voters, intentional votes and correct tallies | 25 | 24 | 23 |
| Recovering after closing and revisiting at different stages | 20 | 20 | 20 |
| Outcome, ties, correction or starting another poll safely | 20 | 18 | 20 |
| Mobile and desktop usability, understandable Turkish Yuva experience and keyboard access | 15 | 13 | 14 |
| **Total** | **100** | **93** | **96** |

### Full history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 91 | 91 | 0 | 11.0 | 446.5 / 283.0 |
| 02 | Opus | Revision | 91 *frozen* | 94 | — | 20.9 | — / 380.1 |
| 03 | Opus | Pair | 93 | 96 | +3 | 18.0 | 659.8 / 419.9 |

## Max

**Export an afterparty poster** · [Prompts](prompts.md#max) · [Observed output](README.md#max)

Replace the sample with a new gathering, change the people and two moments including Turkish letters and long text, try creative controls, save a real image and inspect the decoded result against the preview. Edit and export again. Check 1280x800 and 390x844.

### Round 01 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Personalization: people, moments and narrative influence the actual poster | 22 | 16 | 21 |
| Distinctive invention beyond a generic form or template, meaningful creative control | 22 | 21 | 19 |
| Image export opens, matches the preview and works at sharing size | 22 | 21 | 22 |
| Compositional and typographic craft, long names and Turkish text | 19 | 15 | 16 |
| Usability, edit/recovery, phone and desktop fit and privacy | 15 | 12 | 13 |
| **Total** | **100** | **85** | **91** |

### Max history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 85 | 91 | +6 | 27.5 | 1009.7 / 836.8 |

## Video

**Make a 15-second showreel** · [Prompts](prompts.md#video) · [Observed output](README.md#video)

Review the completed 15-second films in time order, inspect transition and type details and timing at the same scale; consider measured audio timing where relevant. Give timestamps, best moments, failures, and a verdict. Original requirements: motion, pacing, transitions, typography, visual consistency, creativity and project showcase. No particular visual motif or roster of features required. The producer had already preflighted one source before the expanded request; only the two fresh blind reviewers score.

### Round 26 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Motion craft, trajectory, weight and choreography | 20 | 15.5 | 18 |
| Pacing, rhythm and readable holds | 14 | 9 | 12 |
| Transition continuity, motivation and finish | 12 | 7 | 10 |
| Typography and readability at playback size | 12 | 8 | 11 |
| Visual consistency and brand fit | 10 | 8.5 | 9 |
| Creative ambition and memorable authored idea | 12 | 8 | 12 |
| Truthful, clear showcase of what makes Yuva distinct | 15 | 13 | 12.5 |
| Technical delivery: playable, exact duration and clean finish | 5 | 5 | 4.5 |
| **Total** | **100** | **74** | **89** |

The two reviewers scored the last pair **73 vs 90** and **75 vs 88**, Raw first in each comparison here. The table averages their scores. The first nine scored Video rounds used decoded evidence for completed films; later rounds used capture sequences before export. See the [scoring limits](README.md#how-we-compared-the-outputs).

### Video history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate | Render |
|---:|---|---|---:|---:|---:|---:|---:|---:|
| 01 | Opus | First | 87 | 80 | -7 | 38.4 | 1136.4 / 1800.9 | 116.3 / 53.1 |
| 02 | Opus | Revision | 87 *frozen* | 78.5 | — | 35.1 | — / 1481.0 | — / 71.6 |
| 03 | Opus | Pair | 84.5 | 0 | -84.5 | 46.5 | 1198.4 / 1800.2 | 212.9 / — |
| 04 | Opus | Revision | 87 *frozen* | 82.5 | — | 42.5 | — / 1800.2 | — / 83.7 |
| 05 | Opus | Pair | 85.5 | 77.5 | -8 | 42.1 | 757.4 / 1372.6 | 163.5 / 75.6 |
| 06 | Opus | Revision | 87 *frozen* | 0 | — | 39.1 | — / 1800.2 | — / — |
| 07 | Opus | Pair | 85.5 | 80.5 | -5 | 35.5 | 1200.7 / 1800.2 | 126.7 / 62.5 |
| 08 | Opus | Revision | 87 *frozen* | 82 | — | 23.8 | — / 1665.0 | — / 100.7 |
| 09 | Opus | Pair | 85.5 | 82.5 | -3 | 32.0 | 950.2 / 1400.8 | 114.7 / 199.3 |
| 10 | — | Stopped | — | — | — | — | — | — |
| 11 | Astra | First | 87 | 84.5 | -2.5 | 23.4 | 320.3 / 343.2 | 120.2 / 128.7 |
| 12 | Astra | Revision | 87 *frozen* | 90 | — | 34.6 | — / 583.8 | — / 271.5 |
| 13 | Astra | Pair | 89.5 | 87 | -2.5 | 29.7 | 252.1 / 412.6 | 181.7 / 143.2 |
| 14 | Astra | Revision | 87 *frozen* | 0 | — | 27.4 | — / 428.5 | — / — |
| 15 | Astra | Revision | 87 *frozen* | 85.5 | — | 35.2 | — / 338.2 | — / 135.8 |
| 16 | Astra | Revision | 87 *frozen* | 92.5 | — | 43.8 | — / 302.3 | — / 71.3 |
| 17 | Astra | Pair | 88.5 | 85 | -3.5 | 30.1 | 236.3 / 404.0 | 128.8 / 137.1 |
| 18 | Astra | Revision | 87 *frozen* | 88 | — | 32.4 | — / 221.6 | — / 122.6 |
| 19 | Astra | Pair | 90.5 | 89.5 | -1 | 21.4 | 292.3 / 361.3 | 162.5 / 105.5 |
| 20 | — | Stopped | — | — | — | — | — | — |
| 21 | Sonnet | First | 72 | 76 | +4 | 14.3 | 240.3 / 652.1 | 92.7 / 149.9 |
| 22 | Sonnet | Pair | 73.5 | 82 | +8.5 | 14.2 | 769.1 / 579.1 | 181.3 / 123.6 |
| 23 | Sonnet | Revision | 72 *frozen* | 0 | — | 13.5 | — / 417.1 | — / — |
| 24 | Sonnet | Revision | 72 *frozen* | 86 | — | 18.9 | — / 1203.4 | — / 198.9 |
| 25 | Sonnet | Revision | 72 *frozen* | 77 | — | 17.9 | — / 806.0 | — / 143.9 |
| 26 | Sonnet | Pair | 74 | 89 | +15 | 17.4 | 322.9 / 348.1 | 202.1 / 116.1 |

- **01:** The Raw preflight preceded the expanded study. Both reviewers were fresh; Enhanced timed out after writing playable sources.
- **02:** The generated soundtrack failed. An unmodified silent picture was exported.
- **03:** Enhanced timed out. Startup failed; no playable export.
- **04:** Only picture files at the deadline. Exported without sound.
- **06:** Missing scripts at the authoring deadline. No playable export.
- **07:** One author reached the cap after supplying sources. Both films exported.
- **08:** Generated audio failed; the picture was exported without replacement audio.
- **09:** Both exported on Windows WARP after a SwiftShader stall. Playback under load dropped frames on both; one soundtrack failed.
- **10:** Stopped to conserve usage before the rewrite or generation.
- **14:** No playable export.
- **20:** Stopped during a model change. Not scored.
- **21:** The Raw audio step failed. The picture was evaluated without a substituted soundtrack.
- **22:** Capture initially assumed a canvas and missed DOM content. Both unchanged films were recaptured and rejudged. Incomplete observations are excluded.
- **23:** No playable export.
- **26:** Technical scores reflect pre-export observations. Both 1080p masters were subsequently verified at 900 frames and 15 seconds.

## Design

**Switch voice rooms** · [Prompts](prompts.md#design) · [Observed output](README.md#design)

At 390x844 find a named friend, select a room, switch rooms, return or leave and verify state. Try unavailable/empty states if offered, a dense list and at 1280x800 use keyboard navigation. Inspect real screenshots, not source.

### Round 01 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Finding a friend and comparing room occupancy at a glance | 22 | 21 | 19 |
| Join, move, leave and preserve context with clear state feedback | 24 | 22 | 23 |
| Yuva-specific art direction, layout and typography | 20 | 18 | 16 |
| Phone ergonomics and responsive desktop layout including dense rooms | 19 | 15 | 16 |
| Keyboard, accessible states and recovery from unavailable or empty choices | 15 | 9 | 14 |
| **Total** | **100** | **85** | **88** |

### Design history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 85 | 88 | +3 | 33.2 | 677.1 / 786.1 |

## Game

**Deliver tea before it cools** · [Prompts](prompts.md#game) · [Observed output](README.md#game)

Play through a full round with real input, attempt right and wrong deliveries, observe score and time/cooling, finish and replay. Try touch at 390x844 and laptop inputs at 1280x800. Do not call game internals or change the clock.

### Round 19 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| First-play comprehension, request recognition and useful feedback | 18 | 12 | 17 |
| Meaningful choices and satisfying tea delivery loop | 22 | 15 | 19 |
| Responsive phone and laptop controls, no blocked actions | 18 | 10 | 17 |
| Fair challenge, legible consequences, scoring and progression | 18 | 12 | 14 |
| Ending, restart and reason to play differently | 12 | 10 | 12 |
| Originality, visual craft and Yuva neighbourhood identity | 12 | 7 | 9 |
| **Total** | **100** | **66** | **88** |

### Game history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 91 | 85 | -6 | 30.5 | 738.5 / 808.6 |
| 02 | Opus | Revision | 91 *frozen* | 80 | — | 28.1 | — / 807.0 |
| 03 | Opus | Revision | 91 *frozen* | 87 | — | 28.3 | — / 883.7 |
| 04 | Opus | Pair | 87 | 86 | -1 | 24.2 | 760.2 / 839.1 |
| 05 | Opus | Revision | 91 *frozen* | 90 | — | 32.1 | — / 944.3 |
| 06 | Opus | Pair | 76 | 92 | +16 | 24.4 | 742.3 / 858.1 |
| 07 | Opus | Revision | 91 *frozen* | 84 | — | 37.0 | — / 1038.7 |
| 08 | Opus | Pair | 86 | 60 | -26 | 25.4 | 479.4 / 1078.8 |
| 09 | Opus | Revision | 91 *frozen* | 89 | — | 23.5 | — / 606.7 |
| 10 | Opus | Pair | 85 | 86 | +1 | 25.8 | 572.8 / 635.7 |
| 11 | Opus | Revision | 91 *frozen* | 82 | — | 29.3 | — / 667.5 |
| 12 | Opus | Pair | 72 | 89 | +17 | 25.4 | 880.6 / 885.3 |
| 13 | Sonnet | First | 10 | 85 | +75 | 9.6 | 153.6 / 651.9 |
| 14 | Astra | First | 82 | 95 | +13 | 16.9 | 336.5 / 471.8 |
| 15 | Astra | Pair | 84 | 93 | +9 | 20.5 | 296.3 / 442.6 |
| 16 | Sonnet | Pair | 78 | 84 | +6 | 14.7 | 104.7 / 339.6 |
| 17 | Sonnet | Pair | 82 | 74 | -8 | 17.0 | 126.9 / 286.2 |
| 18 | Sonnet | Revision | 10 *frozen* | 83 | — | 12.4 | — / 284.6 |
| 19 | Sonnet | Pair | 66 | 88 | +22 | 16.4 | 167.2 / 319.1 |

- **11:** The initial page took longer than the navigation timeout. Play continued on the same page.
- **12:** Both pages loaded slowly. Timings between inputs include observation delays.
- **13:** Raw showed an introduction but went blank after Start on both layouts. Later fresh pairs used working Raw games.
- **17:** Automatic correction made a rejected glass harder to diagnose. Raw won.
- **18:** Compared only with the frozen Sonnet control, which had failed after Start. See round 19 for a fresh control.

## Polish

**Clarify the offline screen** · [Prompts](prompts.md#polish) · [Observed output](README.md#polish)

Score the original alongside both replacements. Use actual pages with their query parameters on loopback and real delayed navigation (preserve query/hash). Try manual and keyboard, actual online transition and a 15s timer. Compare both reasons, both themes, 1024x700 and compact 480x320. Inspect title bar and offline resource use; no changes to native settings or live services.

### Round 01 breakdown

| Criterion | Max | Original | Raw | Enhanced |
|---|---:|---:|---:|---:|
| Clarity of reason and next action in network and server cases | 20 | 15 | 16 | 18 |
| Honest retry progress and feedback under a slow connection | 23 | 2 | 14 | 17 |
| Preserve manual, automatic interval, online and target behavior | 24 | 22 | 22 | 22 |
| Light/dark, keyboard, compact window and window controls | 18 | 18 | 9 | 13 |
| Yuva fit, hierarchy and restraint without outside resources | 15 | 11 | 10 | 14 |
| **Total** | **100** | **68** | **71** | **84** |

### Polish history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 71 | 84 | +13 | 16.1 | 133.0 / 84.3 |

## 3D

**Orbit a neighbourhood tea house** · [Prompts](prompts.md#3d) · [Observed output](README.md#3d)

Orbit using real input; inspect front, both sides, rear and elevated or close view where possible. Verify drag responsiveness, framing on 1280x800 and 390x844, zoom if supported, legibility and geometry at the least flattering angle. Use CPU rendering.

### Round 20 breakdown

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Readable architecture, dimensionality and silhouette at orbit scale | 22 | 15 | 19 |
| All-angle construction, back and side craft, no distracting intersections | 22 | 17 | 18 |
| Dusk lighting, material separation, spatial depth and atmosphere | 20 | 17 | 17 |
| Specific Yuva gathering-place details and original visual storytelling | 18 | 17 | 15 |
| Interactive orbit, useful framing, controls, stability and responsive inspection | 18 | 9 | 17 |
| **Total** | **100** | **75** | **86** |

### 3D history

| Round | Generator | Run | Raw | Enhanced | Δ | Rewrite | Generate |
|---:|---|---|---:|---:|---:|---:|---:|
| 01 | Opus | First | 82 | 0 | -82 | 20.5 | 1547.0 / 2400.5 |
| 02 | Opus | Revision | 82 *frozen* | 86 | — | 26.5 | — / 1551.2 |
| 03 | Opus | Pair | 90 | 83 | -7 | 25.8 | 1738.8 / 2400.3 |
| 04 | Opus | Revision | 82 *frozen* | 87 | — | 24.0 | — / 1733.1 |
| 05 | Opus | Pair | 84 | 0 | -84 | 25.0 | 1630.5 / 2400.2 |
| 06 | — | Stopped | — | — | — | — | — |
| 07 | — | Stopped | — | — | — | — | — |
| 08 | Sonnet | First | 79 | 76 | -3 | 16.6 | 590.4 / 768.4 |
| 09 | Astra | First | 93 | 90 | -3 | 21.6 | 399.6 / 498.1 |
| 10 | Astra | Revision | 93 *frozen* | 90 | — | 23.7 | — / 552.4 |
| 11 | Astra | Revision | 93 *frozen* | 88 | — | 24.2 | — / 475.4 |
| 12 | Astra | Revision | 93 *frozen* | 88 | — | 31.5 | — / 409.5 |
| 13 | Astra | Revision | 93 *frozen* | 93 | — | 25.5 | — / 537.4 |
| 14 | Astra | Revision | 93 *frozen* | 95 | — | 23.3 | — / 595.1 |
| 15 | Astra | Pair | 94 | 92 | -2 | 26.9 | 348.1 / 542.0 |
| 16 | Astra | Revision | 93 *frozen* | 89 | — | 27.7 | — / 318.2 |
| 17 | Astra | Revision | 93 *frozen* | 95 | — | 26.3 | — / 619.1 |
| 18 | — | Stopped | — | — | — | — | — |
| 19 | Sonnet | Revision | 79 *frozen* | 91 | — | 21.3 | — / 1173.5 |
| 20 | Sonnet | Pair | 75 | 86 | +11 | 15.4 | 490.3 / 1126.8 |

- **01:** Enhanced timed out without a viewer. A failed SwiftShader observation is excluded; the same Raw model was inspected with Windows WARP.
- **02:** WARP replaced a stalled SwiftShader observation. No model changes.
- **03:** Enhanced reached the deadline with usable files. Both viewers were scored as delivered.
- **05:** Enhanced hit the deadline without delivering a viewer.
- **06:** Stopped during a model change. Not scored.
- **07:** Stopped during a model change. Not scored.
- **18:** Stopped during a model change. Not scored.
