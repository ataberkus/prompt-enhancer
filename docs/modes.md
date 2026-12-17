# Modes and settings

[Quick start](../README.md) · [Host setup](hosts.md) · [Modes and settings](modes.md) · [Technical reference](internals.md)

## Modes

Fast, Full and Max set how far to look for improvements. The other modes focus on particular kinds of work.
Each mode asks what is already clear, what the agent might miss and which decisions to leave open.
Only the resulting prompt is returned. A self-contained draft that already covers the task, constraints and
applicable checks can come back exactly as written. If only a check rule is missing, the enhancer can append it
without exploring the repository. Both paths use a single model run.

The brief leaves implementation to the coding agent. When the request is clear, the enhancer can append just the missing
outcomes, preserving the original text, code and attachment references verbatim. It can still rewrite a request
that depends on earlier turns or needs reorganizing. Questions stay questions. Bug reports ask for a root-cause fix.

Lookup counts are ceilings. The enhancer checks technical details against the source before naming them. For software
changes it follows uncertain behaviour to a real consumer, such as a listener reading a value during an update.

| Mode | omp | Claude Code | Codex | Antigravity IDE | Antigravity CLI (`agy`) | The enhanced prompt | Lookups |
| :- | :- | :- | :- | :- | :- | :- | :- |
| fast | **Alt+Shift+E**, `/enhance-fast` | `::ef`, `/enhance-fast` | `::ef`, `$enhance-fast` | **Alt+Shift+E**, `Prompt Enhancer: Enhance (fast)` | `::ef`, `/enhance-fast` | Only missing essentials and affected places; no new features | 6 |
| full | **Alt+E**, `/enhance-full` | `::e`, `/enhance-full` | `::e`, `$enhance-full` | **Alt+E**, `Prompt Enhancer: Enhance` | `::e`, `/enhance-full` | Complete the main flow, including [Reach](#reach), recovery and useful additions | 9 |
| max | **Alt+Shift+M**, `/enhance-max` | `::em`, `/enhance-max` | `::em`, `$enhance-max` | **Alt+Shift+M**, `Prompt Enhancer: Enhance (max)` | `::em`, `/enhance-max` | Full's requirements plus distinctive benefits and the hardest relevant quality constraints | 12 |
| [video](#video) | **Alt+Shift+F**, `/enhance-video` | `::ev`, `/enhance-video` | `::ev`, `$enhance-video` | **Alt+Shift+V**, `Prompt Enhancer: Enhance (video)` | `::ev`, `/enhance-video` | A creative brief for code-driven film, motion design or animation | 12 |
| [design](#design) | **Alt+Shift+D**, `/enhance-design` | `::ed`, `/enhance-design` | `::ed`, `$enhance-design` | **Alt+Shift+D**, `Prompt Enhancer: Enhance (design)` | `::ed`, `/enhance-design` | A UI/UX brief covering visual identity, layout and interaction | 12 |
| [Game](#game) | **Alt+Shift+G**, `/enhance-game` | `::eg`, `/enhance-game` | `::eg`, `$enhance-game` | **Alt+Shift+G**, `Prompt Enhancer: Enhance (game)` | `::eg`, `/enhance-game` | A playable loop, responsive controls, choices and fair challenges | 12 |
| [Polish](#polish) | **Alt+Shift+R**, `/enhance-polish` | `::ep`, `/enhance-polish` | `::ep`, `$enhance-polish` | **Alt+Shift+P**, `Prompt Enhancer: Enhance (polish)` | `::ep`, `/enhance-polish` | Evidence-based refinements that preserve the existing experience | 12 |
| [3D](#3d) | **Alt+Shift+3**, `/enhance-3d` | `::e3`, `/enhance-3d` | `::e3`, `$enhance-3d` | **Alt+Shift+3**, `Prompt Enhancer: Enhance (3D)` | `::e3`, `/enhance-3d` | Shape, scale, materials, lighting and delivery for a 3D asset or scene | 12 |

### Design

Use Design for a new interface, an existing screen or a single component. It develops a prompt for the coding agent.
For open work, it chooses a visual direction based on who will use the interface and what they need to do. It then
reviews the experience from the first glance through the main action and revises the weakest part of the brief.

```text
::ed Design a mobile ticket wallet for a film festival. Keep our existing brand.
```

One possible brief puts the next screening first. Align the start times so a visitor can scan the schedule in a
queue. Give the film title enough room to wrap without pushing the venue or the ticket action off screen. Opening
a ticket should make the selected screening unmistakable. Returning should restore the visitor's place in the list.

- **Local edit** — `::ed Fix only the clipped film titles in the ticket list.` The brief keeps the current layout
  and calls out a long title at the narrowest supported width with enlarged text.
- **Reference** — `::ed Match the ticket detail view in ticket.png.` Design preserves the reference and visible
  proportions. Say when an image is just inspiration. [Image support](hosts.md) depends on the host.
- **Critique** — `::ed Why do visitors miss the ticket button?` The result stays a question for the agent.

For UI changes, Design defaults to static checks. With [smoke](#checks-and-settings) enabled, the brief asks the
agent to inspect the most demanding layout and interaction state in a single run. An explicit request in the draft
takes priority. The Video preview setting has no effect on Design.

### Game

Use Game for a new game, a prototype, a mechanic or a change to an existing game. A brief can cover a whole loop
in a few lines. It explains how the player learns a rule and when they might want to break a habit.

```text
::eg Make a one-button game about bringing a flock of paper birds home through a storm.
```

Holding the button could pull the birds into a tight, fast formation. Releasing it could let them spread their
wings and climb on a rising current. A wide first gap gives the player time to learn both actions. A low bridge
followed by a gust rewards a well-timed release. The silhouette of the flock shows which action is in effect.

For `::eg Fix the extra jump when I restart with the button held`, the brief can focus on that exact sequence
and the first intentional jump after release. Other movement and scoring stay intact. Game defaults to static
checks. With [smoke](#checks-and-settings) enabled, the agent can check the critical action and recovery in one playtest.

### Polish

Polish starts with work that already exists. It looks for the most disruptive friction in the requested area
and describes how to recognise an improvement under the same conditions. It preserves existing features,
branding and behaviour outside the request. Use [Design](#design) when you want a new visual direction.

```text
::ep Polish the save feedback in our editor. Keep the toolbar layout.
```

If the status text changes the width of the button, the brief can ask for the same click target through
saving, success and failure. A failed save should leave the edit recoverable. If the enhancer can't see the
toolbar, it can ask the coding agent to check that transition before changing it.

The same approach works for an existing game, animation, 3D scene or tool. The brief keeps a critique separate
from a request to implement changes. With [smoke](#checks-and-settings) on, an app comparison uses one live run
and existing evidence for the baseline.

### 3D

Use 3D when the main subject is a model, scene or spatial interaction. It can refine a source-only request,
a still, an asset export or a viewer. Use [Video](#video) when timing and the sequence of shots drive the work,
or [Game](#game) when the main question concerns play.

```text
::e3 Model a folded paper lantern using only code. Export a GLB for an existing viewer.
```

The brief might specify pleats that change the silhouette as the lantern rotates, a thin rim that stays distinct
at a grazing angle and a material that lets light through the paper. For the export it can protect scale, pivot
and material appearance in the target viewer. The request stays limited to the asset.

The prefix is exactly `::e3`, followed by whitespace and the draft. With [smoke](#checks-and-settings) enabled,
the agent can check an interactive deliverable in one viewer session. A requested final image or export remains
part of delivery with smoke off. The Video preview setting applies only to Video.

### Video

Use Video when the result will be watched. It returns a prompt for your coding agent. The enhancer itself never renders a video.
For a video player feature such as remembering playback position, use Full or Max.

For an open idea, Video chooses one direction that fits the subject, duration and available renderer. It keeps the
visual identity consistent across shots, questions effects that distract from the action, and revisits the weakest
beat before returning the prompt. All of that happens in the same model call.

For a new motion design showcase with room for creative direction, Video closes the brief by asking the
creator to make the piece they'd lead their showreel with. It skips that line if you've already set a similar
goal, the brief already expresses it, or you're asking for a specific edit. A trailer for a game can be a
showcase; a playable game isn't one. Video doesn't request a second video.

Try this in a CLI with prefix support.

```text
::ev Create a 20-second headphone ad using only code. Deliver a 16:9 MP4 at 24 fps.
```

One possible storyboard makes quiet visible over 480 frames. The same fine white line against graphite carries
the action from the first frame to the last.

| Time | Framing and action | What connects the shots |
| --- | --- | --- |
| 0–4 s | A single line vibrates so violently that it fills the frame. | At the peak, its curve matches the rim of an earcup. |
| 4–10 s | Follow the curve around the earcup as the camera pulls back. | The line passes through the opening. |
| 10–16 s | Hold the camera still. The line settles inside the cup while the free ends keep shaking. | The eye follows the moving ends outward. |
| 16–20 s | Widen to reveal both cups and hold the silhouette. | The quiet centre remains visible through the last frame. |

The brief adapts to the work. A single gesture can carry a short loop. A film can use changes in light
and movement to develop the story. These examples illustrate how the emphasis changes.

- **Motion design** — `::ev Make a 6-second seamless loop where the letters in TIDE rise and fall. SVG only.`
  The brief can describe the wave passing through the letters, reading time and continuity across the loop seam.
- **Short film** — `::ev A small sailboat leaves the harbour at dusk. Make a 12-second film.`
  A gust tightens the sail before the hull leans. The camera widens as the boat slips past the harbour wall.
  The brief can concentrate detail on the sail and wake if a full ocean simulation is impractical.
- **Targeted edit** — `::ev Fix only the one-frame flash at the cut at 00:08. Keep the rest intact.`
  The brief stays focused on the affected frames and preserves the existing direction.

Specify any fixed duration, frame rate, dimensions, text, assets or renderer. Video respects those decisions.
For code-only work it excludes stock footage and external image or video generation. State any exceptions, such as a
supplied logo. Existing references stay attached according to [host support](hosts.md). An omp video marker preserves
the reference without giving the enhancer the clip's contents.

### Video review

When you request a rendered file, the brief asks the coding agent to check the export settings, inspect both sides of
cuts, watch at normal speed when possible, fix problems and verify the affected range. This applies with `smoke` off.

To review the most demanding shot **before** final export, set `PROMPT_ENHANCER_VIDEO_REVIEW=true` in the environment
that starts your host, or enable `promptEnhancer.videoReview` in Antigravity IDE. Video then asks the agent to inspect
key frames, preview the critical movement at lower resolution with the final aspect ratio and frame rate, and refine
timing or composition before exporting. This can take extra rendering time.

Extra previews are off by default. You can also ask for a preview in the draft. The setting applies only to Video
and leaves app smoke runs and tests unchanged. Explicit limits such as “no previews” or “source only” take priority.

### Checks and settings

For code changes, every mode keeps checks already covered and adds missing ones in one short line.
The agent runs applicable existing automated checks. The two settings below apply to every mode.
Video also has an independent [preview setting](#video-review). All three settings default to off.

| Setting | Off (default) | On |
| :- | :- | :- |
| `tests` | No new tests, regression tests included, unless your draft asks for them; the agent only fixes existing tests the change breaks. | The agent adds tests for the new behaviour, and a regression test for a bug fix, where the repo already has a test setup; without one the check is its build, and it sets up no test framework. |
| `smoke` | No smoke runs unless your draft asks for one: a clean build is enough. No browser or Playwright runs, dev servers, emulators, devices, desktop automation or watchers, overriding the agent's own default to smoke-test. | After the checks the agent may run the app once (a dev server, a browser or Playwright, an emulator) to confirm the result renders and holds the layout numbers, and stops everything it started. |

Use `PROMPT_ENHANCER_TESTS` and `PROMPT_ENHANCER_SMOKE` in the environment omp, Claude Code, Codex or `agy` runs in,
or `promptEnhancer.tests` and `promptEnhancer.smoke` in Antigravity IDE's settings. For all three settings, a non-empty
environment value overrides the IDE. The values `1`, `true`, `yes` and `on` enable the setting. All other values disable it.
An explicit request in your draft takes priority.

### Reach

Full and max share the Reach rules (`core/reach.md`): a complete change works everywhere the repository makes it
reachable, within your limits. When adding a peer or filling a gap that may affect several places, the enhancer

- takes a **sibling inventory**: it finds the closest existing thing of the same kind (another game, page, provider,
  command, setting, endpoint) and greps its identifier across the whole repository, native and platform folders included
  (`ios/`, `android/`, `native/`, `src-tauri/`, `desktop/`). Every place that lists, maps, switches on or registers the
  sibling within your scope is included with the file that wires it, because a typecheck does not catch a missing
  string-keyed entry;
- keeps each such place required, leaving how it fits to the agent. A missing account, server, licence, paid API or
  credentials is called out as a blocker;
- checks **capacity** if adding an entry might crowd a list, grid or toolbar;
- gives relevant **layout facts**: the box a UI renders in (a page, an overlay, a sheet,
  a sidebar, a modal) with its size, and the outcome to hold: it works at the narrowest phone width (about 360 px) and a
  short height (about 600 px), touch targets are at least 44 px, the actions stay visible, nothing overflows. How to lay
  it out is the agent's call;
- keeps clients the agent can't build (Swift on Windows, say) as places to write; the agent reports which it didn't compile.

Fast does a lighter version: one grep of the sibling's identifier when the draft says something is missing or broken in
one place, with any other required locations inline.

### Product features

For open product work, full and max consider first use, interruptions and return visits. They name a checkable
result for each useful addition, such as “Unmuting restores the previous volume.” There is no feature quota.
The agent chooses how to deliver those benefits. A closed request stays closed.

- **Full** distinguishes code-backed requirements from additions that make the main flow useful day to day.
- **Max** also looks for a reason to choose this product over alternatives. For example, a shopping list could
  help two shoppers avoid buying the same item. It prioritizes a coherent experience over more features.
  Quality still matters for bounded work: a shared player must handle joining late and reconnecting while paused.
  Core, Expected, Standout, Quality and Later are prompts for thought, not required headings.

When a draft needs no changes, the composer or editor doesn't create a restore step. Commands that deliver a
result to the clipboard still copy the original prompt.
