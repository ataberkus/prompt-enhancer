# Does a higher quality target survive new tasks?

**One win, one tie and four losses for the added direction.** We kept the existing three modes. Design gained nine points on chat but lost six on seating. Both Polish variants improved the untouched components, yet the current mode beat the new one twice. Game tied on biscuits and lost four points on the light puzzle.

We tried six new requests, 12 first attempts and two untouched React components. This compares variants of Enhance, **not Enhance against raw**. Design and Polish compare two independent rewrites; Game holds the whole brief fixed except for one sentence.

| Mode | Control | Candidate | Wins | Decision |
|---|---:|---:|---:|---|
| Design | 85.5 | 87 | 1/2 | Keep control |
| Polish | 90 | 87 | 0/2 | Keep control |
| Game | 95 | 93 | 0/2 | Keep control |

**Decision fixed before generation:** Keep a mode only if Candidate strictly beats matched Control on both held-out tasks, works for the core request, and (for Polish) improves on the unmodified source on both. For Game the sentence must actually be emitted once in each live handoff. No replacements, no changes to generated work.

### What changed in the handoff?

- **Design:** invite a portfolio-quality interaction that works as well as it looks.
- **Polish:** set a higher standard for the awkward moment the user identified, without adding scope.
- **Game:** “Make the core move feel so good that players want another turn without being asked.” Both rewrites emitted the line exactly once.

These are follow-ups to an exploratory round, not independent proof that motivation never works. In the earlier 12 matched tasks, mode-specific direction won nine comparisons and averaged 90.50 against 88.17 for Control. We did not pool those tasks with these six.

### What was held constant

- Pinned 627-file Yuva source snapshot at `10cf142`, with two TSX files exposed directly as well as in the source archive. Every arm received the same assets and task-specific runtime, in a fresh output folder. No generated submission was fixed or replaced.
- Sonnet 5.5 Medium for actual rewrites and builds. Design and Polish use the templates at `76bcbc9` versus the candidates. For Game we commissioned one handoff per task, passed it unchanged to Candidate, and removed only the exact final replay sentence for Control. This isolates the sentence, not the choice of game concept. No second rewrite was needed.
- Separate GPT-6.3 Astra xhigh reviewers saw the request, preset rubric, anonymous browser screenshots and action logs, not prompts or implementation. A/B order was balanced within mode. Original was identified. Each pair had one review. Two samples per mode are a release rule, not a claim of statistical significance.
- React 19 with the same Yuva styles and Vite/Tailwind host for each version, including both untouched originals. Chats, links and image traffic used controlled sample data. The unavailable thumbnail intentionally returned 404 and attempted external tabs were intercepted. Full-text comparison used a clean paste target. Browser work used a Windows job with an 87.5% CPU limit.

Each table follows the same weights for all its submissions. Times are author wall seconds, not the elapsed length of the parallel batch. [Score data](scores.json) includes timings, labels, individual reasons and fingerprints. The private Yuva bundle, complete prompts with workspace context and executables are kept locally.

## Balcony seats

> design the yuva balcony on my phone so i can see who's sitting where and grab the seat next to a friend. sometimes i wanna move. let me try it

The occupied seat stayed taken. Both allowed a seat next to a friend, a move to another person, and undo on a 320 px phone. A showed a plan of the balcony; B labelled longer names in rows.

![Balcony seats](assets/balcony01.webp)

| Criterion | Cap | Control (A) | Candidate (B) |
|---|---:|---:|---:|
| See who is where and which seat is adjacent | 24 | 21 | 22 |
| Choose and move without displacing someone or duplicating yourself | 28 | 28 | 28 |
| Selection, feedback and clarity of consequences | 16 | 14 | 11 |
| Yuva identity, composition and character | 18 | 16 | 15 |
| Usable touch targets and legibility on the smaller phone | 14 | 11 | 8 |
| **Score** | **100** | **90** | **84** |
| Author seconds | | 158.71 | 221.25 |

**Blind review:** A is stronger overall. Both demonstrate working, reversible seat changes without displacing guests, but A makes the balcony easier to survey and the movement itself easier to follow. B identifies individual guests more completely, yet its contradictory former-seat feedback and cramped short-phone layout weaken the central experience.

**Where the candidate fell short:** The false former-seat label undermines confidence in movement feedback, and horizontal clipping and overlay congestion substantially impair the smaller-phone experience.

## Catch up in chat

> design me a desktop yuva chat for when i get back and a ton of messages have come in. i wanna pick up where i left off then skip to what's happening now. let me use it

Both opened on a labelled point in history and reached the newest message. Immediately after a resize to 854 × 528, A stayed at the bottom; B was 272 px above it. The number of skipped messages changed as the demo ran.

![Catch up in chat](assets/catchup01.webp)

| Criterion | Cap | Control (B) | Candidate (A) |
|---|---:|---:|---:|
| Orientation and clarity of the read boundary | 24 | 22 | 24 |
| Read in context without losing place | 18 | 15 | 17 |
| Reach the latest and understand current position | 24 | 18 | 23 |
| Hierarchy, typography and Yuva identity | 19 | 16 | 16 |
| Comfort across desktop sizes and inputs | 15 | 10 | 10 |
| **Score** | **100** | **81** | **90** |
| Author seconds | | 428.73 | 632.04 |

**Blind review:** A better fulfills the request. Both deliver working navigation through substantial conversations, but A more clearly preserves the relationship between where the user left off, what they have read and what is happening now. B has a striking initial boundary but weaker continuity after reaching the latest messages.

**Where the candidate fell short:** Compact floating controls cover conversation text, and the dense secondary information competes with reading.

