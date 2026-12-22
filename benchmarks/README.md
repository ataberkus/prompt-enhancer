# Does enhancing the prompt change the code?

For all eight modes, see the separate [Yuva comparison](yuva/): [requests and rewrites](yuva/prompts.md), [side-by-side outputs](yuva/#compare-the-outputs) and [the full run history](yuva/scores.md). The [rough-prompt follow-up](yuva/rough/) covers 17 new tasks, including the proposed changes we rejected. Neither study contributes to the patch counts below.

We gave the same coding model either the original Turkish request or the enhanced version, then tested its **first patch**. [Read both inputs for every trial](projects/prompts.md), including the failures. The tests score the code, not how impressive the prompt sounds.

## At a glance

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/headline-dark.svg">
  <img src="assets/headline-light.svg" width="480" alt="Raw request versus enhanced prompt (v4), 20 attempts per side, 16 on development tasks and 4 held out. Complete patches: raw 15/20, enhanced 18/20. Required checks: raw 170/182, enhanced 180/182. Estimated cost for all 20 attempts: raw $2.58, enhanced $5.76. Mean time per attempt: raw 32.83 s, enhanced 79.07 s. Caveats: only 4 attempts per side were held out, search and paused-query trials regressed, and the task-level sign-flip p = 0.375.">
</picture>

| 20 attempts per side | Raw request | Enhanced (`v4`) |
| --- | ---: | ---: |
| Complete patches | 15/20 | **18/20** |
| Required checks | 170/182 | **180/182** |
| Estimated cost, all 20 attempts | **$2.58** | $5.76 |
| Mean time per attempt | **32.83 s** | 79.07 s |

> [!IMPORTANT]
> **Read these before the numbers.**
> - **Earlier prompts:** `v4` is the prompt set of commit [f9029de](https://github.com/ataberkus/prompt-enhancer/commit/f9029de). The Full, Fast and Max prompts have changed since, and the current ones have not been run on these tasks.
> - **Mostly development data:** 16 of the 20 attempts per side came from tasks used while tuning the prompts. Only [2 tasks, 4 attempts per side](#wider-comparison) were held out, where the result was 2/4 raw vs 3/4 enhanced.
> - **Regressions:** enhanced [search trial 2](projects/prompts.md#search) reverted a filter the user had chosen; both raw attempts kept it. Enhanced [paused queries trial 2](projects/prompts.md#paused) still called the predicate on an idle row, as both raw patches did.
> - **Not significant:** the exploratory task-level sign-flip test gave `p = 0.375`. The difference is not proof of a general advantage.
> - **Cost and time:** the enhanced runs cost about 2.2× as much and took about 2.4× as long per attempt.

Bold marks the better value in each row; lower is better for cost and time. Recorded values: [`projects/metrics.json`](projects/metrics.json) (`comparison.aggregate`). Jump to: [same-task revisions](#same-tasks-different-revisions) · [wider comparison](#wider-comparison) · [scoring](#how-we-scored-it) · [earlier studies](#earlier-studies) · [verify](#verify-the-records) · [replay](#replay-the-project-checks)

## Same tasks, different revisions

Four tasks, two attempts each, on the same pinned versions of TanStack Query, date-fns and Chart.js. A patch only counts as complete if it applies, builds, and passes every required check without a runtime error.

| Input to the coding model | Complete | Required checks | Optional checks | Est. cost, 8 runs |
| --- | ---: | ---: | ---: | ---: |
| Raw request | 6/8 | 80/82 | 18/18 | $0.88 |
| Pre-adaptive working snapshot (`prior`) | 5/8 | 69/82 | 16/18 | $2.71 |
| [b357c7d](https://github.com/ataberkus/prompt-enhancer/commit/b357c7d) (`published`) | 5/8 | 69/82 | 15/18 | $1.67 |
| [f9029de](https://github.com/ataberkus/prompt-enhancer/commit/f9029de) (`v4`) | **8/8** | **82/82** | 17/18 | $1.84 |

These were **development tasks**, not independent validation. The exact eight raw outputs were reused. `prior` is an intermediate prompt snapshot, **not** commit `ce127af`. See [earlier results](projects/complex-metrics.json), [rounds v1–v3](projects/development-rounds.json), [v4](projects/metrics.json) and the [original criteria](projects/cases.json).

### What changed in a real patch?

In [the first hydration trial](projects/prompts.md#hydrate), both patches ended with the right cached data and region. The raw patch updated the data **before** the metadata. The first subscriber received `['west', 'new']` even though the new region was `south`. The enhanced prompt asked what that subscriber must see during the update. The patch installed the metadata before notifying subscribers and the same probe recorded `['south', 'new']`. The second raw attempt also passed. [Probe source](projects/probes.mjs)

The [Chart.js task](projects/prompts.md#legend) shows why screenshots matter. Both of these 360 px runs passed the click test. Only the second showed the entire “Show less” label. **No extra points** were added for this observation.

| Raw, trial 1 | Enhanced, trial 1 |
| --- | --- |
| ![Raw chart with clipped legend action](projects/legend-raw-1-narrow.png) | ![Enhanced chart with readable Show less action](projects/legend-v4-1-narrow.png) |

## Wider comparison

The first row below is the **same** eight attempts as above, not eight more. The second group started as a holdout for v3, then informed v4. Only the last two tasks were untouched by tuning. They use familiar repositories, not new ones.

| Tasks (two attempts per task) | Raw complete | v4 complete | Raw required | v4 required |
| --- | ---: | ---: | ---: | ---: |
| [Cache hydration, filters, ISO fractions, chart legend](projects/cases.json) | 6/8 | 8/8 | 80/82 | 82/82 |
| [Keyed updates, weekend options, search, undo](projects/unseen.json) | 7/8 | 7/8 | 60/68 | 67/68 |
| [Held out: holiday arithmetic, paused queries](projects/fresh.json) | 2/4 | 3/4 | 30/32 | 31/32 |
| **Total** | **15/20** | **18/20** | **170/182** | **180/182** |

- **Trade-off:** mean time per attempt rose from 32.83 to 79.07 seconds. Estimated cost for 20 attempts rose from $2.58 to $5.76, including enhancement. These are recorded CLI estimates for accepted responses, not invoices. Cache state, retries and service load affect them.
- **Regression:** in [search trial 2](projects/prompts.md#search), clearing the search reverted a filter the user had deliberately changed. Both raw attempts kept it. In [paused queries trial 2](projects/prompts.md#paused), v4 returned the right count but still called the predicate on an idle row, as both raw patches did.
- **Sensitivity:** one raw undo patch tried to create an existing file, losing eight checks. Removing that pair leaves 15/19 vs 17/19 complete and 170/174 vs 172/174 required. The ten tasks and their checks are correlated. The exploratory task-level sign-flip result was `p = 0.375`; the measured difference is not proof of a general advantage.

### How we scored it

- OMP, `anthropic/claude-opus-5-5`, medium thinking, no subagents or model judge. Every mode used its default settings. The implementation model had the same source snapshot, read-only tools and 24-lookup limit in both conditions. It supplied a single JSON patch without seeing the checks or their output. No manual patch fixes counted.
- The [runner](projects/grade.mjs) applies edits in memory. It uses esbuild, targeted TypeScript consumers and Chromium, including real [legend clicks](projects/legend.mjs), [Vue and TodoMVC interactions](projects/unseen.mjs) and [the held-out probes](projects/fresh.mjs). These are not full upstream test suites. Documentation checks only test for mentions. Optional checks never rescue a failed requirement.
- The initial search driver missed a documented `/` shortcut. It also tried Escape before clearing the input. All affected saved patches were replayed with the corrected driver. Both sets of results are retained, including `initial-search-check.zip` in the project samples. The scorer still requires clearing to preserve an intervening filter choice.
- The CLI occasionally emitted a tool event outside the allowed `read`/`grep`/`glob` set. Four streams across the project studies were rejected before saving a patch and those slots were repeated. Their metadata is in `interruptions/`. Malformed or failing patches from accepted streams still count. See the [protocol](projects/protocol.json) and [holdout decision](projects/extension.json).

## Earlier studies

These use smaller fixtures and different scoring. Do not pool them with the 20 project attempts.

| Study | What it tested | What happened |
| --- | --- | --- |
| [Original](original/comparison.json) · [6 drafts](original/cases.json) and [bookmark holdout](original/holdout.json) | `312138e`, `ce127af`, then the intermediate `final` snapshot; two rewrites each. [Queue tests](original/check-queue.py) and [palette interactions](original/check-palette.py) used the first rewrite. | Mean lengths: 5,297 → 2,744 → 1,333 characters. All three original palette runs timed out at 240 s. In the separate compact comparison the three arms passed 19, 20 and 20 of 20 combined required checks. `ce127af` passed one more optional check than the intermediate snapshot. No clear originality winner. |
| [Adaptive](adaptive/metrics.json) · [12 drafts](adaptive/cases.json) | The intermediate snapshot vs `b357c7d`, plus raw inputs for five [implementation tasks](adaptive/check-products.py). Includes [word counts](adaptive/counter-ui.py), [keyboard interactions](adaptive/interactions.py) and [blinded observations](adaptive/blind-scores.json). | The adaptive version preserved 6/6 ready drafts with no lookups; the prior snapshot preserved 0/6. Two empty responses meant 8/10 first-call completions vs 10/10 for raw. After those two retries all three arms passed 60/60 required checks. |

`final` in the original study = `before` in the adaptive study = `prior` in the project study. `after` in the adaptive study = `published` in the project study. There is **no direct large-project comparison** between `ce127af` and `f9029de`.

## Verify the records

From the repository root, using Python 3.11+ (`python3` on systems without a `python` alias):

```sh
python benchmarks/verify.py
```

This offline command checks archive hashes, compares the published JSON with its captured copies, and recounts outcomes from the per-check verdicts. **No model, browser, network or third-party Python package is required.** It does not execute the generated code. Manual labels, such as the blinded word-counter scores, are recounted, not independently re-judged.

[Original samples](original/samples.zip) · [Adaptive samples](adaptive/samples.zip) · [Project samples](projects/samples.zip) · [Upstream notices](NOTICE.md)

To inspect individual answers and replay them, unpack to a **new sibling directory** outside this checkout. Generated code is untrusted; run browser replays in a disposable environment. Only the optional live composer and model collection scripts need a signed-in model provider.

```sh
python benchmarks/verify.py --unpack ../enhance-replay
npm test
```

`npm test` runs the separate plugin regression tests.

`hosts.mjs` verifies that a checkout sends the recorded default prompts and that four engines agree across three modes and four combinations of test/smoke settings. The prompts have changed since the study, so on the current code it stops with `full changed since f9029de`. Run it on [ab0c44b](https://github.com/ataberkus/prompt-enhancer/commit/ab0c44b), the commit that published these records with the measured prompts:

```sh
git worktree add ../enhance-v4 ab0c44b
node ../enhance-v4/benchmarks/hosts.mjs ../enhance-replay/projects/v4.json
git worktree remove ../enhance-v4
```

 [Recorded verification](projects/verification.json) · [Alt+E restore transcript](projects/pty-v4.json)

### Replay the project checks

From the repository root after unpacking, use Node 24 and npm. [prepare.py](projects/prepare.py) downloads the four [SHA-256 pinned archives](projects/sources.json) and extracts only the relevant project trees, without installing or running their scripts. Alternatively put `query.tar.gz`, `date-fns.tar.gz`, `Chart.js.tar.gz` and `todomvc.tar.gz` in the unpacked `projects` directory first.

```sh
cd ../enhance-replay/projects
python prepare.py
npm install --no-save --ignore-scripts --no-package-lock esbuild@0.25.5 typescript@5.7.3 @types/node@22.13.0 playwright-core@1.61.1 @date-fns/tz@1.2.0 @kurkle/color@0.3.4 vue@3.5.13 vue-demi@0.14.10 todomvc-common@1.0.5 todomvc-app-css@2.4.2
node node_modules/playwright-core/cli.js install chromium --only-shell
node grade.mjs hydrate
```

Run `node grade.mjs` with no task names to replay all 88 project patches, ten untouched controls and two unscored diagnostics. To use an existing Chromium binary, set `CHROME_EXE`. The runner compares verdicts with `results/`, writes new output to `replay/`, and stops on a mismatch. An expected failed patch is a successful reproduction if the same checks fail. Original answers are under `answers/`, e.g. `hydrate-v4-1-product.json` and `hydrate-raw-1-product.json`.

### Replay the small fixtures

From the repository root, in a Python virtual environment:

```sh
python -m pip install playwright==1.61.0
python -m playwright install chromium --only-shell
cd ../enhance-replay
python original/check-queue.py
python original/check-palette.py
python adaptive/check-products.py final
python adaptive/counter-ui.py final
python adaptive/interactions.py
```

The small-fixture scripts write into the unpacked copy, not the archives. The palette uses random colours, and clipboard, font and viewport behaviour can vary. The original raw measurements and historical scripts remain in the bundles. Follow the replay commands here rather than the environment notes from the original experiments.

**Optional live checks (Windows only, consume model credits):** install `pywinpty==3.1.2` and `pyte==0.8.2`, sign in to OMP, and from the repository root run `python ../enhance-replay/adaptive/composer.py` for `/enhance-fast` or `python ../enhance-replay/projects/composer.py` for Alt+E after preparing the fixtures. Model collection scripts in the bundles are historical, not needed for replay. A new model run will not necessarily reproduce these samples.
