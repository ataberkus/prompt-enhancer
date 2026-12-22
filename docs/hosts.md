# Host setup and troubleshooting

[Quick start](../README.md) · [Host setup](hosts.md) · [Modes and settings](modes.md) · [Technical reference](internals.md)

Use the path to your local checkout in the commands below. For hosts that copy the result, paste it into the composer and review it before sending.

[omp](#omp) · [Claude Code](#claude-code) · [Codex](#codex) · [Antigravity CLI](#antigravity-cli) · [Antigravity IDE](#antigravity-ide) · [Tern](#tern)

| Mode | omp | Antigravity IDE | Claude Code, Codex and agy | omp, Claude Code and agy | Codex skill |
| --- | --- | --- | --- | --- | --- |
| Full | **Alt+E** | **Alt+E** | `::e` | `/enhance-full` | `$enhance-full` |
| Fast | **Alt+Shift+E** | **Alt+Shift+E** | `::ef` | `/enhance-fast` | `$enhance-fast` |
| Max | **Alt+Shift+M** | **Alt+Shift+M** | `::em` | `/enhance-max` | `$enhance-max` |
| Video | **Alt+Shift+F** | **Alt+Shift+V** | `::ev` | `/enhance-video` | `$enhance-video` |
| Polish | **Alt+Shift+R** | **Alt+Shift+P** | `::ep` | `/enhance-polish` | `$enhance-polish` |
| 3D | **Alt+Shift+3** | **Alt+Shift+3** | `::e3` | `/enhance-3d` | `$enhance-3d` |

The CLI hooks accept bare commands and commands qualified with `prompt-enhancer:` for the forms above.
They leave commands addressed to other plugins alone.

## omp

Tested with omp 18.13.3.

```sh
# try it for one session
omp -e /path/to/prompt-enhancer

# install it for every session (a link, so edits here apply after restarting omp)
omp plugin link /path/to/prompt-enhancer
```

### Using omp

1. Type your prompt in omp's composer.
2. Press **Alt+E**. The status line shows `✨ Enhancing…` and which file it is reading.
3. The enhanced prompt replaces your draft. Edit it if you like, then press Enter to send.

- **Alt+E** again, before you edit the result: puts your original draft back.
- **Alt+E** while it runs: cancels.
- `/enhance-full <prompt>`: same thing for a prompt you type after the command.
- Press the same mode's shortcut to restore an unchanged result or cancel a running enhancement. A different
  shortcut processes the completed result in the new mode. During a run it shows which shortcut cancels the run.
- Video uses **Alt+Shift+F** and Polish uses **Alt+Shift+R**. omp reserves **Alt+Shift+V** for raw paste and
  **Alt+Shift+P** for plan mode.

If you change the composer while an enhance is running, you're asked before your text is replaced. If you keep yours, the
enhanced prompt goes to the clipboard.
If a `/enhance-*` command fails, is cancelled or is sent while another enhance runs, its draft goes back into the composer
and its images are attached again when you send it. When you have already typed something new, the draft goes to the
clipboard instead.
To request a preview before a final render in Video, start omp with [`PROMPT_ENHANCER_VIDEO_REVIEW=true`](modes.md#video-review).

Images and videos attached in the composer stay attached: the enhancer sees a marker such as `[Image #N]` or `[Video #N]`, and the result keeps
its chip or `<IMG>` / `<VID>` tag (one the enhancer left out is added at the end), so omp sends the original images with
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

## Claude Code

Needs `node` (20 or later) and `claude` on `PATH` (or `PROMPT_ENHANCER_CLAUDE`). Built against Claude Code 2.1.314.

```sh
# try it for one session
claude --plugin-dir /path/to/prompt-enhancer

# install it for every session (this checkout is its own marketplace)
claude plugin marketplace add /path/to/prompt-enhancer
claude plugin install prompt-enhancer@prompt-enhancer
```

The submit hook exits at once unless the prompt starts with a registered prefix. The slash-command hook matches
only this plugin's registered commands. See the [mode table](modes.md#modes) for both forms.

### Using Claude Code

1. Start your prompt with `::e`, e.g. `::e add rate limiting to the upload endpoint`, or type `/enhance-full` and pick
   `/prompt-enhancer:enhance-full`, then write the prompt after it. Press Enter.
2. Claude Code shows `✨ Enhancing prompt…`. The hook blocks submission to the main conversation. A separate `claude -p` call receives the draft.
3. The enhanced prompt appears as the hook's block message and is copied to the clipboard (`clip` on Windows, `pbcopy`
   on macOS, `wl-copy` or `xclip` on Linux). Paste it into the prompt box with Ctrl+V, edit it if you like, and send it.
   Claude Code doesn't let a hook put text back in the prompt box itself.

- If the enhance fails or is cancelled, the message says so (`Enhance failed: …` / `Enhance cancelled.`) and shows your
  draft. Nothing is sent to Claude.
- `::e` or `/enhance-full` with nothing after it only shows a reminder.
- Claude Code can show the plugin prefix, as in `/prompt-enhancer:enhance-video`.
- Cloud sessions (an environment other than this computer) don't load locally installed plugins, so neither works there:
  `::e` goes to Claude as written and `/enhance-full` only says the hook didn't run.
- The enhancer gets the last 6 turns of the Claude Code conversation, read from the session transcript, and runs on the
  session's current model.

### Claude Code sign-in and billing

- Each enhance is a separate `claude -p` run, billed to your Claude account like any other request. Claude Code doesn't
  give hooks the session's sign-in, so that run signs in as the `claude` on `PATH` is logged in (`claude auth status`), or
  with `PROMPT_ENHANCER_OAUTH_TOKEN`. If that is another account or organization than the session's (common with the
  Claude desktop app, whose sessions use the app's own sign-in), the API refuses it and Claude Code reports it as a billing
  problem ("can't use your Claude subscription… payment is past due"); the `Enhance failed:` message then names the HTTP
  error and this fix. Run `claude setup-token`, sign in to the account and organization the session uses, and put the token
  in `PROMPT_ENHANCER_OAUTH_TOKEN`, e.g. `"env": { "PROMPT_ENHANCER_OAUTH_TOKEN": "sk-ant-oat01-…" }` in
  `~/.claude/settings.json`; or run `claude auth login` and pick that organization.

### Claude Code images

- To show the enhancer an image, write its file path in the draft: `::e match this layout shots/header.png`, `@shots/a.jpg`
  or `"C:\My shots\a.webp"` (quotes for a path with spaces), relative to the session's folder or absolute. Backticks,
  brackets, Markdown links (`![ref](shot.png)`) and `~/` work too. PNG, JPEG, GIF and WebP files go to the enhancer with
  the draft; a path to no file stays plain text. The enhanced prompt keeps each path, so Claude reads the image when you
  send it. Images pasted with Alt+V (`[Image #1]`) can't be used: Claude Code doesn't pass them to plugins, so the enhance
  stops and asks for a path.

### Claude Code settings

Settings, read from the environment Claude Code runs in:

| Variable | Default | Meaning |
| :- | :- | :- |
| `PROMPT_ENHANCER_CLAUDE` | `claude` on `PATH` | The claude executable. Set it on Windows if claude is only an npm `claude.cmd` shim, which can't be started without a shell. |
| `PROMPT_ENHANCER_MODEL` | the session's model | Passed as `--model`, e.g. `sonnet`, `haiku` or a full model name. |
| `PROMPT_ENHANCER_OAUTH_TOKEN` | the `claude` CLI's own login | A Claude subscription token from `claude setup-token`, passed to `claude -p` as `CLAUDE_CODE_OAUTH_TOKEN`. Set it when that login isn't the session's account or organization. |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off | The [check settings](modes.md#checks-and-settings) for new tests and a smoke run. |
| `PROMPT_ENHANCER_VIDEO_REVIEW` | off | Request [key frames and a motion preview](modes.md#video-review) before final export in Video. |

## Codex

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
once unless the prompt starts with a [registered prefix or skill](modes.md#modes).

### Using Codex

The plugin ships `.codex-plugin/plugin.json`, a `UserPromptSubmit` hook (`codex/hooks.json` → `codex/index.mjs`) and
one skill per mode (`codex/skills/enhance-*`). Built against `codex-cli` 0.144.6.

1. Use a prefix or skill followed by the draft, e.g. `::e add rate limiting to the upload endpoint`.
   In the Codex CLI, mention skills with `$`. Codex apps with a slash menu for skills can also accept
   `/enhance-full …` or `$prompt-enhancer:enhance-full …`.
2. The hook blocks the prompt, so the main conversation does not receive the draft, and a separate `codex exec` run rewrites it.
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
  You can refer to the same number more than once. Different numbers stop the request before the clipboard image
  is read. Use a separate path for each image, e.g. `::em Take colours from palette.png and layout from layout.png`.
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
| `PROMPT_ENHANCER_CLAUDE`, `PROMPT_ENHANCER_OMP`, `PROMPT_ENHANCER_ANTIGRAVITY`, `PROMPT_ENHANCER_OAUTH_TOKEN` | | The other engines' executables and the Claude token, in [Claude Code](#claude-code) and [Antigravity settings](#antigravity-settings). |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off | The [check settings](modes.md#checks-and-settings) for new tests and a smoke run. |
| `PROMPT_ENHANCER_VIDEO_REVIEW` | off | Request [key frames and a motion preview](modes.md#video-review) before final export in Video. |

## Antigravity CLI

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
`PreInvocation` hook handles prompt rewrites. `PreToolUse` (`core/antigravity-guard.mjs`) is a no-op outside enhancer runs.

### Using Antigravity CLI

Verified against Antigravity CLI (`agy`) 1.5.8. The plugin ships `.antigravity-plugin/plugin.json`, root `hooks.json`
(`PreInvocation` + `PreToolUse`) and one skill per mode (`skills/enhance-*/SKILL.md`).

1. Start with a [mode prefix or slash command](modes.md#modes), e.g. `::e add rate limiting to the upload endpoint`.
2. The `PreInvocation` hook intercepts the turn before the model runs. Only the separate enhancement run receives your draft.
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

### Antigravity settings

Settings, read from the environment `agy` or Antigravity IDE runs in:

| Variable | Default | Meaning |
| :- | :- | :- |
| `PROMPT_ENHANCER_ANTIGRAVITY` | `~/.gemini/bin/agy(.exe)` or `agy` on `PATH` | The `agy` executable path. |
| `PROMPT_ENHANCER_CODEX` | found like [Codex's](#codex) | The `codex` executable, for the `codex` engine. |
| `PROMPT_ENHANCER_ENGINE` | `antigravity` | Engine to run: `antigravity` (`agy -p`), `claude` (`claude -p`), `omp` (`omp -p`) or `codex` (`codex exec`). |
| `PROMPT_ENHANCER_MODEL` | session model (CLI) / engine default (IDE) | Passed as `--model`. |
| `PROMPT_ENHANCER_EFFORT` | engine default | Passed as `--effort` (`low`, `medium`, `high`, `xhigh`, `max`; Codex: `model_reasoning_effort`, `max` meaning `xhigh`). |
| `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` | off (IDE: `promptEnhancer.tests`, `promptEnhancer.smoke`) | The [check settings](modes.md#checks-and-settings) for new tests and a smoke run. |
| `PROMPT_ENHANCER_VIDEO_REVIEW` | off | Request [key frames and a motion preview](modes.md#video-review) before final export in Video. |

## Antigravity IDE

Needs `node` (20 or later) and `agy` (or `claude` / `omp` / `codex` via `promptEnhancer.engine`). Verified against Antigravity IDE
1.107.0 (VS Code-based). Marketplace (Open VSX) publishing is not included; build the local `.vsix` package and install
it with `antigravity-ide`:

```sh
npm run vsix
antigravity-ide --install-extension prompt-enhancer-antigravity.vsix --force
```

Rebuild and reinstall the `.vsix` after making local edits. Reload the Antigravity IDE window, then press **Alt+E** or
open the Command Palette and run `Prompt Enhancer: Enhance`.

### Using Antigravity IDE

Antigravity IDE (verified on 1.107.0, VS Code-based) loads the extension in `antigravity/`. Because Antigravity IDE
does not expose a public VS Code extension API to read or write the Agent sidebar's input box or read its active
conversation transcript, the extension works in two ways:

1. **Selected text in an editor**. Select your draft and press **Alt+E** for Full, or choose another mode
   from the `Prompt Enhancer: Quick Pick & History` menu. The status bar shows
   `✨ Enhancing…` and each lookup (`reading …`, `searching …`, `listing …`). When done, the selection is replaced in
   place and copied to the clipboard, also when you typed elsewhere in the file or switched to another tab meanwhile. If
   you edited the selection itself, you are asked before it is replaced. If its file was closed or the selection is gone,
   the result is only copied. Every result is also in `Quick Pick & History`.
2. **No selection (Agent sidebar workflow)**: press **Alt+E** (or run the command from the Command Palette) to open an
   input box for your draft. The enhanced prompt is copied to the clipboard (`Ctrl+V` into the Agent chat) and a
   notification offers **Open Result** (opens an untitled Markdown tab) and **Restore Draft**.

- To restore an unchanged result in the editor, press the same mode's shortcut with that result selected or
  the cursor at its end. To refine the result in a different mode, select it and use the new mode's shortcut.
- In the input-box flow the same shortcut restores the draft while its result is still on the clipboard.
  Choosing another mode prefills the box with that result. You can use the next shortcut with the notification
  still open. **Restore Draft** skips stale results and clipboard changes.
- During a run, press the same shortcut or click the status bar to cancel. Other modes show a reminder.
- In the IDE, Video uses **Alt+Shift+V** and Polish uses **Alt+Shift+P**. On Windows/Linux
  `Alt+E` overrides the Edit menu mnemonic while focused. Rebind any conflicts in Keyboard Shortcuts.
- **Conversation context**: reads recent turns and the active model when `PROMPT_ENHANCER_TRANSCRIPT`,
  `promptEnhancer.transcriptPath`, `.gemini/transcript.jsonl`, or a workspace-matching JSONL transcript under
  `~/.gemini/antigravity*/brain` is available; falls back cleanly to no history otherwise.
- **Images**: write image file paths in the draft (`shot.png`, `@shots/a.jpg`, `"C:\My shots\a.webp"`). Existing files
  are forwarded to the enhancer and kept in the result. If a draft contains `[Image #N]` and an image is on the
  clipboard, it is saved to a gitignored `.prompt-enhancer-tmp/` folder in the workspace; otherwise a warning asks for a
  file path. Use separate paths for different images. Multiple distinct marker numbers stop the enhancement
  before it reads an image from the clipboard.
- **Quick Pick & History**: run `Prompt Enhancer: Quick Pick & History` from the Command Palette to launch a mode,
  switch engine or model, or re-open/copy recent enhanced prompts from the current session.
- **Settings**: configure `promptEnhancer.engine` (`antigravity`, `claude`, `omp`, `codex`), `promptEnhancer.binary`,
  `promptEnhancer.model`, `promptEnhancer.effort`, `promptEnhancer.transcriptPath` and the
  [check settings](modes.md#checks-and-settings) `promptEnhancer.tests`, `promptEnhancer.smoke` and `promptEnhancer.videoReview` in IDE Settings,
  or override them with the [environment variables](#antigravity-settings).

## Tern

Nothing to install for Tern itself: install the omp extension or the Claude Code plugin as above. Tern's managed omp uses
the same `~/.omp` as any other omp, so `omp plugin link` run in any terminal installs the extension for it too. Agent
blocks that are already open load it once restarted. For panes on a remote host, install it on that host, where their omp
or `claude` runs.

### Using Tern

[Tern](https://stencil.so/tern) runs omp and Claude Code in its panes, and each loads this package itself, so both work
there as described above. No Tern plugin is involved: Tern's Luau plugins can type into a pane but can't read or replace
omp's composer.

- **omp**: open an agent block (**New agent block**, ⇧⌘A / Ctrl+Shift+A; its command is `omp` unless you changed it) or run
  `omp` in a shell pane. Tern draws omp's composer natively; the keys, slash commands, restore, cancel and attachment chips
  work as in a terminal. If Tern or another plugin intercepts a shortcut, use the matching slash command.
  For example, `/enhance-video <prompt>` also works when **Alt+Shift+F** is taken.
- The enhancer runs with the omp binary of the session it was started from, Tern's managed omp (**Install omp** in the
  palette) included, so it never depends on which `omp` is on `PATH`.
- Closing an agent block (or Tern stopping it) while an enhance runs cancels the enhance.
- **Claude Code**: run `claude` in a pane, or set it as the agent command. `::e` and `/enhance-full` work as in any terminal,
  and the enhanced prompt is copied to the clipboard of the machine `claude` runs on. In a pane on a remote host
  (`tern remote`) that is the remote host's clipboard, so copy the prompt from the hook's message instead.
