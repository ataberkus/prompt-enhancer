# Modes and settings

[Quick start](../README.md) · [Host setup](hosts.md) · [Modes and settings](modes.md) · [Technical reference](internals.md)

## Modes

Fast, Full and Max set how far to look for improvements. Video specializes in moving images. All four ask what's
already clear, what the agent might miss, what would improve the outcome and which decisions to leave open.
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
| [video](#video) | **Alt+Shift+V**, `/enhance-video` | `::ev`, `/enhance-video` | `::ev`, `$enhance-video` | **Alt+Shift+V**, `Prompt Enhancer: Enhance (video)` | `::ev`, `/enhance-video` | A creative brief for code-driven film, motion design or animation | 12 |

### Video

Use Video when the result will be watched. It returns a prompt for your coding agent. The enhancer itself never renders a video.
For a video player feature such as remembering playback position, use Full or Max.

For an open idea, Video picks a visual concept, plans how the action unfolds and gives the audience a moment to remember.
For example, try this in a CLI with prefix support.

```text
::ev Create a silent 20-second headphone ad using only code. Deliver a 16:9 MP4 at 24 fps.
```

One possible direction for those 480 frames is to make quiet visible. Start with a field of vibrating lines. As the
camera reveals the headphones, the lines settle only inside the earcups. Pull back to show that the world outside is
still shaking. The contrast carries the idea without a soundtrack.

- **Motion design** — `::ev Make a 6-second seamless loop where the letters in TIDE rise and fall. SVG only.`
  The brief can describe the wave passing through the letters, reading time and continuity across the loop seam.
- **Targeted edit** — `::ev Fix only the one-frame flash at the cut at 00:08. Keep the rest intact.`
  The brief stays focused on the affected frames and preserves the existing direction.

Specify any fixed duration, frame rate, dimensions, text, audio, assets or renderer. Video respects those decisions.
For code-only work it excludes stock footage and external image or video generation. State any exceptions, such as a
supplied logo. Existing references stay attached according to [host support](hosts.md). An omp video marker preserves
the reference without giving the enhancer the clip's contents.

If you ask for a rendered file, the prompt keeps that delivery requirement even with `smoke` off. An additional preview
needs `smoke` enabled or an explicit request. For visual review, the prompt can ask the agent to check key frames, inspect
cuts, watch playback at normal speed when possible and correct issues. A source-only request stays source-only.

### Checks and settings

For code changes, every mode keeps checks already covered and adds missing ones in one short line.
The agent runs applicable existing automated checks. Two settings, shared by all modes and both off by default,
change the rest:

| Setting | Off (default) | On |
| :- | :- | :- |
| `tests` | No new tests, regression tests included, unless your draft asks for them; the agent only fixes existing tests the change breaks. | The agent adds tests for the new behaviour, and a regression test for a bug fix, where the repo already has a test setup; without one the check is its build, and it sets up no test framework. |
| `smoke` | No smoke runs unless your draft asks for one: a clean build is enough. No browser or Playwright runs, dev servers, emulators, devices, desktop automation or watchers, overriding the agent's own default to smoke-test. | After the checks the agent may run the app once (a dev server, a browser or Playwright, an emulator) to confirm the result renders and holds the layout numbers, and stops everything it started. |

Set them with the environment variables `PROMPT_ENHANCER_TESTS` and `PROMPT_ENHANCER_SMOKE` (`1`, `true`, `yes` or `on`;
anything else is off) in the environment omp, Claude Code, Codex or `agy` runs in, or with `promptEnhancer.tests` and
`promptEnhancer.smoke` in Antigravity IDE's settings (an environment variable that is set wins). A draft that asks for tests
or a smoke run gets them either way.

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
