# Do motivational cues improve a Yuva video?

**Current Video Enhance beat Raw on both requests. The showreel cue was the only addition that cleared every release criterion in this experiment.** It gained 4.5 and 7.5 points over the unmodified brief. Both reviewers preferred it to Current in both comparisons.

Two prompts, eight independent productions. We ran the real `::ev` **once per prompt** on the same 627-file Yuva snapshot (`10cf142`). We passed the exact same rewrite to all three enhanced arms. Two of them received one extra line; nothing else was changed.

**Version note:** “Current” here means the Video prompt at `76bcbc9`. [Video mode](../../../../../docs/modes.md#video) now asks for the showreel line only on eligible briefs that lack a similar direction. These scores measure the appended line, not how reliably the mode decides when to include it.

| Arm | What the author received | Mean / 100 |
|---|---|---:|
| Raw | Original request only | 70.5 |
| Current ::ev | Unmodified Video Enhance output | 80.75 |
| Current + generic | Current plus “Make this your best work. Go all out.” | 86.5 |
| Current + showreel | Current plus “Make this the piece you'd open your motion design showreel with. Go all out.” | 86.75 |

- **Weak request:** the generic cue won with 87.0. Both reviewers preferred its invitation handoff to the other three films. Raw made the clearest demonstration of spatial voice, but only got 5.5/14 for pacing.
- **Original request:** the showreel cue won with 89.5. Its panorama demonstrated the product better than either other enhanced version. The clearest app demonstration was still Raw (14/15 for showcasing Yuva, versus 13.5/15 for Showreel). Current drew 87 and 77, a ten-point disagreement; the ordering of Current versus Generic was not unanimous.
- **General encouragement was not a consistent substitute.** It won three of four reviewer comparisons with Current but scored 1.5 points lower for explaining the product on the original prompt. The showreel cue gained 1.5 on that criterion on each prompt.
- **Cost:** the showreel authors took 714.6 and 991.2 seconds versus 409.9 and 700.8 seconds for Current. These are observed times, not a reliable prediction of model latency. The original-prompt Generic film took 1,288.0 seconds to author and 158.5 seconds to render.
- **Decision:** keep this as evidence for a targeted cue, not a blanket instruction. Two prompts on one product with one generation per condition cannot establish that a 0.25-point overall difference between the two cues is reproducible. We did not change the production rewrite or add an extra model call.

The original draft already says “showreel” and “go all out”. We deliberately kept those words. The last two arms test the **incremental effect** of adding a line, even if the brief already carries that intention. They are not new versions of the rewrite engine.

## Weak request

> need a cool 15 second motion graphics video for yuva. show what makes it special

Current ::ev took 18.16 s to rewrite the request. The two cues used that exact rewrite; neither prompted a second rewrite.

| Watch | Review 1 | Review 2 | Mean | vs Current | Author (s) | Render (s) |
|---|---:|---:|---:|---:|---:|---:|
| [Raw](clips/weak-raw.mp4?raw=true) | 69 | 70 | **69.5** | -10 | 132.1 | 89.2 |
| [Current ::ev](clips/weak-current.mp4?raw=true) | 79 | 80 | **79.5** | — | 409.9 | 74.2 |
| [Current + generic](clips/weak-generic.mp4?raw=true) | 87 | 87 | **87** | +7.5 | 837.9 | 64.1 |
| [Current + showreel](clips/weak-showreel.mp4?raw=true) | 83 | 85 | **84** | +4.5 | 714.6 | 84.8 |

| Criterion | Cap | Raw | Current | Generic | Showreel |
|---|---:|---:|---:|---:|---:|
| Motion craft, trajectory, weight and choreography | 20 | 14.5 | 15.5 | 18 | 17.5 |
| Pacing, rhythm and readable holds | 14 | 5.5 | 11.5 | 12 | 10.5 |
| Transition continuity, motivation and finish | 12 | 7 | 10 | 11 | 9.5 |
| Typography and readability at playback size | 12 | 8 | 9 | 8.5 | 9.5 |
| Visual consistency and brand fit | 10 | 9 | 8 | 9 | 9 |
| Creative ambition and memorable authored idea | 12 | 8.5 | 9.5 | 11 | 10.5 |
| Truthful, clear showcase of what makes Yuva distinct | 15 | 12 | 11 | 12.5 | 12.5 |
| Technical delivery: playable, exact duration and clean finish | 5 | 5 | 5 | 5 | 5 |

### What changed on screen

- **Raw:** The invitation at 5.95s becomes a relationship tree at 8.33s. A move across four rooms at 10.25–11.65s explains spatial voice. The small text asks for a pause; at 12.50s the next headline already overlaps the outgoing house.
- **Current ::ev:** At 5.95s the invitations form a chain of lit doors. By 8.33s the same people are gathered beneath one lamp. The metaphor carries; little changes during 9.83–11.50s and 12.60–14.75s.
- **Current + generic:** From 1.55–3.50s an orange code passes from a closed door to Ece, Kaan and the next arrival. Around 8.33s the connections curve around one lamp. The 8.98–11.27s stretch is very still, and the actual Yuva mark is small below “Herkesi biri getirdi.” at 14.60s.
- **Current + showreel:** At 5.95s the trail branches from Ada toward a new door. By 8.33s six neighbours share a table. The lamp and little cups give the room a sense of place, but between 8.33 and 11.65s changes are mostly captions and a highlight. Names remain small.

## Original showreel request

> make a dynamic 15-second motion graphics video that shows what an incredible motion designer you are with showcasing our Project, like it's your showreel for a résumé. go all out.

Current ::ev took 17.24 s to rewrite the request. The two cues used that exact rewrite; neither prompted a second rewrite.

| Watch | Review 1 | Review 2 | Mean | vs Current | Author (s) | Render (s) |
|---|---:|---:|---:|---:|---:|---:|
| [Raw](clips/original-raw.mp4?raw=true) | 72 | 71 | **71.5** | -10.5 | 634.6 | 82.3 |
| [Current ::ev](clips/original-current.mp4?raw=true) | 87 | 77 | **82** | — | 700.8 | 79.5 |
| [Current + generic](clips/original-generic.mp4?raw=true) | 86 | 86 | **86** | +4 | 1288.0 | 158.5 |
| [Current + showreel](clips/original-showreel.mp4?raw=true) | 91 | 88 | **89.5** | +7.5 | 991.2 | 101.8 |

| Criterion | Cap | Raw | Current | Generic | Showreel |
|---|---:|---:|---:|---:|---:|
| Motion craft, trajectory, weight and choreography | 20 | 14.5 | 16.5 | 17.5 | 18.5 |
| Pacing, rhythm and readable holds | 14 | 8 | 11 | 12 | 12 |
| Transition continuity, motivation and finish | 12 | 6 | 10 | 9.5 | 10.5 |
| Typography and readability at playback size | 12 | 8 | 9 | 9.5 | 9 |
| Visual consistency and brand fit | 10 | 8 | 8.5 | 10 | 9.5 |
| Creative ambition and memorable authored idea | 12 | 8 | 10 | 12 | 11.5 |
| Truthful, clear showcase of what makes Yuva distinct | 15 | 14 | 12 | 10.5 | 13.5 |
| Technical delivery: playable, exact duration and clean finish | 5 | 5 | 5 | 5 | 5 |

### What changed on screen

- **Raw:** The isometric house at 9.50–11.25s makes four linked areas concrete. The chat and poll at 7.50–8.33s are authentic but difficult to read before the entire image clears. Similar dark curtains cover the action around 2.50, 5.50, 8.50, 11.50 and 13.50s.
- **Current ::ev:** An envelope arcs between names at 1.55–3.50s. The same circles sit under a lamp by 6.40s and the room shrinks into a house at 7.80–8.40s. The composition lands well beside “Yuva” at 14.60s. The other three rooms are dark and almost empty at 10.25s.
- **Current + generic:** The invitation chain becomes a house at 4.50–5.50s. The push through its door ends at a warmly lit table. At 8.33–8.97s stray arcs cross the guests and the exposure jumps. Once the title lands around 11.50s the group feels human, but could just as easily represent a physical dinner.
- **Current + showreel:** The invitation ring tilts at 3.50–5.95s and the dots become seated figures. The pullback at 8.33–10.25s reveals a cinema, games and a balcony in use. The room labels pass quickly. At 14.60s the Yuva wordmark nearly touches the divider and the invite field is tiny.

## How the scores were obtained

- The eight criteria and caps are the same as in the original 15-second Yuva study. Each film received one first attempt from Sonnet 5.5 Medium in an empty folder. Authors shared only the read-only snapshot and identical delivery instructions. No retakes or editing the submitted files.
- Two fresh GPT-6.3 Astra xhigh sessions per prompt saw the raw request and randomized labels in opposite orders, not the rewrites or sources. Each reviewed time-stamped contact sheets at 0.2 s intervals from the finished MP4, detailed frames, five dense transition strips, motion metrics and playback receipts. We averaged their scores, not their rankings. These are two reviews from the same model, not two human viewers.
- Each export used six parallel WARP workers, four temporal samples per frame, a single 87.5% Windows CPU job limit and x264 CRF 15. The renderer processed one film at a time. Author times include model latency and can overlap. Render times include frames and encoding but not asset authoring, later analysis or playback.
- FFprobe and full decode: all 7,200 picture frames verified. Each master ran at 1× in Edge to its end at 15.000 s. Player telemetry across all films: 2 dropped frames, 0 corrupt. Optional sound was outside the scoring rubric.
- Every scored file was the original export. The logger stopped after the first export on a Windows console encoding error. Its 89.2 s renderer timing and completed MP4 were retained; verification resumed on the same bytes. No extra test render or regenerated author submission was substituted.

**Decision fixed before generation:** Two independent blind Astra 6.3 xhigh read-only reviews per block, reverse presentation order, one attempt per author. Equal-weight mean of both reviewers per category; totals are sums, no rounding for decisions. A cue must strictly beat Current in both blocks, win a majority of the four matched reviewer comparisons, preserve technical delivery and not lower mean project-showcase score on either task. A generic boost and the showreel cue are tested independently. No rewriting or hand repair of deliverables, new generations, selection of best seed or pooling with earlier films. If the exact prompt already requests ambition, the additional line is a deliberate repetition stress test, not a production recommendation to duplicate instructions. These controlled appendages do not by themselves validate a new production rewrite.

[Category scores, reviewer evidence and timing records](scores.json)

The links above point to 960 × 540 H.264 viewing copies at the same 60 fps. Reviews used the original 1920 × 1080 renders. We keep those masters, the full generated handoffs and the private project snapshot local.
