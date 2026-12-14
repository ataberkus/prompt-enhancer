# Prompt Enhancer

Turn a rough coding request into a prompt you can review before sending. Prompt Enhancer can read your repository to find missing requirements, affected files and edge cases. It can leave a complete draft unchanged. It doesn't edit your code.

## Modes

| Mode | Use it when you want to… | omp | Antigravity IDE | CLI prefix |
| --- | --- | --- | --- | --- |
| Fast | Fill essential gaps without adding features. | **Alt+Shift+E** | **Alt+Shift+E** | `::ef` |
| Full | Cover the whole workflow, including affected callers and error recovery. | **Alt+E** | **Alt+E** | `::e` |
| Max | Go beyond Full with distinctive features and tougher quality checks, within your scope. | **Alt+Shift+M** | **Alt+Shift+M** | `::em` |
| [Video](docs/modes.md#video) | Plan a code-driven film or animation with consistent art direction, timed shots and motion. | **Alt+Shift+F** | **Alt+Shift+V** | `::ev` |
| [Design](docs/modes.md#design) | Shape a web or mobile interface around a clear visual hierarchy and accessible interactions. | **Alt+Shift+D** | **Alt+Shift+D** | `::ed` |
| [Game](docs/modes.md#game) | Build an original game around a decision that rewards practice. | **Alt+Shift+G** | **Alt+Shift+G** | `::eg` |
| [Polish](docs/modes.md#polish) | Smooth out a rough edge in existing work while keeping its identity and behaviour. | **Alt+Shift+R** | **Alt+Shift+P** | `::ep` |
| [3D](docs/modes.md#3d) | Plan a model, scene or interactive 3D experience that holds up from multiple angles. | **Alt+Shift+3** | **Alt+Shift+3** | `::e3` |

Try `::ed Design a mobile ticket wallet for a film festival. Keep our existing brand.`
Review what people see first, how they open a ticket and how a long film title fits on a small screen.

Try `::ev Create a 20-second headphone ad using only code. Deliver a 16:9 MP4 at 24 fps.`
Review the proposed concept and sequence before sending the prompt to your coding agent.
For [preview renders before export](docs/modes.md#video-review), set `PROMPT_ENHANCER_VIDEO_REVIEW=true`.

## Install and try it

On GitHub, select the branch you want and choose **Code → Download ZIP**, or clone that branch. Replace `/path/to/prompt-enhancer` with the folder you unpacked or cloned. Use a signed-in CLI. All hosts except omp and its Tern integration need Node.js 20+.

| Host | Install or try | First use |
| --- | --- | --- |
| [omp](docs/hosts.md#omp) | `omp plugin link /path/to/prompt-enhancer` and restart omp. | Type a draft and press **Alt+E** | **Alt+E**. Press it again before editing to restore the original. |
| [Claude Code](docs/hosts.md#claude-code) | Try one local session with `claude --plugin-dir /path/to/prompt-enhancer`. | Enter `::e add rate limiting to uploads`. Paste the result, review and send. |
| [Codex CLI](docs/hosts.md#codex) | [Add the marketplace and plugin](docs/hosts.md#codex), then review and trust the hook in `/hooks`. | Enter `::e add rate limiting to uploads`, then paste and review the result. |
| [Antigravity CLI](docs/hosts.md#antigravity-cli) | [Link the plugin on macOS, Linux or Windows](docs/hosts.md#antigravity-cli) and start `agy`. | Enter `::e add rate limiting to uploads`, then paste and review the result. |
| [Antigravity IDE](docs/hosts.md#antigravity-ide) | [Build and install the VSIX](docs/hosts.md#antigravity-ide), then reload the window. | Select a draft in the editor and press **Alt+E** | **Alt+E**, or press it without a selection to open an input box. |
| [Tern](docs/hosts.md#tern) | Install omp's extension or Claude Code's plugin on the machine running the pane. Restart the agent block. | Use **Alt+E** | **Alt+E** in omp or `::e` in Claude Code. |

Each enhancement uses a separate model call and may incur charges. [Host setup and troubleshooting](docs/hosts.md) · [Modes and settings](docs/modes.md) · [How it works](docs/internals.md)

Run `npm test` offline or preview the five optional live examples with `npm run test:live -- --list`. [Türkçe test kılavuzu](docs/testing-tr.md)

## Benchmarks

**[Eight modes on one real project](benchmarks/yuva/)** · [Prompts](benchmarks/yuva/prompts.md) · [Scores and timings](benchmarks/yuva/scores.md)

On the first try, Enhanced won **4 of 8** tasks, tied one and lost three. The last pair favoured Enhanced in every mode after tuning on those same tasks. Across all 37 fresh pairs, including retries, Enhanced won 17, tied one and lost 19. Compare the [two films](benchmarks/yuva/#video), [playthroughs](benchmarks/yuva/#game) and [3D views](benchmarks/yuva/#3d) to see what improved and what got worse.

**[Rough prompts, first attempts only](benchmarks/yuva/rough/)** · Enhanced won five of eight new tasks, tied one and lost two. The project fingerprint changed during that round. On a locked snapshot, we then compared Raw, the existing mode and a proposed revision on nine more tasks. Only **Polish** cleared the adoption rule. [See all 27 outputs side by side](benchmarks/yuva/rough/trios.md), including the rejected Max and Design revisions.

**Earlier coding benchmark**

In [20 paired attempts](benchmarks/), enhanced prompts produced **18/20 complete patches** versus **15/20 raw**. Estimated total cost rose from **$2.58 to $5.76** including enhancement. Only two tasks (four attempts per side) were held out from tuning.
