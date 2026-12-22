# Technical reference

[Quick start](../README.md) · [Host setup](hosts.md) · [Modes and settings](modes.md) · [Technical reference](internals.md)

Fills gaps in coding prompts before you send them, leaving complete drafts alone. It's the ✨ Enhance from
[omp-companion](https://github.com/ataberkus/omp-companion), packaged as an [oh-my-pi](https://github.com/can1357/oh-my-pi) extension, a
[Claude Code](https://code.claude.com) plugin, a [Google Antigravity](https://antigravity.google) IDE extension, an
Antigravity CLI (`agy`) plugin and an [OpenAI Codex](https://developers.openai.com/codex) CLI plugin; omp and Claude Code
also work inside [Tern](https://stencil.so/tern). Each host runs the enhancer with its own CLI: omp with `omp -p`, Claude
Code with `claude -p`, Codex with `codex exec`, and Antigravity with `agy -p` (Antigravity and Codex can switch to
`claude` / `omp` / `codex` / `antigravity` via `PROMPT_ENHANCER_ENGINE`).

## How it works

Each enhance is one separate, locked-down agent run in the session's folder. It gets the mode's system prompt as text
from `modes` in `core/enhance.mjs`. `core/principle.md` supplies the shared intent, lookup, check and output rules.
Unresolved slots fail the run. The enhancer gets your draft and the last 6 turns of the conversation on stdin and writes nothing.

- `core/coding.md` wraps `core/system-fast.md`, `core/system.md` and `core/system-max.md` for fast, full and max.
  Full and max also use `core/reach.md` and `core/product.md`.
- `core/system-video.md` combines `core/creative-direction.md`, `core/cinematography.md`, `core/motion.md`
  and `core/video-quality.md`. One model run chooses a direction and revises the brief.
  When `videoReview` is enabled, `core/video-review.md` adds [preview instructions](modes.md#video-review) for the
  coding agent. The enhancer keeps the same read-only tools, lookup limit and deadline.
- `core/system-polish.md` anchors each refinement to a baseline, a visible benefit and behaviour to preserve.
- `core/system-3d.md` connects form, scale and surface response to the requested asset, scene or viewer.

Fast and full allow 240 s for prompt generation. Every other mode allows 480 s. The omp and Antigravity CLIs receive
these limits directly. For every engine the parent stops the run after a further 30 s. Shared host hooks allow 540 s.
Cancelling or running out of time ends the enhance at once: the process is asked to stop and killed 3 s later if it is
still there. Once the CLI has reported its final answer it gets 3 s to exit, then the answer is used and the process
stopped; a whole answer that is there when time runs out is used too.

- **omp** (`omp -p`) allows only `read`, `grep` and `glob` inside the repository and excludes `.env` files, in searches too
  (`core/guard.mjs` adds `!.env` patterns to each `grep`, which needs omp 18.13 or later; an older omp can still return
  lines of a `.env` file that git doesn't ignore from a search of its folder).
  Fast allows 6 lookups, full allows 9 and the other modes allow 12
  (`core/guard.mjs`); every discovery provider, MCP, memory and other tools are off (`core/overlay.yml`).
- **Claude Code** (`claude -p`): only `Read`, `Grep` and `Glob`, with the same rules enforced by a `PreToolUse` hook
  (`core/claude-guard.mjs`), which also adds `!.env` patterns to each `Grep`. No settings files are loaded (`--setting-sources ''`), so no user hooks, plugins or MCP
  servers; no session is saved; `--permission-mode dontAsk` denies anything not allowed. It inherits the hook's environment
  plus `CLAUDE_CODE_OAUTH_TOKEN` from `PROMPT_ENHANCER_OAUTH_TOKEN` when set; no settings file is needed to sign in.

- **Antigravity** (`agy -p`): runs `agy --input-format stream-json --output-format stream-json --disable-slash-commands --print-timeout <duration> --settings … -p ""`
  with the draft and conversation on stdin (never in argv). Because `agy` does not expose `--system-prompt`,
  `--tools`, `--setting-sources`, `--strict-mcp-config` or `--no-session-persistence` flags, the mode's system prompt
  rides in `<instructions>` on stdin, `--dangerously-skip-permissions` is omitted, and `--settings` registers
  `core/antigravity-guard.mjs` inline as a `PreToolUse` hook (so the guard enforces `view_file`/`grep_search`/`find_by_name`-only
  lookups inside the repo, no `.env` files, no `Includes` pattern that could match one, no `gitignore: false` searches, and
  the mode's 6/9/12 lookup limit even when
  `agy -p` is spawned from `omp`, Claude Code, or Antigravity IDE). Set `PROMPT_ENHANCER_ENGINE=claude`, `omp` or
  `codex` if you want strict flag-level isolation of user settings/MCP/sessions.
- **Codex** (`codex exec`): `--json --ephemeral --ignore-user-config --ignore-rules --sandbox read-only` with
  `approval_policy="never"`, web search, project docs (`AGENTS.md`), plugins, apps, memories and sub-agents off, and the
  mode's system prompt as `developer_instructions`. `core/codex-guard.mjs` is registered for that run only as a
  `PreToolUse` hook through `-c hooks.PreToolUse=…` (with `--dangerously-bypass-hook-trust`, since a hook passed on the
  command line can't be reviewed in `/hooks`): shell lookups must be plain read-only commands (`rg`, `grep`, `cat`,
  `sed -n`, `ls`, `find`, `Get-Content`, …, also inside `bash -lc` / `pwsh -Command`) on paths inside the repository, no
  `.env` files, no command substitution, writes or `-exec`, and the mode's 6/9/12 lookup limit. Each command has its own list
  of allowed options, and one that isn't listed is refused. Wildcards are expanded and checked first, and a recursive `grep`
  has to exclude `.env` files itself (`rg` skips them). The hook can't see the folder Codex chose for a command, so every
  command is rewritten to run in the repository root, the folder its paths were checked in. Images ride as `--image`.

In omp it runs on an `enhance` model role if you configured one (`modelRoles.enhance` in `config.yml`). Otherwise it uses
the session's model and thinking level. In Claude Code it uses `PROMPT_ENHANCER_MODEL`/`PROMPT_ENHANCER_EFFORT`, or the
session's model and Claude Code's default effort. In Codex it uses those variables, or the session's model (the hook's
`model`) and the model's default effort. In Antigravity CLI it uses `PROMPT_ENHANCER_MODEL`/
`PROMPT_ENHANCER_EFFORT`, or the session's model from `transcriptPath`; in Antigravity IDE it uses IDE settings or those
environment variables.

`core/enhance.mjs` has no host-specific code: `runEnhance({ engine: 'omp' | 'claude' | 'antigravity' | 'codex', mode: 'full' | 'fast' | 'max' | 'video' | 'polish' | '3d', env, … })`,
where `env` may override `PROMPT_ENHANCER_TESTS`, `PROMPT_ENHANCER_SMOKE` and `PROMPT_ENHANCER_VIDEO_REVIEW` from `process.env`.
`omp/index.mjs` (omp extension), `claude/index.mjs` (Claude Code `UserPromptSubmit` and `UserPromptExpansion` hook, wired
up in `hooks/hooks.json`; `skills/enhance-*/SKILL.md` define the slash commands), `codex/index.mjs` (Codex `UserPromptSubmit`
hook, wired up in `codex/hooks.json` with `.codex-plugin/plugin.json` and `codex/skills/enhance-*`),
`antigravity-cli/index.mjs` (Antigravity `PreInvocation` hook, wired up in root `hooks.json` with
`.antigravity-plugin/plugin.json` and `skills/enhance-*/SKILL.md`) and `antigravity/index.mjs` (`antigravity/extension.cjs`,
VS Code-compatible Antigravity IDE extension) are thin front
ends over it. They are Tern's front ends too, since Tern runs omp and Claude Code as they are. The omp front end passes
`runEnhance` the binary running the session (`process.execPath`, whatever Tern names its managed omp), and `omp` on
`PATH` only when omp runs from source under bun or node.

The root `skills/` folder serves Claude Code, Antigravity CLI and omp. Claude Code loads it whatever the manifest says, so
command files beside it would list every mode twice. Each skill has `disable-model-invocation: true`: only you start an
enhance, never the model. Its text is what the model gets when the hook didn't run. Don't add a root `commands/` folder
either: omp loads every `commands/*.md` of an installed package as a slash command of the same name. The scripts
that are both a runnable hook and an imported module (`core/*-guard.mjs`, `claude/`, `codex/`, `antigravity-cli/`)
decide whether they were run with `isEntry` (`core/entry.mjs`), which never throws: omp's compiled binary reports a
virtual `B:\~BUN\…` path as `argv[1]`, and a throw there would fail the omp extension's import and with it every
`/enhance-*` command.

## Develop

```sh
npm test
```

`npm test` runs the offline plugin tests. Preview five Turkish examples with `npm run test:live -- --list`.
`npm run test:live` uses your signed-in CLI for up to five billable enhancements and saves prompts and checklists
in `.prompt-enhancer-results/`. See the [Turkish test guide](testing-tr.md) for single-mode and engine options.
Recounting the [recorded A/B studies](../benchmarks/) doesn't need model credentials. Browser replays run outside this checkout.

The three software prompts also live in omp-companion in `companion/enhance-prompts.mjs`: `core/system-fast.md`, `core/system.md` and
`core/system-max.md` are the `system` of its `ENHANCE_MODES` fast, full and max. Shared rules live in
`core/principle.md` (all modes), `core/coding.md` (fast, full and max), `core/reach.md` and `core/product.md` (full and max). `checks` in `core/enhance.mjs`
corresponds to `enhanceChecks`; `core/overlay.yml` and `core/guard.mjs` are its `ENHANCE_OVERLAY` and
`ENHANCE_GUARD`. Change them in both places, or the two drift apart. The local differences: omp-companion's prompts add a
sentence for a draft that is only images, and `guard.mjs` reads its lookup limit from `PROMPT_ENHANCER_LOOKUP_LIMIT` (set
per mode by `runEnhance`). A re-sync that adds a `{{name}}` slot without a part in `modes` fails `npm test`.
`core/claude-guard.mjs`, `core/antigravity-guard.mjs` and `core/codex-guard.mjs` apply `core/guard.mjs`'s rules to Claude
Code's, Antigravity's and Codex's tools through `core/guard-rules.mjs` (their limit is the hook command's third argument, or
`PROMPT_ENHANCER_LOOKUP_LIMIT` for Antigravity). `core/guard.mjs` repeats those rules because omp-companion copies it as one
file; keep them in step.
