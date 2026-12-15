# What happens when the prompt is rough?

**Only the Polish revision earned a change.** On nine fresh tasks the three proposed revisions together scored 92.44/100, below the existing modes at 92.78. Raw scored 91.89. The proposals won five head-to-head comparisons against the existing versions. Losses on the other four, especially the badge export, erased those gains.

[Compare all 27 first attempts](trios.md) · [Earlier eight pairs](pairs.md) · [Original tuning study](../)

**Follow-up:** [Design and Max on six new requests](depth/README.md). The shorter Design revision passed the original rule. The Max revision failed it, so the existing Max prompt was retained. The results below are the earlier round, unchanged.

**Creative direction:** [Does asking for portfolio-quality work help?](ambition/README.md) On six new Design, Polish and Game tasks, the added direction won once, tied once and lost four times. We kept the existing modes.

**Video:** [Watch all eight 15-second Yuva films](ambition/video/README.md). On both a short request and the original showreel prompt, two blind reviewers preferred the showreel cue to the same Video Enhance output without it. General encouragement won on the short request but lost ground on product clarity on the original.

## Which changes did we keep?

Each row averages three different tasks. **Current** is the version at [`d8f2c5c`](https://github.com/ataberkus/prompt-enhancer/tree/d8f2c5c), before this decision. **Candidate** is the trial version, including the ones we rejected. Raw uses the original request verbatim.

| Mode | Raw | Current | Candidate | Change vs Current | Wins vs Current | Decision |
|---|---:|---:|---:|---:|---:|---|
| Max | 92.67 | 95.00 | 90.67 | -4.33 | 1/3 | Reject |
| Polish | 91.00 | 93.00 | 95.33 | +2.33 | 2/3 | Adopt |
| Design | 92.00 | 90.33 | 91.33 | +1.00 | 2/3 | Reject |

- **Polish:** name the point of confusion, preserve working behaviour, and let the agent change the detail that causes the problem. In the [screen picker](trios.md#picker), changing tabs no longer discarded the selection. In the [link bar](trios.md#watch), the more detailed error took too much room. Across the three tasks the unmodified originals averaged 59.33.
- **Max:** the trial focused on a standout moment rather than a list of extras. It improved the [picnic plan](trios.md#picnic), but its “special” [badge](trios.md#badge) became an identity card. Candidate lost 14 points to Current on that task, 11 of them on export.
- **Design:** the trial gave more freedom over hierarchy and composition. It gained seven points on [quiet hour](trios.md#quiet), but lost five on the [invitation](trios.md#invite). Its mean was one point better than Current and below Raw.

![The actual badge editors and their exported PNGs: Raw and Current produced small badges. Candidate made the badge a corner of an identity card.](assets/trio-badge.webp)

**Rule fixed before generation:** Adopt a mode only if its candidate wins against current on at least two of three new tasks, improves the mean by at least 2 points vs current, beats Raw on mean, has no newly unlaunchable output, and (for Polish) beats Original on mean. This is a small-sample shipping rule, not a significance claim. One generation per arm and one independent blind reviewer per task, no replacing runs.

## All nine tasks

| Task | Raw | Current | Candidate | vs Current | vs Raw | Original |
|---|---:|---:|---:|---:|---:|---:|
| [Picnic handoff](trios.md#picnic) | 91 | 90 | 93 | +3 | +2 | — |
| [Pixel badge](trios.md#badge) | 95 | 97 | 83 | -14 | -12 | — |
| [Bill splitting](trios.md#split) | 92 | 98 | 96 | -2 | +4 | — |
| [Sharing a window](trios.md#picker) | 88 | 90 | 94 | +4 | +6 | 59 |
| [Refused link](trios.md#watch) | 89 | 97 | 96 | -1 | +7 | 73 |
| [Mobile retry](trios.md#phone) | 96 | 92 | 96 | +4 | +0 | 46 |
| [Quiet hour](trios.md#quiet) | 94 | 86 | 93 | +7 | -1 | — |
| [Hangout RSVP](trios.md#invite) | 91 | 97 | 92 | -5 | +1 | — |
| [Music queue](trios.md#queue) | 91 | 88 | 89 | +1 | -2 | — |

Candidate vs Raw: **5 wins, 1 tie, 3 losses**. Current vs Raw: **5 wins, 4 losses**. The rows above show every attempt. Choosing a winner per mode after seeing this table would not constitute an independent evaluation of the resulting release.

## Time cost

| Nine tasks | Rewriting (s) | Generation (s) | Combined (s) | Median generation (s) |
|---|---:|---:|---:|---:|
| Raw | 0.0 | 756.4 | 756.4 | 80.2 |
| Current | 115.5 | 1642.4 | 1757.9 | 229.2 |
| Candidate | 105.6 | 1482.4 | 1588.0 | 123.5 |

These are sums of individual job durations, **not** batch wall time or token costs. Some jobs overlapped. The adopted Polish trial used 252.6 s in total vs 188.9 s for Current and 112.6 s for Raw. No points were awarded for speed.

## How the comparison worked

1. We chose Max, Polish and Design because they lost or tied in the [previous rough round](pairs.md). For each we fixed three new requests, criteria adding to 100, and an interaction exercise. None of the tasks used to select modes was reused.
2. We pinned 627 files from one Yuva revision and provided the same read-only source bundle, direct host references, fonts, favicon and task-specific delivery contract to each arm. Hashes of the corpus, assets, instructions and rubrics matched at the end. This was a project snapshot, not a live deployment.
3. Sonnet 5.5 Medium wrote both rewrites through the repository’s Enhance implementation, changing only the trial mode template. Each of the 27 independent Sonnet 5.5 Medium author sessions received only its assigned request and the common setup. One attempt per cell. No output edits or replacements.
4. We used Chromium to interact with the delivered pages, including editing, reopening, resizing and checking actual exported PNGs. For Polish we also ran the untouched Yuva pages. Controlled WebView messages and offline responses exercised the page code without a live native host or production traffic. Rendering workers were restricted to the same seven of eight logical CPUs and a hard 87.5% job ceiling.
5. Each task went to a fresh GPT-6.3 Astra xhigh review with the original request, rubric, screenshots and interaction records. Reviewers saw A/B/C in balanced order, never the rewrites or their mapping. Original was identified separately. Missing or unlaunchable work scored zero. Each task had one reviewer, not a consensus panel.

**Limitations:** three tasks per mode, one sample per arm and one project. Narrow margins can change with another draw. The same nine tasks determined which revisions to keep, so they are not a second confirmation of that decision. The driver was corrected for a radio control, an invitation label and canvas coordinates after scrolling. These were input corrections, not new generations.

## Earlier rough round: one task per mode

Enhanced won **5/8**, tied one and lost two. The biggest gap came from Raw 3D failing to launch. Without it the gain was only **0.50 points**. The input fingerprint changed during this earlier run. We report it separately rather than pooling the results with the locked trios.

[All eight prompts and outcomes](pairs.md) · [Raw film](assets/movie-raw.mp4?raw=true) · [Enhanced film](assets/movie-enhanced.mp4?raw=true)

## Inspect the record

- [Three-way data](trios.json): prompts, delivery contracts, trial templates, score breakdowns, blind labels, reviewers’ reasons, timings, file hashes and decisions. The per-category points follow the order of each task’s criteria.
- [First rough round](pairs.json): all eight pairs, the original Polish baseline, individual ratings including both video reviews, generation and render times, and the input discrepancy.
- Public evidence includes selected real captures and viewing copies of the films. The private Yuva snapshot, executable submissions, host logs and account data are not distributed. Scores can be recounted from the data; reproducing the full sessions requires the source snapshot.
