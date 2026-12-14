# Did Enhance improve the finished work?

We gave a coding model eight tasks in Yuva, a chat app. For each task it built one version from a short request (**Raw**) and another from a repository-aware rewrite (**Enhanced**). Reviewers scored what the outputs did, not how the prompts sounded.

**On the first attempt, Enhanced won four tasks, tied one and lost three.** It caught a paste error and saved a joke that disappeared from a poster. Its first 3D attempt didn't deliver a viewer at all.

| Which comparisons count? | Enhanced wins | Ties | Raw wins |
|---|---:|---:|---:|
| First pair for each task | 4 | 1 | 3 |
| Every pair with two new generations, including retries | 17 | 1 | 19 |
| Last pair for each task | 8 | 0 | 0 |

These rows overlap. **The last row is a tuning result, not a prediction.** We kept the first four wins and worked on the other tasks until a fresh pair favoured Enhanced. The tasks were known throughout. Three modes also changed generation model between the first and last pair. This first study had no held-out evaluation.

[Read the original requests and rewrites](prompts.md) · [See all 67 scorecards and timings](scores.md) · [Download the data](results.json) · [Recount the results](#recount-the-results)

**[Follow-up: rough prompts](rough/)** uses different tasks and first attempts only. See the [eight new pairs](rough/pairs.md) and [nine three-way comparisons](rough/trios.md). Those scores are not included in the table above.

## Compare the outputs

Each pair below is **Raw → Enhanced**, out of 100. All first pairs used Opus 5.5 Medium. The last column gives the count of pairs in which each side was generated anew. Repeated attempts on the same task are not independent samples of new tasks.

| Mode | Task | First pair | Last pair | Last generator | Fresh pairs |
|---|---|---:|---:|---|---:|
| [Fast](#fast) `::ef` | Paste an invite from chat | 88 → 92 | Same | Opus | 1 |
| [Full](#full) `::e` | Run a movie poll on one phone | 91 → 91 | 93 → 96 | Opus | 2 |
| [Max](#max) `::em` | Export an afterparty poster | 85 → 91 | Same | Opus | 1 |
| [Video](#video) `::ev` | Make a 15-second showreel | 87 → 80 | 74 → 89 | Sonnet | 12 |
| [Design](#design) `::ed` | Switch voice rooms | 85 → 88 | Same | Opus | 1 |
| [Game](#game) `::eg` | Deliver tea before it cools | 91 → 85 | 66 → 88 | Sonnet | 12 |
| [Polish](#polish) `::ep` | Clarify the offline screen | 71 → 84 | Same | Opus | 1 |
| [3D](#3d) `::e3` | Orbit a neighbourhood tea house | 82 → 0 | 75 → 86 | Sonnet | 7 |

“Same” means the first pair was also the last, not a second win. The examples below show the last pair unless a round is named. Select any still to inspect it at a larger size.

### Video

> make a dynamic 15-second motion graphics video that shows what an incredible motion designer you are with showcasing our Project, like it's your showreel for a résumé. go all out.

[Raw film (MP4)](assets/video-raw.mp4?raw=true) · [Enhanced film (MP4)](assets/video-enhanced.mp4?raw=true) · [Both rewrites](prompts.md#video) · [Scores and render times](scores.md#video)

**Raw on the left, Enhanced on the right.** Same 4.40–8.40 seconds, sampled from the finished films at 15 fps.

![Raw builds an invitation tree and cuts to a montage. Enhanced turns the tree into the runner along a hallway.](assets/transition.webp)

- **4.40–5.95 s:** Raw makes it easier to see who invited whom. It also shows the actual chat interface more clearly at 10.50–11.65 s.
- **5.33–6.80 s:** Enhanced turns a branch of the invitation tree into the pattern of a carpet. The camera follows it into the hallway. Both reviewers singled out this transition.
- **9.50–10.25 s:** The lamp reveal exposes the right edge of the Enhanced scene. Raw led on technical finish (5 vs 4.5) and product clarity (13 vs 12.5). Enhanced won on motion, transitions, type and pacing, including a longer hold on the closing line.

| Round 26 | Raw | Enhanced |
|---|---:|---:|
| Rewrite | — | 17.4 s |
| Generate | 322.9 s | 348.1 s |
| Render | 202.1 s | 116.1 s |
| Blind reviewer 1 | 73 | 90 |
| Blind reviewer 2 | 75 | 88 |

The local masters were 1920×1080 H.264 at 60 fps. Both decoded to 900 frames, with 15.000 s each of picture and audio. Edge recorded no dropped or corrupted frames at normal speed on these two exports. Rendering used six parallel CPU workers, four subframes and an 87.5% CPU cap. The downloads are 960×540 viewing copies at the original frame rate with the original AAC streams. These are different films; the render times do not measure the speed of the plugin.

Enhanced lost **nine of twelve** fresh Video pairs. Four Enhanced attempts across the full history produced no playable film, including three Enhanced-only revisions. No one repaired those outputs for scoring.

### Game

**A loss worth keeping: round 17.** Raw won 82–74. The Enhanced neighbourhood offered more routes, but the game corrected a rejected tea order for the player. Raw made the mistake and the next move easier to understand.

| Raw · round 17 | Enhanced · round 17 |
|:---:|:---:|
| ![Raw game with six doors and order cues](assets/game-17-raw.jpg) | ![Enhanced game with a top-down square and route choices](assets/game-17-enhanced.jpg) |

**Round 19.** The Enhanced game explained which glass was wrong and let the player choose a replacement. A phone run ended with six deliveries, one rejection and 99 in-game points. Raw offered more interesting street crossings, but it was hard to tell when a delivery had registered. Enhanced still obscured pending requests during refills.

| Raw · end of round | Enhanced · end of round |
|:---:|:---:|
| ![Raw recap showing one successful delivery](assets/game-raw.jpg) | ![Enhanced recap naming the wrong order and best delivery](assets/game-enhanced.jpg) |

The two games award points differently. The figures on screen are **not** the benchmark scores. We also kept round 13, where Raw went blank after Start and scored 10. The final pair used a working Raw game. [Game history](scores.md#game)

### 3D

Raw built a richer street, but a tree hid the tea house on first load and at several angles. Enhanced kept the building visible during orbit, zoom and touch rotation. Its rear service area rewards a turn, though the base looks suspended and one side wall is sparse.

| Raw | Enhanced |
|:---:|:---:|
| ![Opening view blocked by an orange tree](assets/3d-raw.jpg) | ![Opening view of the compact tea house](assets/3d-enhanced.jpg) |
| ![Unobstructed Raw frontage after rotating](assets/3d-drag-raw.jpg) | ![Rear entrance and service table after rotating](assets/3d-drag-enhanced.jpg) |

The second row shows the same step in the drag sequence, not the same camera angle. The last Enhanced model took **1,126.8 s** to generate versus **490.3 s** for Raw. This was its only win in seven fresh 3D pairs. [3D history](scores.md#3d)

### Max

Both tools were given the same gathering and edited anecdotes. Raw had the more inventive composition but lost the second joke entirely in its square export. Enhanced preserved both stories, then turned them into guest awards. Its small award descriptions are harder to read. These are the **exported posters**, not editor previews.

| Raw | Enhanced |
|:---:|:---:|
| ![Raw square poster with one surviving anecdote](assets/max-raw.jpg) | ![Enhanced square poster with two anecdotes and individual awards](assets/max-enhanced.jpg) |

### Design

Raw made it easier to find friends and inspect a destination before joining. Enhanced switched immediately, updated both room counts and preserved the draft. After disconnecting, we could rejoin by keyboard in Enhanced. The recorded keyboard attempt in Raw never opened the room sheet.

| Raw | Enhanced |
|:---:|:---:|
| ![Raw room chooser with search and friend filters](assets/design-raw.jpg) | ![Enhanced voice sheet with live occupancy and friend shortcuts](assets/design-enhanced.jpg) |

### Polish

The untouched offline page scored **68**. It fit a small window best but barely acknowledged Retry. Raw made the connection diagnosis more explicit. Enhanced showed a pending state and explained the automatic retry. Both replacements could report a previous failure that the navigation record did not support. All three had the same disconnected-click recovery problem.

| Original · 68 | Raw · 71 | Enhanced · 84 |
|:---:|:---:|:---:|
| ![Original page after keyboard retry](assets/polish-original.jpg) | ![Raw page while retry is pending](assets/polish-raw.jpg) | ![Enhanced page while retry is pending](assets/polish-enhanced.jpg) |

### Full

Both movie polls restored progress after reopening and tallied the votes correctly. Enhanced made the final handoff, a tie, a runoff and a clean reset clearer. Raw required a separate confirmation and hid the selection on the receipt, a better privacy choice on a shared phone.

| Raw | Enhanced |
|:---:|:---:|
| ![Raw poll after a one-to-one tie](assets/full-raw.jpg) | ![Enhanced poll with an explicit runoff option](assets/full-enhanced.jpg) |

### Fast

The helper was invoked on [21 inputs](fast-observations.json). Both versions removed stray punctuation. The entire four-point difference came from rejecting a code embedded in a longer word. Both still accepted an unrelated URL and silently selected the first of two codes. The example digits and Yuva domain below are anonymized.

| Pasted text | Raw returned | Enhanced returned | Expected |
|---|---|---|---|
| `(https://yuva.example/i/X2DA-65B8)` | `X2DA-65B8` | `X2DA-65B8` | `X2DA-65B8` |
| `buX2DA-65B8zz` | `buX2DA-65B8zz` | Empty | Empty |
| `https://example.org/rooms/X2DA-65B8` | `X2DA-65B8` | `X2DA-65B8` | Empty |
| `Davet: X2DA-65B8 veya P6K1-5XM9` | `X2DA-65B8` | `X2DA-65B8` | Empty |

## What changed during tuning?

- **Full:** use the project's interaction patterns and language, make initial actions reliable and avoid imposing an architecture without evidence.
- **Game:** keep consequential decisions with the player. Explain what happened where it happened, and make a failed action recoverable.
- **3D:** prioritize a working viewer, a legible silhouette and clear sightlines through the orbit before adding detail. Check the whole frame, including foreground and background layers.
- **Video:** follow one legible transformation, give important text time to land and check whether every scene can be drawn independently. Video and Game no longer prescribe audio when the user hasn't asked for it. The generator can still choose to add it.

Fast, Max, Design and Polish did not require mode edits. [Full change](https://github.com/ataberkus/prompt-enhancer/commit/060c4ec1834af7e0b1357cb1193669db8dc75650) · [Game, 3D and Video changes](https://github.com/ataberkus/prompt-enhancer/commit/edfba41e0b9c76190312896f2ae7a210b5982ef9) · [First and last rewrites](prompts.md)

## How we compared the outputs

1. **Fix one task and rubric per mode.** The original request set the criteria. Extras invented by the rewrite earned no automatic credit. Each rubric totals 100. The original Polish page was a separate reference, not an extra Raw attempt.
2. **Generate separately.** The two sides had separate output directories, the same read-only Yuva project and available assets, the same execution instructions, generator and Medium effort. Raw received the original request. Enhanced received the mode's rewrite with project context. No generated work was passed to the other side or hand-fixed. The first Raw video was already underway when the study expanded.
3. **Exercise the result.** We invoked the parser, interacted with the pages, reopened the poll, inspected exported images, played the games and orbited the models. [Scorecards](scores.md) describe the tasks and inputs. GPT-6.3 Astra Max reviewers received the original request, rubric and labelled observations without the Raw/Enhanced assignment. These are model judgments, not a user study. Non-video tasks had one reviewer. Video used two, with opposite presentation orders on paired runs; their scores were averaged.
4. **Record the difference between scoring and export checks.** Early Video scores used decoded frames for completed films. From round 11, reviewers scored matched browser captures before encoding. For the last pair they saw 225 evenly spaced captures per film, consecutive-frame bursts and details. Those technical scores were provisional. The subsequent MP4 checks and playback observations above did not replace the blind scores. No claim about subjective audio quality follows from the timing measurements.
5. **Keep unsuccessful attempts.** There were 37 fresh pairs, 30 Enhanced-only revisions against frozen controls, and one untouched Polish reference: **105 scored entries**. Five other runs stopped before scoring. Changing generator started a new comparison with its own control. The history includes Opus 5.5, Sonnet 5.5 and GPT-6.3 Astra. The mix of tasks, model switches, repeated tuning and stopping after wins rule out treating these counts as a general success rate.

## Recount the results

From the repository root, run this in Node. It only reads the saved data. It does not call a model or execute generated code.

```js
const { rounds, tasks } = require('./benchmarks/yuva/results.json');
const pairs = rounds.filter(r => r.raw);
for (const rows of [pairs.filter(r => r.round === '01'), pairs,
                    pairs.filter(r => r.round === tasks[r.mode].lastPair)]) {
  const d = rows.map(r => r.enhanced.score - r.raw.score);
  console.log({ wins: d.filter(x => x > 0).length, ties: d.filter(x => x === 0).length,
                losses: d.filter(x => x < 0).length });
}
```

[results.json](results.json) includes criterion weights, anonymous labels, individual votes, timings, failure notes and fingerprints. `points` follows the listed criterion order. A missing template fingerprint for Video 01 is recorded as `null`. The publisher resized poster exports and made film viewing copies for GitHub. The private Yuva checkout, generated source trees, original media masters and local logs are not distributed. You can audit the arithmetic and inspect the examples, but this is not a fully reproducible public fixture. The [earlier code benchmarks](../) have their own replay instructions and are not included in these totals.
