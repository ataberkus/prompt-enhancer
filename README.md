# prompt-enhancer

Turns a short coding-agent prompt into a complete, repo-grounded spec before you send it. It's the ✨ Enhance from
[omp-companion](../omp-companion), packaged as an [oh-my-pi](https://github.com/can1357/oh-my-pi) extension, a
[Claude Code](https://code.claude.com) plugin, a [Google Antigravity](https://antigravity.google) IDE extension, an
Antigravity CLI (`agy`) plugin and an [OpenAI Codex](https://developers.openai.com/codex) CLI plugin; omp and Claude Code
also work inside [Tern](https://stencil.so/tern). Each host runs the enhancer with its own CLI: omp with `omp -p`, Claude
Code with `claude -p`, Codex with `codex exec`, and Antigravity with `agy -p` (Antigravity and Codex can switch to
`claude` / `omp` / `codex` / `antigravity` via `PROMPT_ENHANCER_ENGINE`).

## Modes

The three modes are a ladder, each holding everything of the one below it: fast ⊂ full ⊂ max. Nothing fast would name is
missing from full, and max is never narrower than full; the larger feature set comes on top.

Every mode says **what and where, not how**: the goal, the places it must reach, the facts from the code the agent would
otherwise spend turns finding, and the bar the result must meet. Implementation steps, build order, file plans, names to
create, schemas and exact values you didn't give are left to the agent: the point is to let it think, since it does
better work reasoning through the design itself than following a script written in advance. Requirements are written as outcomes ("no listener is left after `detach()`"), not fixes, and the only
decisions put to you are **Open choices** you may want to make before sending (a default, a key binding, a new dependency).
The shared rules are in `core/principle.md`.

| Mode | omp | Claude Code | Codex | Antigravity IDE | Antigravity CLI (`agy`) | The enhanced prompt | Lookups |
| :- | :- | :- | :- | :- | :- | :- | :- |
| fast | **Alt+Shift+E**, `/enhance-fast` | `::ef`, `/enhance-fast` | `::ef`, `$enhance-fast` | **Alt+Shift+E**, `Prompt Enhancer: Enhance (fast)` | `::ef`, `/enhance-fast` | Lean: the request, at most 5 notes the change cannot work without, every place it must reach (another client, screen, list or registry), assumptions, the checks | 6 |
| full | **Alt+E**, `/enhance-full` | `::e`, `/enhance-full` | `::e`, `$enhance-full` | **Alt+E**, `Prompt Enhancer: Enhance` | `::e`, `/enhance-full` | Complete spec: fast's content plus Surfaces (every place from the [Reach](#reach) inventory), Inferred requirements (data shapes, integration, lifecycle, failure paths, sibling flows, layout numbers), 3 to 8 Added features, the checks | 9 |
| max | **Alt+Shift+M**, `/enhance-max` | `::em`, `/enhance-max` | `::em`, `$enhance-max` | **Alt+Shift+M**, `Prompt Enhancer: Enhance (max)` | `::em`, `/enhance-max` | Best-in-class: full's content plus the draft read as a product brief and expanded into the feature set the best products of its kind have, placements included, each named in one line with no build plan | 12 |

### Checks and settings

Every mode ends its "Done when" (fast: "Verification") with the same checks: the agent runs the repo's existing
typecheck, lint, unit-test or build commands, named exactly. Two settings, shared by all modes and both off by default,
change the rest:

| Setting | Off (default) | On |
| :- | :- | :- |
| `tests` | No new tests, regression tests included, unless your draft asks for them; the agent only fixes existing tests the change breaks. | The agent adds tests for the new behaviour, and a regression test for a bug fix, where the repo already has a test setup; without one the check is its build, and it sets up no test framework. |
| `smoke` | No smoke runs unless your draft asks for one: a clean build is enough. No browser or Playwright runs, dev servers, emulators, devices, desktop automation or watchers, overriding the agent's own default to smoke-test. | After the checks the agent may run the app once (a dev server, a browser or Playwright, an emulator) to confirm the result renders and holds the layout numbers, and stops everything it started. |

Set them with the environment variables `PROMPT_ENHANCER_TESTS` and `PROMPT_ENHANCER_SMOKE` (`1`, `true`, `yes` or `on`;
anything else is off) in the environment omp, Claude Code or `agy` runs in, or with `promptEnhancer.tests` and
`promptEnhancer.smoke` in Antigravity IDE's settings (an environment variable that is set wins). A draft that asks for tests
or a smoke run gets them either way.

### Reach

Full and max share the Reach rules (`core/reach.md`): a complete change works everywhere the repository makes it
reachable, not only in the file the draft names. For a feature, something new, a redesign, or a report that something is
missing or broken in one place, the enhancer

- takes a **sibling inventory**: it finds the closest existing thing of the same kind (another game, page, provider,
  command, setting, endpoint) and greps its identifier across the whole repository, native and platform folders included
  (`ios/`, `android/`, `native/`, `src-tauri/`, `desktop/`). Every place that lists, maps, switches on or registers the
  sibling becomes a line of **Surfaces**, with the file that wires it, because a typecheck does not catch a missing
  string-keyed entry;
- allows **no escape hatches**: never "or skip it" or "if it does not fit, leave it out"; it says how a place fits (a
  smaller variant, a scroll, another layout). Only what needs an account, server, licence, paid API or credentials the repo
  doesn't have stays out, openly;
- checks **capacity**: when the change adds to a list, menu, tab bar, grid or table, it counts the entries from the code and
  says whether one more still fits on a phone, or how it scrolls, wraps or groups;
- gives **layout facts**, since the agent can't see the screen: the box a UI renders in (a page, an overlay, a sheet,
  a sidebar, a modal) with its size, and the outcome to hold: it works at the narrowest phone width (about 360 px) and a
  short height (about 600 px), touch targets are at least 44 px, the actions stay visible, nothing overflows. How to lay
  it out is the agent's call;
- keeps clients the agent can't build (Swift on Windows, say) as places to write; the agent reports which it didn't compile.

Fast does a lighter version: one grep of the sibling's identifier when the draft says something is missing or broken in
one place, and the places it must reach listed in its Notes.

Added features (full, section 4 of `core/system.md`): for a feature or something new, the spec also lists the
features the best products of its kind have that you didn't name, usually 3 to 8, each one short line naming the feature
and what it gives you, not how to build it. `::e make a music player` gets a seek bar, volume and mute, shuffle and repeat, a queue,
keyboard shortcuts and the like on top of play and pause. Your own choices win; what the repository already has, and what
needs an account, server, paid API or credentials it doesn't have, is left out. A bug fix or a question gets none. Max mode
goes further:

The max mode is for building something, not for a precise change. It has two goals, both required, and neither replaces
or shortens the other: **complete** (it works in every place and on every client the repository reaches, nothing
half-done, deferred or skipped) and **beyond the brief** (the features and placements you didn't name or think of but the
best products of its kind have). `::em make a music player` asks for a player with play and pause, previous and next, a
seek bar with elapsed and remaining time, volume and mute, shuffle and repeat, a queue, keyboard shortcuts, remembered
volume and position, and empty, loading and error states. Its prompt (`core/system-max.md`) has

- **Surfaces**: every place full would list for the same draft, one short line each, every one required. Max leaves
  the engineering (Inferred requirements in full) for the agent to work out;
- **Feature set**: usually 8 to 15 features you didn't think of, most valuable first, one short line each naming it
  and what it gives the user, never how it works or how to build it. What any strong engineer adds unprompted (basic
  empty, loading and error states, keyboard use) is left out and covered by Done when. Grouped as Core (what you asked for and what the product can't do
  without), Expected (what every leading product of the kind has), Standout (shortcuts, remembered state, smart defaults,
  undo…, plus placements you didn't think of: a world or 3D object, a native-only touch, a link into the repo's leagues,
  stats or sharing) and Quality (only the product-specific qualities that are easy to miss). Features that need an
  account, server, licence, paid API or credentials the repository doesn't have go on one Later line instead of being stubbed;
- no Implementation plan: where it goes, which components to reuse and how to build it is the agent's call;
- **Open choices**: only product decisions you may want to make before sending;
- **Done when**: every Surface and feature works, as polished as the best products of its kind, and the
  [checks](#checks-and-settings);
- an **ambition line** in the Request, written for the task, never a generic "do your best": a concrete frame for how
  good it must be ("make it the piece you would lead your showreel with") and the Feature set as a floor, not a ceiling,
  so the agent may build more in the same spirit. Full adds one such sentence for a feature or something new; fast, bug
  fixes and questions get none;
- your own choices (a library, a layout, an exclusion) win over the features it adds. A bug fix gets the hardening of the
  broken flow, not new features; a question stays a question.

Everything else (restore, cancel, images, clipboard, settings) works the same in every mode.

## Use

### omp

1. Type your prompt in omp's composer.
2. Press **Alt+E**. The status line shows `✨ Enhancing…` and which file it is reading.
3. The enhanced prompt replaces your draft. Edit it if you like, then press Enter to send.

- **Alt+E** again, before you edit the result: puts your original draft back.
- **Alt+E** while it runs: cancels.
- `/enhance-full <prompt>`: same thing for a prompt you type after the command.
- **Alt+Shift+E** / `/enhance-fast <prompt>` and **Alt+Shift+M** / `/enhance-max <prompt>`: the [other modes](#modes);
  the same key again restores or cancels the same way.

If you change the composer while an enhance is running, you're asked before your text is replaced.

Images and videos attached in the composer stay attached: the enhancer sees each as `[Image #N]`, and the result keeps
its chip or `<IMG id="N" …/>` tag (one the enhancer left out is added at the end), so omp sends the original images with
the enhanced prompt.

- `/enhance-full <prompt>` sent with images attached: the enhancer also sees each image, as an image after the prompt, listed by
  its `[Image #N]`. The send takes the images out of the composer, so the enhanced prompt shows them as markers or tags
  and they are attached again when you send it. Videos reach the enhancer only as markers.
- **Alt+E**: when the composer writes an image as an `<IMG … path="…"/>` tag (newer omp, Tern), the enhancer sees that
  file; with older chips omp doesn't give extensions the image, so the enhancer reads only the marker and a warning says
  so. The images stay in the composer.
- An image the enhancer can't see (a model without image input, or not png, jpg, gif or webp) gets a warning and still
  goes with the prompt you send.

Works in omp's terminal UI and in omp inside [Tern](#tern).

### Claude Code

1. Start your prompt with `::e`, e.g. `::e add rate limiting to the upload endpoint`, or type `/enhance-full` and pick
   `/prompt-enhancer:enhance-full`, then write the prompt after it. Press Enter.
2. Claude Code shows `✨ Enhancing prompt…`. Your draft is not sent to Claude.
3. The enhanced prompt appears as the hook's block message and is copied to the clipboard (`clip` on Windows, `pbcopy`
   on macOS, `wl-copy` or `xclip` on Linux). Paste it into the prompt box with Ctrl+V, edit it if you like, and send it.
   Claude Code doesn't let a hook put text back in the prompt box itself.

- If the enhance fails or is cancelled, the message says so (`Enhance failed: …` / `Enhance cancelled.`) and shows your
  draft. Nothing is sent to Claude.
- `::e` or `/enhance-full` with nothing after it only shows a reminder.
- `::ef <prompt>` / `/enhance-fast <prompt>` and `::em <prompt>` / `/enhance-max <prompt>` (`/prompt-enhancer:enhance-fast`,
  `/prompt-enhancer:enhance-max`) run the [other modes](#modes).
- Cloud sessions (an environment other than this computer) don't load locally installed plugins, so neither works there:
  `::e` goes to Claude as written and `/enhance-full` only says the hook didn't run.
- The enhancer gets the last 6 turns of the Claude Code conversation, read from the session transcript, and runs on the
  session's current model.
- Each enhance is a separate `claude -p` run, billed to your Claude account like any other request. Claude Code doesn't
  give hooks the session's sign-in, so that run signs in as the `claude` on `PATH` is logged in (`claude auth status`), or
  with `PROMPT_ENHANCER_OAUTH_TOKEN`. If that is another account or organization than the session's (common with the
  Claude desktop app, whose sessions use the app's own sign-in), the API refuses it and Claude Code reports it as a billing
  problem ("can't use your Claude subscription… payment is past due"); the `Enhance failed:` message then names the HTTP
  error and this fix. Run `claude setup-token`, sign in to the account and organization the session uses, and put the token
  in `PROMPT_ENHANCER_OAUTH_TOKEN`, e.g. `"env": { "PROMPT_ENHANCER_OAUTH_TOKEN": "sk-ant-oat01-…" }` in
  `~/.claude/settings.json`; or run `claude auth login` and pick that organization.
- To show the enhancer an image, write its file path in the draft: `::e match this layout shots/header.png`, `@shots/a.jpg`
  or `"C:\My shots\a.webp"` (quotes for a path with spaces), relative to the session's folder or absolute. PNG, JPEG, GIF
  and WebP files go to the enhancer with the draft; a path to no file stays plain text. The enhanced prompt keeps each path,
  so Claude reads the image when you send it. Images pasted with Alt+V (`[Image #1]`) can't be used: Claude Code doesn't
  pass them to plugins, so the enhance stops and asks for a path.

Settings, read from the environment Claude Code runs in:

| Variable | Default | Meaning |
| :- | :- | :- |
| `PROMPT_ENHANCER_CLAUDE` | `claude` on `PATH` | The claude executable. Set it on Windows if claude is only an npm `claude.cmd` shim, which can't be started without a shell. |
| `PROMPT_ENHANCER_MODEL` | the session's model | Passed as `--model`, e.g. `sonnet`, `haiku` or a full model name. |
| `PROMPT_ENHANCER_OAUTH_TOKEN` | the `claude` CLI's own login | A Claude subscription token from `claude setup-token`, passed to `claude -p` as `CLAUDE_CODE_OAUTH_TOKEN`. Set it when that login isn't the session's account or organization. |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off | The [checks settings](#checks-and-settings): new tests, a smoke run. |

### Antigravity IDE

Antigravity IDE (verified on 1.107.0, VS Code-based) loads the extension in `antigravity/`. Because Antigravity IDE
does not expose a public VS Code extension API to read or write the Agent sidebar's input box or read its active
conversation transcript, the extension works in two ways:

1. **Selected text in an editor**: select your draft and press **Alt+E** (**Alt+Shift+E** fast, **Alt+Shift+M** max)
   or run `Prompt Enhancer: Enhance` from the Command Palette. The status bar shows
   `✨ Enhancing…` and each lookup (`reading …`, `searching …`, `listing …`). When done, the selection is replaced in
   place and copied to the clipboard. If you edited the selection while the enhancer ran, you are asked before it is
   replaced.
2. **No selection (Agent sidebar workflow)**: press **Alt+E** (or run the command from the Command Palette) to open an
   input box for your draft. The enhanced prompt is copied to the clipboard (`Ctrl+V` into the Agent chat) and a
   notification offers **Open Result** (opens an untitled Markdown tab) and **Restore Draft**.

- **Same shortcut again**, before editing the result: restores your original draft (in the editor, or back to the
  clipboard for the input-box flow).
- **Same shortcut (or clicking the status bar)** while running: cancels (`Enhance cancelled.`).
- **Keybindings**: uses the same keys as omp (`Alt+E`, `Alt+Shift+E`, `Alt+Shift+M`). None conflict with
  default editor bindings; on Windows/Linux `Alt+E` overrides the Edit menu mnemonic while focused and can be rebound in
  Keyboard Shortcuts.
- **Conversation context**: reads recent turns and the active model when `PROMPT_ENHANCER_TRANSCRIPT`,
  `promptEnhancer.transcriptPath`, `.gemini/transcript.jsonl`, or a workspace-matching JSONL transcript under
  `~/.gemini/antigravity*/brain` is available; falls back cleanly to no history otherwise.
- **Images**: write image file paths in the draft (`shot.png`, `@shots/a.jpg`, `"C:\My shots\a.webp"`). Existing files
  are forwarded to the enhancer and kept in the result. If a draft contains `[Image #N]` and an image is on the
  clipboard, it is saved to a gitignored `.prompt-enhancer-tmp/` folder in the workspace; otherwise a warning asks for a
  file path.
- **Quick Pick & History**: run `Prompt Enhancer: Quick Pick & History` from the Command Palette to launch a mode,
  switch engine or model, or re-open/copy recent enhanced prompts from the current session.
- **Settings**: configure `promptEnhancer.engine` (`antigravity`, `claude`, `omp`, `codex`), `promptEnhancer.binary`,
  `promptEnhancer.model`, `promptEnhancer.effort`, `promptEnhancer.transcriptPath` and the
  [checks settings](#checks-and-settings) `promptEnhancer.tests` and `promptEnhancer.smoke` (both off) in IDE Settings,
  or override them with the environment variables below.

### Antigravity CLI (`agy`)

Verified against Antigravity CLI (`agy`) 1.5.8. The plugin ships `.antigravity-plugin/plugin.json`, root `hooks.json`
(`PreInvocation` + `PreToolUse`) and three skills (`skills/enhance-*/SKILL.md`).

1. Start your prompt with `::e` (`::ef`, `::em`) or `/enhance-full` (`/enhance-fast`, `/enhance-max`) followed by your draft,
   e.g. `::e add rate limiting to the upload endpoint`.
2. The `PreInvocation` hook intercepts the turn before the model runs. Your draft is never sent to the model.
3. The enhanced prompt is rendered inline (`metadata.user_markdown`, hidden from the model) and copied to the clipboard
   (`clip` on Windows, `pbcopy` on macOS, `wl-copy` or `xclip` on Linux). Paste it with Ctrl+V, edit if you like, and
   send.

- On failure or cancel, an error message (`Enhance failed: …` / `Enhance cancelled.`) is shown together with your
  original draft; nothing goes to the model.
- `::e` or `/enhance-full` with nothing after it only shows a reminder.
- **Conversation context & model**: reads the last 6 turns and the session's active model from `transcriptPath` (falling
  back to `modelName` when not `auto`).
- **Images**: write existing image paths in the draft (`shot.png`, `@shots/a.jpg`, `"C:\My shots\a.webp"`). `agy`
  1.5.8's `stream-json` input accepts text blocks only, so image paths are listed in `<images>` for `view_file` and
  preserved in the enhanced prompt. Pasted markers (`[Image #1]`) stop and ask for a file path.
- **Binary discovery**: checks `PROMPT_ENHANCER_ANTIGRAVITY`, then `process.execPath` when running under `agy`, then
  `~/.gemini/bin/agy.exe` (Windows) / `~/.gemini/bin/agy` (Unix), and finally `agy` on `PATH`.

Settings, read from the environment `agy` or Antigravity IDE runs in:

| Variable | Default | Meaning |
| :- | :- | :- |
| `PROMPT_ENHANCER_ANTIGRAVITY` | `~/.gemini/bin/agy(.exe)` or `agy` on `PATH` | The `agy` executable path. |
| `PROMPT_ENHANCER_CODEX` | found like [Codex's](#codex) | The `codex` executable, for the `codex` engine. |
| `PROMPT_ENHANCER_ENGINE` | `antigravity` | Engine to run: `antigravity` (`agy -p`), `claude` (`claude -p`), `omp` (`omp -p`) or `codex` (`codex exec`). |
| `PROMPT_ENHANCER_MODEL` | session model (CLI) / engine default (IDE) | Passed as `--model`. |
| `PROMPT_ENHANCER_EFFORT` | engine default | Passed as `--effort` (`low`, `medium`, `high`, `xhigh`, `max`; Codex: `model_reasoning_effort`, `max` meaning `xhigh`). |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off (IDE: `promptEnhancer.tests`, `promptEnhancer.smoke`) | The [checks settings](#checks-and-settings): new tests, a smoke run. |

### Codex

The plugin ships `.codex-plugin/plugin.json`, a `UserPromptSubmit` hook (`codex/hooks.json` → `codex/index.mjs`) and
three skills (`codex/skills/enhance-*`). Built against `codex-cli` 0.144.6.

1. Start your prompt with `::e` (`::ef`, `::em`) or `$enhance-full` (`$enhance-fast`, `$enhance-max`) followed by your
   draft, e.g. `::e add rate limiting to the upload endpoint`. Codex CLI has no plugin slash commands, so the `/enhance-*`
   names are skills, mentioned with `$`; `/enhance-full …` and `$prompt-enhancer:enhance-full …` are accepted too where a
   Codex app lists skills in its slash menu.
2. The hook blocks the prompt, so your draft never reaches the model, and a separate `codex exec` run rewrites it.
3. The enhanced prompt is shown as the block message (`✨ Enhance (fast) · <model> · N lookups`) and copied to the
   clipboard. Paste it into the composer, edit it if you like, and send.

- On failure or cancel the message says why (`codex` not found, not signed in or refused key, timed out, the JSON stream
  ended early) and repeats your draft, which was not sent.
- `::e` or `$enhance-full` with nothing after it only shows a reminder.
- **Conversation context & model**: the last 6 turns come from the session's rollout (`transcript_path`; compressed
  `.jsonl.zst` rollouts need node 22.15 or later, otherwise the enhance runs without them). The rewrite runs on the
  session's model by default.
- **Images**: write existing image paths in the draft (`shot.png`, `@shots/a.jpg`, `"C:\My shots\a.webp"`); they are
  attached with `--image` and kept in the result. A pasted `[Image #N]` is saved from the clipboard into a gitignored
  `.prompt-enhancer-tmp/` folder when the clipboard still holds it; otherwise you are asked for a file path.
- **The hook needs trust**: Codex skips plugin hooks until you review them. Open `/hooks` once after installing and trust
  prompt-enhancer's hook; until then `$enhance-*` answers that the hook didn't run.
- **Binary discovery**: `PROMPT_ENHANCER_CODEX`, then the native binary of the npm package Codex runs from, `codex` on
  `PATH` (on Windows the native `codex.exe` behind the npm `codex.cmd` shim, which can't take `-c` values through
  `cmd`), then the npm global folder (Windows), `~/.local/bin`, `/opt/homebrew/bin`, `/usr/local/bin` and
  `~/.npm-global/bin`.

| Variable | Default | Meaning |
| :- | :- | :- |
| `PROMPT_ENHANCER_ENGINE` | `codex` | Engine to run: `codex`, `claude`, `omp` or `antigravity`. |
| `PROMPT_ENHANCER_CODEX` | found as above | The `codex` executable. |
| `PROMPT_ENHANCER_MODEL` | the session's model (`codex` engine) / engine default | Passed as `--model`. |
| `PROMPT_ENHANCER_EFFORT` | the model's default | Codex's `model_reasoning_effort` (`minimal`, `low`, `medium`, `high`, `xhigh`; `max` means `xhigh`). |
| `PROMPT_ENHANCER_CLAUDE`, `PROMPT_ENHANCER_OMP`, `PROMPT_ENHANCER_ANTIGRAVITY`, `PROMPT_ENHANCER_OAUTH_TOKEN` | | The other engines' executables and the Claude token, as above. |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off | The [checks settings](#checks-and-settings): new tests, a smoke run. |

### Tern

[Tern](https://stencil.so/tern) runs omp and Claude Code in its panes, and each loads this package itself, so both work
there as described above. No Tern plugin is involved: Tern's Luau plugins can type into a pane but can't read or replace
omp's composer.

- **omp**: open an agent block (**New agent block**, ⇧⌘A / Ctrl+Shift+A; its command is `omp` unless you changed it) or run
  `omp` in a shell pane. Tern draws omp's composer natively; the keys, slash commands, restore, cancel and attachment chips
  work as in a terminal. Tern's default keymap binds none of Alt+E, Alt+Shift+E and Alt+Shift+M, so they reach omp. A key
  you bind in Tern's `keybinds`, or one another Tern plugin binds, goes to Tern instead; use the slash command then.
- The enhancer runs with the omp binary of the session it was started from, Tern's managed omp (**Install omp** in the
  palette) included, so it never depends on which `omp` is on `PATH`.
- Closing an agent block (or Tern stopping it) while an enhance runs cancels the enhance.
- **Claude Code**: run `claude` in a pane, or set it as the agent command. `::e` and `/enhance-full` work as in any terminal,
  and the enhanced prompt is copied to the clipboard of the machine `claude` runs on. In a pane on a remote host
  (`tern remote`) that is the remote host's clipboard, so copy the prompt from the hook's message instead.

## How it works

Each enhance is one separate, locked-down agent run in the session's folder. It gets the mode's system prompt as text
(`modes` in `core/enhance.mjs`): `core/system-fast.md` for fast, `core/system.md` for full, `core/system-max.md` for max.
Their `{{reach}}` slot gets `core/reach.md` and their `{{checks}}` slot the check lines for the `tests` and `smoke`
settings (`checks` in `core/enhance.mjs`); a slot without a part fails the enhance instead of reaching the model. It gets
your draft and the last 6 turns of the conversation on stdin, and writes nothing.

- **omp** (`omp -p`): only `read`, `grep` and `glob`, inside the repository, at most 9 lookups (6 in fast mode, 12 in max) and no `.env` files
  (`core/guard.mjs`); every discovery provider, MCP, memory and other tools are off (`core/overlay.yml`).
- **Claude Code** (`claude -p`): only `Read`, `Grep` and `Glob`, with the same rules enforced by a `PreToolUse` hook
  (`core/claude-guard.mjs`). No settings files are loaded (`--setting-sources ''`), so no user hooks, plugins or MCP
  servers; no session is saved; `--permission-mode dontAsk` denies anything not allowed. It inherits the hook's environment
  plus `CLAUDE_CODE_OAUTH_TOKEN` from `PROMPT_ENHANCER_OAUTH_TOKEN` when set; no settings file is needed to sign in.

- **Antigravity** (`agy -p`): runs `agy --input-format stream-json --output-format stream-json --disable-slash-commands --print-timeout 240s --settings … -p ""`
  with the draft and conversation on stdin (never in argv). Because `agy` does not expose `--system-prompt`,
  `--tools`, `--setting-sources`, `--strict-mcp-config` or `--no-session-persistence` flags, the mode's system prompt
  rides in `<instructions>` on stdin, `--dangerously-skip-permissions` is omitted, and `--settings` registers
  `core/antigravity-guard.mjs` inline as a `PreToolUse` hook (so the guard enforces `view_file`/`grep_search`/`find_by_name`-only
  lookups inside the repo, no `.env` files, no `gitignore: false` searches, and the mode's 6/9/12 lookup limit even when
  `agy -p` is spawned from `omp`, Claude Code, or Antigravity IDE). Set `PROMPT_ENHANCER_ENGINE=claude`, `omp` or
  `codex` if you want strict flag-level isolation of user settings/MCP/sessions.
- **Codex** (`codex exec`): `--json --ephemeral --ignore-user-config --ignore-rules --sandbox read-only` with
  `approval_policy="never"`, web search, project docs (`AGENTS.md`), plugins, apps, memories and sub-agents off, and the
  mode's system prompt as `developer_instructions`. `core/codex-guard.mjs` is registered for that run only as a
  `PreToolUse` hook through `-c hooks.PreToolUse=…` (with `--dangerously-bypass-hook-trust`, since a hook passed on the
  command line can't be reviewed in `/hooks`): shell lookups must be plain read-only commands (`rg`, `grep`, `cat`,
  `sed -n`, `ls`, `find`, `Get-Content`, …, also inside `bash -lc` / `pwsh -Command`) on paths inside the repository, no
  `.env` files, no command substitution, writes or `-exec`, and the mode's 6/9/12 lookup limit. Images ride as `--image`.

In omp it runs on an `enhance` model role if you configured one (`modelRoles.enhance` in `config.yml`). Otherwise it uses
the session's model and thinking level. In Claude Code it uses `PROMPT_ENHANCER_MODEL`/`PROMPT_ENHANCER_EFFORT`, or the
session's model and Claude Code's default effort. In Codex it uses those variables, or the session's model (the hook's
`model`) and the model's default effort. In Antigravity CLI it uses `PROMPT_ENHANCER_MODEL`/
`PROMPT_ENHANCER_EFFORT`, or the session's model from `transcriptPath`; in Antigravity IDE it uses IDE settings or those
environment variables.

`core/enhance.mjs` has no host-specific code: `runEnhance({ engine: 'omp' | 'claude' | 'antigravity' | 'codex', mode: 'full' | 'fast' | 'max', env, … })`,
where `env` may carry `PROMPT_ENHANCER_TESTS` / `PROMPT_ENHANCER_SMOKE` over `process.env`.
`omp/index.mjs` (omp extension), `claude/index.mjs` (Claude Code `UserPromptSubmit` and `UserPromptExpansion` hook, wired
up in `hooks/hooks.json`; `claude/commands/enhance-*.md`, declared as `commands` in `.claude-plugin/plugin.json`, define
the slash commands), `codex/index.mjs` (Codex `UserPromptSubmit`
hook, wired up in `codex/hooks.json` with `.codex-plugin/plugin.json` and `codex/skills/enhance-*`),
`antigravity-cli/index.mjs` (Antigravity `PreInvocation` hook, wired up in root `hooks.json` with
`.antigravity-plugin/plugin.json` and `skills/enhance-*/SKILL.md`) and `antigravity/index.mjs` (`antigravity/extension.cjs`,
VS Code-compatible Antigravity IDE extension) are thin front
ends over it. They are Tern's front ends too, since Tern runs omp and Claude Code as they are. The omp front end passes
`runEnhance` the binary running the session (`process.execPath`, whatever Tern names its managed omp), and `omp` on
`PATH` only when omp runs from source under bun or node.

The Claude Code command files live under `claude/`, not in a root `commands/` folder, because omp loads every root
`commands/*.md` of an installed package as a slash command of the same name: when the extension is missing, its
fallback text (meant for Claude Code sessions without the hook) would then go to the model as your prompt. The scripts
that are both a runnable hook and an imported module (`core/*-guard.mjs`, `claude/`, `codex/`, `antigravity-cli/`)
decide whether they were run with `isEntry` (`core/entry.mjs`), which never throws: omp's compiled binary reports a
virtual `B:\~BUN\…` path as `argv[1]`, and a throw there would fail the omp extension's import and with it every
`/enhance-*` command.

## Install

### omp

Tested with omp 18.13.3.

```sh
# try it for one session
omp -e /path/to/prompt-enhancer

# install it for every session (a link, so edits here apply after restarting omp)
omp plugin link /path/to/prompt-enhancer
```

### Claude Code

Needs `node` (20 or later) and `claude` on `PATH` (or `PROMPT_ENHANCER_CLAUDE`). Built against Claude Code 2.1.314.

```sh
# try it for one session
claude --plugin-dir /path/to/prompt-enhancer

# install it for every session (this checkout is its own marketplace)
claude plugin marketplace add /path/to/prompt-enhancer
claude plugin install prompt-enhancer@prompt-enhancer
```

The `::e` hook runs on every prompt you submit but exits at once unless the prompt starts with `::e`, `::ef` or `::em`;
the slash-command hook runs only for `/enhance-fast`, `/enhance-full` and `/enhance-max`. Their timeout is 300 s, above the
enhancer's own 270 s limit.

### Antigravity CLI (`agy`)

Needs `node` (20 or later) and `agy` (`~/.gemini/bin/agy` or on `PATH`, or `PROMPT_ENHANCER_ANTIGRAVITY`). Verified
against `agy` 1.5.8.

```sh
# install globally by linking this checkout into Antigravity's global plugins folder
# macOS / Linux:
ln -s /path/to/prompt-enhancer ~/.gemini/config/plugins/prompt-enhancer
# Windows (PowerShell):
New-Item -ItemType Junction -Path "$env:USERPROFILE\.gemini\config\plugins\prompt-enhancer" -Target "C:\path\to\prompt-enhancer"

# or validate the plugin manifest and hooks with agy
agy plugin validate /path/to/prompt-enhancer
```

You can also enable it per workspace by adding an entry in `.agents/plugins.json` pointing to this checkout. The
`PreInvocation` hook timeout is 300 s (above the enhancer's 270 s limit), and `PreToolUse` (`core/antigravity-guard.mjs`)
is a no-op outside enhancer runs.

### Antigravity IDE

Needs `node` (20 or later) and `agy` (or `claude` / `omp` / `codex` via `promptEnhancer.engine`). Verified against Antigravity IDE
1.107.0 (VS Code-based). Marketplace (Open VSX) publishing is not included; build the local `.vsix` package and install
it with `antigravity-ide`:

```sh
npm run vsix
antigravity-ide --install-extension prompt-enhancer-antigravity.vsix --force
```

Rebuild and reinstall the `.vsix` after making local edits. Reload the Antigravity IDE window, then press **Alt+E** or
open the Command Palette and run `Prompt Enhancer: Enhance`.

### Codex

Needs `node` (20 or later; 22.15 or later to read compressed rollouts for context) and a signed-in `codex` (`codex
login`). This checkout is its own marketplace (Codex reads `.claude-plugin/marketplace.json`).

```sh
# macOS / Linux
codex plugin marketplace add /path/to/prompt-enhancer && codex plugin add prompt-enhancer@prompt-enhancer
```

```powershell
# Windows (PowerShell)
codex plugin marketplace add C:\path\to\prompt-enhancer; codex plugin add prompt-enhancer@prompt-enhancer
```

Then start `codex`, open `/hooks` and trust prompt-enhancer's `UserPromptSubmit` hook. It runs on every prompt but exits at
once unless the prompt starts with `::e`, `::ef`, `::em` or an `enhance-*` skill; its timeout is 300 s, above the
enhancer's own 270 s limit.

### Tern

Nothing to install for Tern itself: install the omp extension or the Claude Code plugin as above. Tern's managed omp uses
the same `~/.omp` as any other omp, so `omp plugin link` run in any terminal installs the extension for it too. Agent
blocks that are already open load it once restarted. For panes on a remote host, install it on that host, where their omp
or `claude` runs.

## Develop

```sh
npm test
```

The prompts live in omp-companion too, in `companion/enhance-prompts.mjs`: `core/system-fast.md`, `core/system.md` and
`core/system-max.md` are the `system` of its `ENHANCE_MODES` fast, full and max, `core/reach.md` its `ENHANCE_REACH`, and
`checks` in `core/enhance.mjs` its `enhanceChecks`; `core/overlay.yml` and `core/guard.mjs` are its `ENHANCE_OVERLAY` and
`ENHANCE_GUARD`. Change them in both places, or the two drift apart. The local differences: omp-companion's prompts add a
sentence for a draft that is only images, and `guard.mjs` reads its lookup limit from `PROMPT_ENHANCER_LOOKUP_LIMIT` (set
per mode by `runEnhance`). A re-sync that adds a `{{name}}` slot without a part in `modes` fails `npm test`.
`core/claude-guard.mjs`, `core/antigravity-guard.mjs` and `core/codex-guard.mjs` apply `core/guard.mjs`'s rules to Claude
Code's, Antigravity's and Codex's tools (their limit is the hook command's third argument, or
`PROMPT_ENHANCER_LOOKUP_LIMIT` for Antigravity); keep them in step.