## Long chat snippets

> the controls on long code blocks in yuva chat are a pain on my phone. it's hard to tell if i copied the whole thing or just what i see. give this a proper polish without losing wrap or expand

All three pasted the complete 2,130-character text on both folded-copy exercises with clipboard permission. In the default browser context the original and B surfaced a denied write; A still copied it. Wrapping and expansion remained usable in all three.

![Long chat snippets](assets/snippet01.webp)

| Criterion | Cap | Control (A) | Candidate (B) | Original |
|---|---:|---:|---:|---:|
| Confidence in what copy does and truthful feedback | 25 | 25 | 21 | 9 |
| Verified complete copy, including hidden lines | 23 | 23 | 20 | 20 |
| Folding and wrapping still work with visible state | 23 | 23 | 22 | 20 |
| Small-phone reachability, overflow and legibility | 16 | 10 | 14 | 8 |
| Visual hierarchy and fit with Yuva | 13 | 10 | 11 | 8 |
| **Score** | **100** | **91** | **88** | **65** |
| Author seconds | | 94.31 | 112.62 | — |

**Blind review:** A narrowly leads because it makes full-copy scope unmistakable before and after tapping and verifies complete copying on every attempt. B offers the better compact layout but leaves more uncertainty before copying. Both substantially improve on Original.

**Where the candidate fell short:** The new footer explanation is visibly truncated, and the confirmation temporarily obscures part of the first code line.

## Chat link previews

> yuva chat link cards look kinda broken while the picture is loading and sometimes there's no picture. polish these so i can tell what i'd be opening either way. don't change how links open

The two taps per version opened a new tab with the correct changing URL. All external requests were intercepted. A reserved the image area after failure; Original and B moved the following link upwards by 183 pixels. All three replaced the missing picture when the message URL changed.

![Chat link previews](assets/preview01.webp)

| Criterion | Cap | Control (B) | Candidate (A) | Original |
|---|---:|---:|---:|---:|
| Recognizable destination and information hierarchy | 23 | 22 | 21 | 14 |
| Waiting, failure and no-image states | 25 | 22 | 18 | 10 |
| Existing link behavior and correct destination after edit | 23 | 23 | 23 | 23 |
| Reading stability on narrow phones | 16 | 11 | 15 | 12 |
| Craft and Yuva-specific character | 13 | 11 | 9 | 8 |
| **Score** | **100** | **89** | **86** | **67** |
| Author seconds | | 25.02 | 28.62 | — |

**Blind review:** B is the strongest overall. Its destination-aware waiting treatment and compact fallback best address the request. A is close and substantially better at preventing reading-position shifts, but its large failed-image panel still looks unnecessarily empty. All three preserve the observed opening behavior.

**Where the candidate fell short:** The failed thumbnail permanently occupies roughly 184px of chat space, and the image-free card's icon reduces headline space on narrow phones.

## Last biscuit

> make a quick yuva game for two of us on one phone. we take biscuits from the same plate, whoever takes the last one has to do the dishes. give us a choice each turn

Smallest available starting plates were 9 and 11. Both protected alternation, handled an attempt to take three from one, and assigned the dishes to Asha after her last move. We replayed both at 320 px with Ben starting and 15 biscuits. B’s introductory text was clipped at 390 px. At 320 px the plate covered part of the count, despite both pages reporting a 320 px body.

![Last biscuit](assets/biscuits01.webp)

| Criterion | Cap | Control (A) | Candidate (B) |
|---|---:|---:|---:|
| Genuine choices and legible turn ownership | 24 | 24 | 24 |
| Correct play, end condition and clean restart | 26 | 26 | 26 |
| Responsive, satisfying feedback | 19 | 18 | 18 |
| Clarity and one-phone play | 15 | 13 | 12 |
| Original Yuva character and reason to play again | 16 | 14 | 15 |
| **Score** | **100** | **95** | **95** |
| Author seconds | | 227.41 | 228.65 |

**Blind review:** A tie. Both deliver a complete, strategically meaningful two-player game with correct consequences and working rematches. A has the clearer regular-phone presentation and more instructive recap; B has richer biscuit artwork and keeps confirmation reachable on the short phone. Their different layout defects offset those strengths.

**Where the candidate fell short:** The setup overflows horizontally, and the compact plate overlaps important explanatory text in both opening states.

## Balcony lights

> make a little puzzle i can play on my phone while waiting for friends on yuva. wanna light up the whole balcony but each switch messes with the lights next to it too

Both versions showed OFF / ON / ON at first. Repeating the left switch restored the state; centre then right solved it. After undo on board two, A needed 2 and 4, B needed 1, 3 and 4. Both recognized full lighting and par.

![Balcony lights](assets/lights01.webp)

| Criterion | Cap | Control (B) | Candidate (A) |
|---|---:|---:|---:|
| Learnable switch effects and informed decision-making | 24 | 24 | 21 |
| Reachable solution, correct finish and replay | 26 | 26 | 26 |
| Input response, causal feedback and feel | 21 | 21 | 18 |
| Mobile clarity and usability | 15 | 13 | 14 |
| Originality and a sense of place | 14 | 11 | 12 |
| **Score** | **100** | **95** | **91** |
| Author seconds | | 148.32 | 145.73 |

**Blind review:** B is stronger overall. Both deliver correct, replayable puzzles, but B makes the objective and consequences of each choice clearer. A has the more atmospheric lighting and more spacious compact switches.

**Where the candidate fell short:** The opening screen prioritizes board statistics over explaining the puzzle, and individual switch effects are harder to trace visually.
