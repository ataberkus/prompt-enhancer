// Prompt enhancer core: one read-only, locked-down agent run (`omp -p`, `claude -p`, `agy -p` or `codex exec`) that rewrites a
// draft into a repo-grounded spec. Host-agnostic: omp/index.mjs, claude/index.mjs, antigravity-cli/index.mjs,
// antigravity/index.mjs and codex/index.mjs are front ends; others can call runEnhance the same way.
// The fast/full/max templates, shared rules, `checks`, overlay.yml and guard.mjs have counterparts in omp-companion
// (companion/enhance-prompts.mjs ENHANCE_*, enhanceChecks); keep them in sync. claude-guard.mjs, antigravity-guard.mjs and
// codex-guard.mjs apply guard.mjs's rules to Claude Code's, Antigravity's and Codex's tools; keep them in step.
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describeCommand } from './codex-guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const files = {
	system: path.join(here, 'system.md'),
	systemFast: path.join(here, 'system-fast.md'),
	systemMax: path.join(here, 'system-max.md'),
	systemVideo: path.join(here, 'system-video.md'),
	systemPolish: path.join(here, 'system-polish.md'),
	system3D: path.join(here, 'system-3d.md'),
	coding: path.join(here, 'coding.md'),
	creative: path.join(here, 'creative-direction.md'),
	motion: path.join(here, 'motion.md'),
	cinematography: path.join(here, 'cinematography.md'),
	quality: path.join(here, 'video-quality.md'),
	review: path.join(here, 'video-review.md'),
	reach: path.join(here, 'reach.md'),
	principle: path.join(here, 'principle.md'),
	product: path.join(here, 'product.md'),
	overlay: path.join(here, 'overlay.yml'),
	guard: path.join(here, 'guard.mjs'),
	claudeGuard: path.join(here, 'claude-guard.mjs'),
	antigravityGuard: path.join(here, 'antigravity-guard.mjs'),
	codexGuard: path.join(here, 'codex-guard.mjs'),
};

// A checkout with core.autocrlf has CRLF prompt files; the placeholders below match LF.
const text = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// Fills every {{name}} in a prompt; a placeholder without a part fails the enhance instead of reaching the model.
function fill(prompt, parts) {
	return prompt.replace(/\{\{([a-z]+)\}\}/g, (_, k) => {
		if (!Object.hasOwn(parts, k)) throw new Error(`Unknown prompt placeholder {{${k}}}; update the mode parts in core/enhance.mjs.`);
		return parts[k];
	});
}

// Tests and app smoke runs apply to every mode. Only Video can request an extra render review.
export const CHECK_ENV = {
	tests: 'PROMPT_ENHANCER_TESTS', smoke: 'PROMPT_ENHANCER_SMOKE', videoReview: 'PROMPT_ENHANCER_VIDEO_REVIEW',
};
const on = v => /^(1|true|yes|on)$/i.test(String(v ?? '').trim());
export function checkOptions(env = process.env) {
	return Object.fromEntries(Object.entries(CHECK_ENV).map(([key, name]) => [key, on(env[name])]));
}
// The same verification policy applies to changes in every mode.
export function checks({ tests = false, smoke = false } = {}) {
	return [
		'- the repository\'s existing automated checks pass: ask for the applicable commands you found;',
		tests
			? '- the agent adds tests for the new behaviour, and a regression test for a bug fix, where a test setup exists; otherwise use the build, not a new framework;'
			: '- no new tests unless the draft asks for them, regression tests included; fix only tests broken by the change;',
		smoke
			? '- after checks the agent may run the app once to verify the result and layout, then stop what it started.'
			: '- no smoke runs unless the draft asks for one. This overrides normal requirements for browsers, servers, emulators and watchers. Summarize as “no smoke runs, even if normally required”.',
	].join('\n');
}

// Resolve draft references locally: the model only has to generate the missing part.
const KEEP_DRAFT = '<keep-draft/>';
const APPEND_DRAFT = '<append-to-draft/>';

const codingBrief = {
	wrapper: files.coding,
	goal: 'an open product',
	detail: "For bounded work lead with the highest-risk omission. Use one short contrast per independent risk, often one to three sentences total. Don't turn edge cases into new features.",
};
const productBrief = { ...codingBrief, parts: { reach: files.reach, product: files.product } };
const videoBrief = {
	parts: {
		creative: files.creative, cinematography: files.cinematography, motion: files.motion,
		quality: files.quality,
	},
	goal: 'the viewer’s experience in an open creative brief',
	detail: 'Give an open piece room for a vivid sequence. Keep targeted edits brief and local.',
	review: ({ videoReview }) => videoReview
		? text(files.review).trimEnd()
		: 'Use the requested output or an allowed smoke run for review. Only ask for extra preview renders if the user requests them.',
};
const polishBrief = {
	goal: 'the finish of existing work within the requested scope',
	detail: 'Lead with the most important friction and its observable improvement. Keep a small refinement short.',
	review: ({ smoke }) => smoke
		? 'For app changes, use the single permitted comparison run to check the affected state against existing evidence, then stop what was started. Do not launch a second baseline build.'
		: 'For changes, compare statically against available source and supplied evidence. Only request live inspection if the user explicitly asks for it.',
};

const sceneBrief = {
	goal: 'the form, spatial coherence and material quality of an open 3D brief',
	detail: 'State what should be delivered and what makes the subject read in three dimensions. Keep a local edit narrow.',
	review: ({ smoke }) => smoke
		? 'For an interactive deliverable, use the single permitted viewer run to inspect the critical angle and interaction, then stop what was started.'
		: 'For scene changes, use static scene checks and the requested outputs. Only request a live viewer check if the user explicitly asks for it.',
};

function promptMode(file, lookups, { brief = codingBrief, seconds = 240 } = {}) {
	return {
		lookups, seconds,
		prompt(opts = checkOptions()) {
			const fragments = Object.fromEntries(Object.entries(brief.parts ?? {}).map(([name, path]) => [name, text(path).trimEnd()]));
			if (brief.review) fragments.review = brief.review(opts);
			const mode = fill(text(file), fragments).trimEnd();
			return fill(text(files.principle), {
				goal: brief.goal, detail: brief.detail,
				guidance: brief.wrapper ? fill(text(brief.wrapper), { mode }).trimEnd() : mode,
				lookups, keep: KEEP_DRAFT, append: APPEND_DRAFT, checks: checks(opts),
			});
		},
	};
}

export const modes = {
	full: {
		...promptMode(files.system, 9, { brief: productBrief }),
		key: 'alt+e', command: 'enhance-full', marker: '::e', verb: 'Enhancing', title: 'Enhance',
		what: 'a complete brief for the requested flow',
	},
	fast: {
		...promptMode(files.systemFast, 6),
		key: 'alt+shift+e', command: 'enhance-fast', marker: '::ef', verb: 'Fast-enhancing', title: 'Enhance (fast)',
		what: 'a lean prompt with only essential gaps filled',
	},
	max: {
		...promptMode(files.systemMax, 12, { brief: productBrief, seconds: 480 }),
		key: 'alt+shift+m', command: 'enhance-max', marker: '::em', verb: 'Max-enhancing', title: 'Enhance (max)',
		what: 'a focused brief for products, UI/UX or games, with distinctive features where scope allows',
	},
	video: {
		...promptMode(files.systemVideo, 12, { brief: videoBrief, seconds: 480 }),
		key: 'alt+shift+v', command: 'enhance-video', marker: '::ev', verb: 'Developing video brief', title: 'Enhance (video)',
		what: 'a creative brief for code-driven video with art direction, motion and timing',
		example: 'create a 20-second headphone ad using only code',
	},
	polish: {
		...promptMode(files.systemPolish, 12, { brief: polishBrief, seconds: 480 }),
		key: 'alt+shift+p', command: 'enhance-polish', marker: '::ep', verb: 'Refining the brief', title: 'Enhance (polish)',
		what: 'a focused brief for improving existing work while preserving its identity and behaviour',
		example: 'polish the save feedback in the current editor without changing its layout',
	},
	'3d': {
		...promptMode(files.system3D, 12, { brief: sceneBrief, seconds: 480 }),
		key: 'alt+shift+3', command: 'enhance-3d', marker: '::e3', verb: 'Developing 3D brief', title: 'Enhance (3D)',
		what: 'a 3D brief with coherent geometry, scale, materials, lighting and camera direction',
		example: 'model a handmade ceramic mug in code and export it as GLB',
	},
};
export const MARKERS = Object.fromEntries(Object.entries(modes).map(([id, m]) => [m.marker, id]));

// Empty submissions stay in the host. Show the spelling it accepts and an example in the selected mode.
export function draftHint(mode = 'full', sigil = '/') {
	const { marker, command, example = 'fix the login redirect' } = modes[mode];
	return `Write a prompt after ${marker} or ${sigil}${command}. Try \`${marker} ${example}\`.`;
}

// guard.mjs runs inside the omp child and antigravity-guard.mjs inside agy, so they get their limit/counter through the environment.
export const LOOKUP_LIMIT_ENV = 'PROMPT_ENHANCER_LOOKUP_LIMIT';
export const GUARD_COUNTER_ENV = 'PROMPT_ENHANCER_GUARD_COUNTER';
// Set in every enhancer run's environment: a front-end hook that the run loads anyway (Codex loads the user's hooks) lets it be.
export const CHILD_ENV = 'PROMPT_ENHANCER_CHILD';

// Let the CLI report its own timeout before the parent stops it. Host hooks allow another 30 s.
const timeoutSeconds = mode => (modes[mode] ?? modes.full).seconds;

// The draft never goes in argv (stdin only): no quoting hazards and no Windows 32K command-line limit.
// --system-prompt replaces OMP's coding-agent prompt (omp takes a value with a newline as the text, not a file path); the
// overlay turns off every discovery provider and non-lookup tool; the guard (-e loads even under --no-extensions) confines
// read/grep/glob to the repository and the mode's lookup limit. Images go as `@file` arguments, which omp attaches as
// image blocks after the stdin text, in argv order.
export function ompArgs({ model, thinking, images = [], mode = 'full', checks } = {}) {
	return ['-p', '--mode', 'json', '--no-session', '--no-title', '--no-skills', '--no-extensions', '--no-rules', '--no-lsp',
		'--tools=read,grep,glob', '--approval-mode=always-ask', `--max-time=${timeoutSeconds(mode)}`, `--config=${files.overlay}`, '-e', files.guard,
		...(model ? [`--model=${model}`] : []), ...(thinking ? [`--thinking=${thinking}`] : []), `--system-prompt=${modes[mode].prompt(checks)}`,
		...images.map(({ file }) => `@${path.resolve(file)}`)];
}

// --setting-sources '' loads no settings files, so no user hooks, plugins or MCP config; --strict-mcp-config drops the
// rest of MCP. Only Read/Grep/Glob exist, and claude-guard.mjs (a PreToolUse hook from --settings, which still loads)
// allows or denies each call, counting lookups in `lookups` against the mode's limit. dontAsk denies anything the guard leaves undecided.
export function claudeArgs({ model, thinking, lookups, images = [], mode = 'full', checks } = {}) {
	const q = p => `"${p.replace(/\\/g, '/')}"`; // forward slashes and double quotes work in both Git Bash and PowerShell
	const { prompt, lookups: limit } = modes[mode];
	const settings = { hooks: { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: `node ${q(files.claudeGuard)} ${q(lookups)} ${limit}`, timeout: 30 }] }] } };
	return ['-p', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config',
		'--disable-slash-commands', '--tools', 'Read,Grep,Glob', '--permission-mode', 'dontAsk', '--settings', JSON.stringify(settings),
		...(images.length ? ['--input-format', 'stream-json'] : []),
		...(model ? ['--model', model] : []), ...(thinking ? ['--effort', thinking] : []), '--system-prompt', prompt(checks)];
}

export const MEDIA = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
function imageMedia(file) {
	const media = MEDIA[path.extname(file).slice(1).toLowerCase()];
	if (!media) throw new Error(`Not a supported image (png, jpg, gif, webp): ${file}`);
	return media;
}
// Images ride in one stream-json user message (text stdin cannot carry them), each after its label: the path as the draft wrote it.
// images: [{ label, file }].
export function claudeInput(text, images = []) {
	if (!images.length) return text;
	const content = images.flatMap(({ label, file }) => [{ type: 'text', text: label },
		{ type: 'image', source: { type: 'base64', media_type: imageMedia(file), data: readFileSync(file).toString('base64') } }]);
	return JSON.stringify({ type: 'user', message: { role: 'user', content: [...content, { type: 'text', text }] } }) + '\n';
}

// omp cannot interleave text and images in its prompt: the `@file` images (ompArgs) follow the stdin text, each announced by
// a `<file name="…">` line in the same order. The list ties each label (`[Image #N]`) to its place in that order.
export function ompInput(text, images = []) {
	if (!images.length) return text;
	for (const { file } of images) imageMedia(file);
	const list = images.map(({ label, file }, i) => `${label}: attached image ${i + 1} (${path.resolve(file)})`);
	return `${text}\n<images>\n${list.join('\n')}\n</images>`;
}

// agy reads NDJSON user turns on stdin with `--input-format stream-json --output-format stream-json -p ""`, so the draft
// never goes in argv. `--disable-slash-commands` prevents recursive slash/skill expansion, `--settings` registers
// `antigravity-guard.mjs` inline (so the guard runs even when `agy -p` is spawned from omp, Claude Code or Antigravity
// IDE without the CLI plugin installed), and leaving off `--dangerously-skip-permissions` keeps default `request-review`.
export function antigravityArgs({ model, thinking, lookups, mode = 'full' } = {}) {
	const q = p => `"${p.replace(/\\/g, '/')}"`;
	const limit = modes[mode]?.lookups ?? 9;
	const settings = lookups
		? ['--settings', JSON.stringify({ hooks: { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: `node ${q(files.antigravityGuard)} ${q(lookups)} ${limit}`, timeout: 30 }] }] } })]
		: [];
	return ['--input-format', 'stream-json', '--output-format', 'stream-json', '--disable-slash-commands', '--print-timeout', `${timeoutSeconds(mode)}s`,
		...settings, ...(model ? ['--model', model] : []), ...(thinking ? ['--effort', thinking] : []), '-p', ''];
}

// agy's stream-json input accepts text content blocks only and has no --system-prompt CLI flag, so the mode's system
// prompt rides at the top of the user message inside <instructions>, and image paths are listed in <images> for view_file.
export function antigravityInput(text, images = [], mode = 'full', checks) {
	for (const { file } of images) imageMedia(file);
	const imgBlock = images.length
		? `\n<images>\n${images.map(({ label, file }, i) => `${label}: image ${i + 1} (${path.resolve(file)})`).join('\n')}\n</images>`
		: '';
	const content = `<instructions>\n${modes[mode].prompt(checks)}\n</instructions>\n\n${text}${imgBlock}`;
	return JSON.stringify({ event: 'user', message: { role: 'user', content } }) + '\n';
}

// Finds the Antigravity CLI binary: explicit override, current agy executable, default ~/.gemini/bin/agy(.exe), or PATH.
export function findAntigravityBin(env = process.env, { execPath = process.execPath, homeDir = os.homedir(), platform = process.platform, exists = existsSync } = {}) {
	if (env?.PROMPT_ENHANCER_ANTIGRAVITY) return env.PROMPT_ENHANCER_ANTIGRAVITY;
	if (execPath && /^agy(\.exe)?$/i.test(path.basename(execPath))) return execPath;
	const installed = path.join(homeDir, '.gemini', 'bin', platform === 'win32' ? 'agy.exe' : 'agy');
	if (exists(installed)) return installed;
	return 'agy';
}

function parseHttpError(msg, statusCode) {
	const m = String(msg || '').match(/\bHTTP\s+(401|403)\b|\bstatus(?:\s+code)?[:\s]+(401|403)\b/i);
	const status = Number(statusCode || m?.[1] || m?.[2] || 0);
	if (!status) return undefined;
	const code = String(msg || '').match(/\b(UNAUTHENTICATED|PERMISSION_DENIED|oauth_[a-z_]+|invalid_grant)\b/i)?.[1];
	return { status, ...(code ? { code } : {}) };
}

// The node that runs a guard or a JS launcher: this process when it is node, else node on PATH (an IDE extension host is Electron).
const nodeCommand = (execPath = process.execPath) => /^node(\.exe)?$/i.test(path.basename(execPath)) ? execPath : 'node';

// `codex exec` reads the draft from stdin (no PROMPT argument) and prints JSONL events (--json). Lockdown: a read-only
// sandbox and approval_policy "never" (a command that needs more fails instead of asking); --ephemeral saves no session;
// --ignore-user-config, --ignore-rules and the feature switches leave out config.toml (MCP servers, profiles), execpolicy
// rules, plugins, apps, memories and subagents, web_search "disabled" the hosted search hooks can't see, and
// project_doc_max_bytes=0 the repository's AGENTS.md. codex-guard.mjs, a PreToolUse hook from -c (the session-flags layer),
// allows only read/search/list commands inside the repository and counts them in `lookups` against the mode's limit;
// --dangerously-bypass-hook-trust lets that hook run without a trust entry, since nothing persists the session-flags layer.
// The mode's prompt goes in as developer_instructions, images as --image (Codex splits that flag's value at commas).
export function codexArgs({ model, thinking, lookups, images = [], mode = 'full', checks, cwd } = {}) {
	const q = p => `"${String(p).replace(/\\/g, '/')}"`;
	const node = nodeCommand();
	const guard = lookups ? `${node === 'node' ? node : q(node)} ${q(files.codexGuard)} ${q(lookups)} ${modes[mode].lookups}${cwd ? ` ${q(cwd)}` : ''}` : '';
	return ['exec', ...images.flatMap(({ file }) => ['--image', path.resolve(file)]),
		'--json', '--color', 'never', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules',
		'--sandbox', 'read-only', '-c', 'approval_policy="never"', '-c', 'web_search="disabled"', '-c', 'project_doc_max_bytes=0',
		...['plugins', 'apps', 'memories', 'multi_agent'].flatMap(f => ['--disable', f]),
		...(guard ? ['--dangerously-bypass-hook-trust', '-c', 'features.hooks=true',
			'-c', `hooks.PreToolUse=[{matcher="*",hooks=[{type="command",command=${JSON.stringify(guard)},timeout=30}]}]`] : []),
		// Codex's highest reasoning effort is xhigh; `max` (the other engines' top level) means that.
		...(model ? ['--model', model] : []), ...(thinking ? ['-c', `model_reasoning_effort=${JSON.stringify(thinking === 'max' ? 'xhigh' : thinking)}`] : []),
		'-c', `developer_instructions=${JSON.stringify(modes[mode].prompt(checks))}`];
}

// The draft and conversation on stdin; the attached images (codexArgs) follow it in argv order, listed by label.
export function codexInput(text, images = []) {
	for (const { file } of images) {
		imageMedia(file);
		if (path.resolve(file).includes(',')) throw new Error(`Codex can't attach an image whose path has a comma (codex exec --image splits at commas): ${file}. Rename or move it, then try again.`);
	}
	if (!images.length) return text;
	const list = images.map(({ label, file }, i) => `${label}: attached image ${i + 1} (${path.resolve(file)})`);
	return `${text}\n<images>\n${list.join('\n')}\n</images>`;
}

const CODEX_TARGETS = {
	'linux-x64': 'x86_64-unknown-linux-musl', 'linux-arm64': 'aarch64-unknown-linux-musl',
	'darwin-x64': 'x86_64-apple-darwin', 'darwin-arm64': 'aarch64-apple-darwin',
	'win32-x64': 'x86_64-pc-windows-msvc', 'win32-arm64': 'aarch64-pc-windows-msvc',
};
// The native codex inside an npm @openai/codex package (`root`), in its current or older layout, or null.
export function codexVendorBin(root, { platform = process.platform, arch = process.arch, exists = existsSync } = {}) {
	const triple = CODEX_TARGETS[`${platform}-${arch}`];
	if (!root || !triple) return null;
	const exe = platform === 'win32' ? 'codex.exe' : 'codex', pkg = `codex-${platform}-${arch}`;
	return [
		path.join(root, 'node_modules', '@openai', pkg, 'vendor', triple, 'bin', exe),
		path.join(path.dirname(root), pkg, 'vendor', triple, 'bin', exe),
		path.join(root, 'vendor', triple, 'bin', exe),
		path.join(root, 'vendor', triple, 'codex', exe),
	].find(p => exists(p)) ?? null;
}

// Finds the Codex CLI: explicit override, the native binary of the codex running this session (its npm launcher exports
// CODEX_MANAGED_PACKAGE_ROOT to the session and so to hooks), codex(.exe) on PATH, the native binary behind an npm
// codex.cmd on PATH (Windows), the usual install folders (an IDE started from the desktop may lack them on PATH), or `codex`.
export function findCodexBin(env = process.env, { homeDir = os.homedir(), platform = process.platform, arch = process.arch, exists = existsSync } = {}) {
	if (env?.PROMPT_ENHANCER_CODEX) return env.PROMPT_ENHANCER_CODEX;
	const get = k => env?.[Object.keys(env || {}).find(n => n.toLowerCase() === k.toLowerCase()) ?? k];
	const vendor = root => codexVendorBin(root, { platform, arch, exists });
	const managed = vendor(get('CODEX_MANAGED_PACKAGE_ROOT'));
	if (managed) return managed;
	const win = platform === 'win32', p = win ? path.win32 : path.posix;
	const dirs = String(get('PATH') ?? '').split(win ? ';' : ':').filter(Boolean);
	for (const dir of dirs) {
		const exe = p.join(dir, win ? 'codex.exe' : 'codex');
		if (exists(exe)) return exe;
		const shim = win && vendor(p.join(dir, 'node_modules', '@openai', 'codex'));
		if (shim && exists(p.join(dir, 'codex.cmd'))) return shim;
	}
	const fallbacks = win
		? [get('APPDATA') && vendor(p.join(get('APPDATA'), 'npm', 'node_modules', '@openai', 'codex'))]
		: [p.join(homeDir, '.local', 'bin', 'codex'), '/opt/homebrew/bin/codex', '/usr/local/bin/codex', p.join(homeDir, '.npm-global', 'bin', 'codex')];
	return fallbacks.find(f => f && exists(f)) || 'codex';
}

// How to start a codex binary without a shell, so the -c values reach it intact: an npm shim (codex.cmd on Windows) becomes
// the native codex in its package, or node with the package's bin/codex.js; a .js launcher runs under node.
export function codexLaunch(bin, { platform = process.platform, arch = process.arch, exists = existsSync, execPath = process.execPath } = {}) {
	if (/\.m?js$/i.test(bin)) return { command: nodeCommand(execPath), args: [bin] };
	if (platform === 'win32' && /\.(cmd|bat|ps1)$/i.test(bin)) {
		const pkg = path.win32.join(path.win32.dirname(bin), 'node_modules', '@openai', 'codex');
		const native = codexVendorBin(pkg, { platform, arch, exists });
		if (native) return { command: native, args: [] };
		const js = path.win32.join(pkg, 'bin', 'codex.js');
		if (exists(js)) return { command: nodeCommand(execPath), args: [js] };
	}
	return { command: bin, args: [] };
}

// A Codex failure that is a refused or missing sign-in → { status, code }: HTTP 401/403 ("unexpected status 401
// Unauthorized"), "Not logged in", an access token that could not be refreshed, a bad API key.
export function codexApiError(msg) {
	const s = String(msg || ''), http = parseHttpError(s);
	const code = /not logged in/i.test(s) ? 'not_logged_in'
		: /could not be refreshed|refresh[ _]token|token_expired|sign in again/i.test(s) ? 'token_refresh_failed'
			: /invalid_api_key|incorrect api key/i.test(s) ? 'invalid_api_key' : undefined;
	if (http) return { ...http, ...(!http.code && code ? { code } : {}) };
	return code ? { status: 401, code } : undefined;
}

// The environment variable that names each engine's binary, and the fix for a refused sign-in, per engine.
export const BIN_ENV = { omp: 'PROMPT_ENHANCER_OMP', claude: 'PROMPT_ENHANCER_CLAUDE', antigravity: 'PROMPT_ENHANCER_ANTIGRAVITY', codex: 'PROMPT_ENHANCER_CODEX' };
export function codexAuthHint(bin, api) {
	const why = `(HTTP ${api?.status ?? 401}${api?.code ? ` ${api.code}` : ''})`;
	return `The API refused the sign-in of \`${bin || 'codex'}\` ${why}. Sign it in with \`codex login\` (or \`codex login --with-api-key\`, or set CODEX_API_KEY) for the account the enhancer should use; it reads the same CODEX_HOME as your Codex sessions.`;
}

// Per engine: the default binary (`find` looks for it when no bin is given, `launch` says how to start it), its argv, and
// how one JSON output line reports a lookup, the answer or a failure (`on.done` when that was the last of it). `event` gets a
// per-run `state` object; `end` sees it once the process is gone and reports a stream that stopped short; `apiError` reads a
// refused sign-in from any failure text.
export const engines = {
	omp: {
		bin: 'omp', args: ompArgs, input: ompInput,
		event(f, on) {
			if (f.type === 'tool_execution_start') on.step(f.toolName, f.args);
			else if (f.type === 'message_end' && f.message?.role === 'assistant') on.answer(contentText(f.message.content));
			// omp may still retry after agent_end, so the run isn't over; it only means the answer is whole.
			else if (f.type === 'agent_start') on.complete(false);
			else if (f.type === 'agent_end') on.complete(!/^(error|aborted)$/.test(f.messages?.findLast?.(m => m?.role === 'assistant')?.stopReason ?? ''));
		},
	},
	claude: {
		bin: 'claude', args: claudeArgs, input: claudeInput,
		event(f, on) {
			if (f.type === 'assistant') for (const c of f.message?.content || []) { if (c?.type === 'tool_use') on.step(c.name, c.input); }
			// A refused request (401/403: wrong account, organization or token) carries its HTTP status and error code.
			else if (f.type === 'result') {
				if (f.is_error || f.subtype !== 'success') on.error(String(f.result || f.subtype), f.api_error_status ? { status: f.api_error_status, code: f.api_error_code } : undefined);
				else on.answer(String(f.result ?? ''));
				on.done();
			}
		},
	},
	antigravity: {
		bin: 'agy', find: findAntigravityBin, args: antigravityArgs, input: antigravityInput,
		event(f, on) {
			if (f.event === 'step_update' && f.step_update?.step_type === 'tool' && f.step_update?.state === 'ACTIVE') {
				const info = f.step_update.tool_info || {};
				on.step(f.step_update.tool_name || info.name, info.parameters || {});
			} else if (f.event === 'result' && f.result) {
				const r = f.result;
				if (r.status === 'SUCCESS') on.answer(String(r.response ?? ''));
				else {
					const msg = String(r.error || r.finished_reason || r.status || 'Antigravity CLI failed.');
					on.error(msg, parseHttpError(msg, r.status_code ?? r.api_error_status));
				}
				on.done();
			}
		},
	},
	codex: {
		bin: 'codex', find: findCodexBin, launch: codexLaunch, args: codexArgs, input: codexInput, apiError: codexApiError,
		// stderr lines that are progress, not the failure: the stdin notice and tracing log lines.
		noise: /^(reading (prompt|additional input) from stdin|\d{4}-\d\d-\d\dT\S+\s+(TRACE|DEBUG|INFO|WARN)\b)/i,
		event(f, on, s) {
			const item = f.item;
			if (f.type === 'thread.started' || f.type === 'turn.started') s.started = true;
			else if (f.type === 'item.started' && item) {
				if (item.type === 'command_execution') on.step('shell', { command: item.command });
				else if (item.type === 'mcp_tool_call') on.step(item.tool, item.arguments);
				else if (item.type === 'tool_call') on.step(item.tool, {});
				else if (item.type === 'web_search') on.step('web_search', { query: item.query });
			} else if (f.type === 'item.completed' && item?.type === 'agent_message') (s.messages ||= []).push(item);
			// `error` can be a retry notice; it counts only if the turn never completes.
			else if (f.type === 'error') s.error = String(f.message || '');
			else if (f.type === 'turn.failed') {
				s.ended = true;
				const msg = String(f.error?.message || s.error || 'Codex failed.');
				on.error(msg, codexApiError(msg));
				on.done();
			} else if (f.type === 'turn.completed') {
				s.ended = true;
				// The turn's last answer: phase final_answer when Codex marks phases, never the commentary between lookups.
				const msgs = s.messages || [];
				const final = msgs.findLast(m => m.phase === 'final_answer') ?? msgs.findLast(m => m.phase !== 'commentary');
				on.answer(String(final?.text ?? ''));
				on.done();
			}
		},
		end(on, s, code) {
			if (s.ended) return;
			if (s.error) on.error(s.error, codexApiError(s.error));
			else if (s.started) on.error('Codex stopped before finishing its turn: its JSON stream ended without turn.completed.');
			else if (code === 0) on.error('Codex printed no JSON events. Check that `codex exec --json` works with this codex (`codex --version`).');
		},
	},
};

export function contentText(content) {
	if (typeof content === 'string') return content;
	return Array.isArray(content) ? content.filter(c => c?.type === 'text').map(c => c.text).join('\n') : '';
}

// omp session branch entries → [{role, text}] for enhanceInput; tool results, custom messages and summaries are not the chat.
export function branchMessages(entries) {
	const out = [];
	for (const e of entries || []) {
		const role = e?.type === 'message' ? e.message?.role : null;
		if (role !== 'user' && role !== 'assistant') continue;
		const text = contentText(e.message.content).trim();
		if (text) out.push({ role, text });
	}
	return out;
}

// Antigravity transcript (JSONL) → [{role, text}] for enhanceInput. Keeps explicit user prompts and model replies.
export function antigravityTranscriptMessages(jsonl) {
	const out = [];
	for (const line of String(jsonl || '').split('\n')) {
		let e;
		try { e = JSON.parse(line); } catch { continue; }
		if (e?.type === 'USER_INPUT' && (!e.source || e.source === 'USER_EXPLICIT')) {
			const raw = String(e.content ?? '').replace(/^<USER_REQUEST>\r?\n?([\s\S]*?)\r?\n?<\/USER_REQUEST>$/, '$1').trim();
			if (raw) out.push({ role: 'user', text: raw });
		} else if (e?.type === 'PLANNER_RESPONSE' && (!e.source || e.source === 'MODEL')) {
			const text = contentText(e.content).trim();
			if (text) out.push({ role: 'assistant', text });
		}
	}
	return out;
}

// Last real model reported in an Antigravity transcript.
export function antigravityTranscriptModel(jsonl) {
	let model;
	for (const line of String(jsonl || '').split('\n')) {
		let e;
		try { e = JSON.parse(line); } catch { continue; }
		if (e?.type === 'PLANNER_RESPONSE' && typeof e.model === 'string' && e.model && e.model !== 'auto') model = e.model;
	}
	return model;
}

// Codex wraps context it adds (AGENTS.md, environment, permissions, plugin lists, aborted turns) in user messages; they are not the chat.
const CODEX_HARNESS = /^(<(environment_context|user_instructions|permissions instructions|recommended_plugins|turn_aborted|user_shell_command|subagent_notification|skill|apps_instructions|collaboration_mode|developer_instructions|hook_prompt|INSTRUCTIONS)\b|# AGENTS\.md instructions)/i;
const itemText = content => typeof content === 'string' ? content
	: Array.isArray(content) ? content.filter(c => typeof c?.text === 'string').map(c => c.text).join('\n') : '';

// Codex session rollout (JSONL, `transcript_path` of a hook) → [{role, text}] for enhanceInput. The typed prompts and the
// replies come as event_msg user_message / agent_message (older rollouts) or item_completed UserMessage / AgentMessage
// (newer ones); only a rollout with neither falls back to the raw response_item messages, minus Codex's injected context.
// Commentary between tool calls and earlier enhance triggers are dropped.
export function codexTranscriptMessages(jsonl) {
	const events = [], items = [];
	for (const line of String(jsonl || '').split('\n')) {
		let e;
		try { e = JSON.parse(line); } catch { continue; }
		const p = e?.payload;
		if (!p || typeof p !== 'object') continue;
		if (e.type === 'event_msg') {
			if (p.type === 'user_message') events.push({ role: 'user', text: p.message });
			else if (p.type === 'agent_message' && p.phase !== 'commentary') events.push({ role: 'assistant', text: p.message });
			else if (p.type === 'item_completed' && p.item?.type === 'UserMessage') events.push({ role: 'user', text: itemText(p.item.content) });
			else if (p.type === 'item_completed' && p.item?.type === 'AgentMessage' && p.item.phase !== 'commentary') events.push({ role: 'assistant', text: itemText(p.item.content) });
		} else if (e.type === 'response_item' && p.type === 'message' && (p.role === 'user' || p.role === 'assistant') && p.phase !== 'commentary') {
			items.push({ role: p.role, text: itemText(p.content) });
		}
	}
	const out = [];
	for (const m of events.length ? events : items) {
		const text = String(m.text ?? '').trim();
		if (!text || m.role === 'user' && (CODEX_HARNESS.test(text) || parseDraft(text) || parseSlashCommand(text, { sigils: '/$' }))) continue;
		const prev = out.at(-1);
		if (prev?.role === m.role && prev.text === text) continue; // one message recorded by both event kinds
		out.push({ role: m.role, text });
	}
	return out;
}

// The session's current model: the last turn_context's.
export function codexTranscriptModel(jsonl) {
	let model;
	for (const line of String(jsonl || '').split('\n')) {
		let e;
		try { e = JSON.parse(line); } catch { continue; }
		const m = e?.type === 'turn_context' ? e.payload?.model : null;
		if (typeof m === 'string' && m) model = m;
	}
	return model;
}

// Reads a Codex rollout, plain or zstd-compressed (`.jsonl.zst`, needs node 22.15 or later; '' before that). A live session's
// file can end in an unfinished frame, so it keeps what decodes.
export async function readCodexTranscript(file) {
	const buf = await readFile(file);
	const zstd = buf.length >= 4 && buf.readUInt32LE(0) === 0xfd2fb528;
	if (!zstd) return buf.toString('utf8');
	if (typeof zlib.createZstdDecompress !== 'function') return '';
	return new Promise(resolve => {
		const out = [], z = zlib.createZstdDecompress();
		const done = () => resolve(Buffer.concat(out).toString('utf8'));
		z.on('data', c => out.push(c)).on('end', done).on('error', done);
		z.end(buf);
	});
}

// → { mode, draft } with the draft after a leading mode marker, or null for other prompts.
export function parseDraft(prompt) {
	const m = String(prompt ?? '').match(/^\s*(::[a-z0-9]+)(?:\s+([\s\S]*))?$/);
	const mode = m && MARKERS[m[1]];
	return mode ? { mode, draft: (m[2] ?? '').trim() } : null;
}

const SLASH_COMMANDS = Object.fromEntries(Object.entries(modes).map(([id, m]) => [m.command, id]));
// → { mode, draft } for a registered /enhance-* command (bare or qualified with prompt-enhancer:), or null. `sigils` are
// the characters that may start the command: Codex mentions a skill as `$enhance-full`.
export function parseSlashCommand(prompt, { sigils = '/' } = {}) {
	const lead = `[${sigils.replace(/[\\\]^-]/g, '\\$&')}]`;
	const m = String(prompt ?? '').match(new RegExp(`^\\s*${lead}(?:prompt-enhancer:)?(enhance-[a-z0-9_-]+)(?:\\s+([\\s\\S]*))?$`, 'i'));
	if (!m) return null;
	const mode = SLASH_COMMANDS[m[1].toLowerCase()];
	return mode ? { mode, draft: (m[2] ?? '').trim() } : null;
}

// Images are file paths written in the draft (`shot.png`, `@shots/a.jpg`, `"C:\My shots\a.webp"`, `![ref](my shots/b.png)`,
// `~/a.png`, `my\ shot.png`, `shot.png'deki`), relative to cwd or absolute; a path to no file is left as text (it may name a
// file to create). Returns [{ label, file }] in draft order, `label` as the draft spells it.
export function draftImages(draft, cwd, { hostName = 'Claude Code', examplePrefix = '::e' } = {}) {
	const text = String(draft);
	if (/\[Image #\d+\]/.test(text)) throw new Error(`${hostName} does not pass pasted images to plugins. Save the image and write its path in your prompt instead, e.g. \`${examplePrefix} match this layout C:\\shots\\header.png\`.`);
	const out = [], seen = new Set();
	for (const m of text.matchAll(/\.(?:png|jpe?g|gif|webp)(?![\p{L}\p{N}_]|\.[\p{L}\p{N}])/giu)) {
		const found = imagePath(text, m.index + m[0].length, cwd);
		if (found && !seen.has(found.file)) { seen.add(found.file); out.push(found); }
	}
	return out;
}

const PAIRS = { '"': '"', "'": "'", '`': '`', ')': '(', '>': '<', ']': '[', '”': '“', '’': '‘', '»': '«' };
// The image file whose path ends at `end` of `text`, or null: what quotes or brackets close there (a path may hold spaces),
// else the word, whole first and then without what is written in front of the path.
function imagePath(text, end, cwd) {
	const line = text.slice(text.lastIndexOf('\n', end - 1) + 1, end), starts = [];
	const open = PAIRS[text[end]] ? line.lastIndexOf(PAIRS[text[end]]) : -1;
	if (open >= 0) starts.push(open + 1);
	const word = line.length - line.match(/(?:\\ |\S)*$/)[0].length;
	if (!/^\W*[a-z][\w+.-]*:\/\//i.test(line.slice(word))) {
		starts.push(word);
		for (let i = word; i < line.length; i++) if ('([{<"\'`=,;:|@!*“‘«'.includes(line[i])) starts.push(i + 1);
	}
	for (const start of starts) {
		const label = line.slice(start).trimStart();
		for (const spelled of new Set([label, label.replace(/\\([ ()[\]'"&])/g, '$1')])) {
			const file = path.resolve(cwd, spelled.replace(/^~(?=[\\/])/, () => os.homedir()));
			try { if (statSync(file).isFile()) return { label, file }; } catch {}
		}
	}
	return null;
}

// Whether `text` names the image, as the draft wrote it or by its full path: `a.png` inside `data.png` or `old/a.png` is another file.
function namesImage(text, { label, file }) {
	const flat = s => s.replace(/\\(?! )/g, '/');
	return [label, label.replace(/\\ /g, ' '), file].some(ref => {
		const literal = flat(ref).replace(/^\.\//, '').replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
		return new RegExp(`(?<![\\p{L}\\p{N}_/.~-])(?:\\./)?${literal}(?![\\p{L}\\p{N}_/]|\\.[\\p{L}\\p{N}])`, process.platform === 'win32' ? 'iu' : 'u').test(flat(text));
	});
}

// Appends any draft image path that the enhanced prompt omitted so the target agent still receives it.
export function appendMissingImages(text, images = []) {
	const missing = images.filter(i => !namesImage(text, i));
	return missing.length ? `${text}\n\n${missing.map(i => `Image: ${i.file}`).join('\n')}` : text;
}

// Saves a PNG image from the system clipboard into a gitignored workspace folder (`.prompt-enhancer-tmp/`), inside the
// repository so every engine's guard lets the enhancer open it; falls back to `os.tmpdir()` if cwd is not writable.
export function saveClipboardImage(cwd, { platform = process.platform, spawnSyncFn = spawnSync } = {}) {
	let dir = path.join(cwd, '.prompt-enhancer-tmp');
	try {
		mkdirSync(dir, { recursive: true });
		const gi = path.join(dir, '.gitignore');
		try { statSync(gi); } catch { writeFileSync(gi, '*\n', 'utf8'); }
	} catch {
		dir = path.join(os.tmpdir(), 'prompt-enhancer-images');
		mkdirSync(dir, { recursive: true });
	}
	const out = path.join(dir, `clipboard-${Date.now()}.png`);
	if (platform === 'win32') {
		const ps = [
			'Add-Type -AssemblyName System.Windows.Forms;',
			'$img = [System.Windows.Forms.Clipboard]::GetImage();',
			`if ($img) { $img.Save('${out.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png); exit 0 } else { exit 1 }`,
		].join(' ');
		const r = spawnSyncFn('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 5000 });
		if (r.status === 0) return out;
	} else if (platform === 'darwin') {
		const script = [
			'try',
			'set d to the clipboard as «class PNGf»',
			`set f to open for access POSIX file "${out.replace(/"/g, '\\"')}" with write permission`,
			'write d to f',
			'close access f',
			'on error',
			'error number 1',
			'end try',
		].join('\n');
		const r = spawnSyncFn('osascript', ['-e', script], { timeout: 5000 });
		if (r.status === 0) return out;
	} else {
		for (const [cmd, args] of [['wl-paste', ['--type', 'image/png']], ['xclip', ['-selection', 'clipboard', '-t', 'image/png', '-o']]]) {
			// The image comes on stdout, where node stops at 1 MB unless told otherwise.
			const r = spawnSyncFn(cmd, args, { timeout: 5000, maxBuffer: 64 * 1024 * 1024 });
			if (r.status === 0 && r.stdout?.length) {
				writeFileSync(out, r.stdout);
				return out;
			}
		}
	}
	return null;
}

// Resolves image file paths in `draft`; a pasted `[Image #N]` marker becomes the image on the clipboard when there is one.
export function resolveDraftWithImages(draft, cwd, { readClipboardImage = saveClipboardImage, hostName = 'Antigravity IDE', examplePrefix = '' } = {}) {
	let resolvedDraft = String(draft);
	const markers = new Set(resolvedDraft.match(/\[Image #\d+\]/g) ?? []);
	if (markers.size > 1) {
		throw new Error(`${hostName} can read only one image from the clipboard. Save each image separately and use the file paths in place of ${[...markers].join(', ')}.`);
	}
	if (markers.size === 1) {
		const clipFile = readClipboardImage?.(cwd);
		if (clipFile) {
			const rel = path.relative(cwd, clipFile).replace(/\\/g, '/');
			const ref = rel.startsWith('..') ? clipFile : rel;
			resolvedDraft = resolvedDraft.replace(/\[Image #\d+\]/g, () => ref.includes(' ') ? `"${ref}"` : ref);
		}
	}
	const images = draftImages(resolvedDraft, cwd, { hostName, examplePrefix });
	return { draft: resolvedDraft, images };
}

const CLIPBOARD = { win32: [['clip']], darwin: [['pbcopy']], linux: [['wl-copy'], ['xclip', '-selection', 'clipboard']] };
export function copyToClipboard(text) {
	// clip.exe takes UTF-16LE (a BOM would be pasted too); anything else it reads in the console code page. pbcopy needs a UTF-8 locale.
	const input = process.platform === 'win32' ? Buffer.from(text, 'utf16le') : text;
	const opts = { input, stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, timeout: 5000, env: { ...process.env, LC_CTYPE: 'UTF-8' } };
	return (CLIPBOARD[process.platform] || []).some(([cmd, ...args]) => spawnSync(cmd, args, opts).status === 0);
}

// The last 6 turns, each run of assistant messages reduced to its last (the reply the user saw). Clips keep both ends: the
// start holds the ask or context, the end of a reply its options and question; the latest reply gets the most room.
// Tag lookalikes inside messages are defused so quoted text cannot close <conversation> or open a <draft>.
export function enhanceInput(draft, messages) {
	const chat = messages.filter(m => m.role === 'user' || m.role === 'assistant');
	const tail = chat.filter((m, i) => m.role === 'user' || chat[i + 1]?.role !== 'assistant').slice(-6);
	const latest = tail.findLastIndex(m => m.role === 'assistant');
	const clip = (t, n) => (t.length > n ? `${t.slice(0, n / 2)}\n[…]\n${t.slice(-n / 2)}` : t);
	const defuse = t => t.replace(/<(\/?)(conversation|draft)>/gi, '‹$1$2›');
	const lines = tail.map((m, i) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${defuse(clip(String(m.text || ''), i === latest ? 6000 : 1500))}`);
	return (lines.length ? `<conversation>\n${lines.join('\n')}\n</conversation>\n` : '') + `<draft>\n${defuse(String(draft))}\n</draft>`;
}

// omp's tools are read/grep/glob with `path`; Claude Code's are Read/Grep/Glob with `file_path`; Antigravity's are
// view_file/read_file/grep_search/find_by_name with `AbsolutePath`/`Path`/`Query`/`Pattern`; Codex looks things up with
// shell commands (`shell` with `command`), read here as the lookup they are.
export function stepLabel(toolName, args, cwd) {
	const a = args || {}, tool = String(toolName || '').toLowerCase();
	if ((tool === 'shell' || tool === 'bash') && typeof a.command === 'string') {
		const lookup = describeCommand(a.command);
		if (lookup) return stepLabel(lookup.tool, lookup.args, cwd);
		const s = 'running ' + a.command.replace(/\s+/g, ' ').trim();
		return s.length > 80 ? s.slice(0, 79) + '…' : s;
	}
	const file = a.path ?? a.file_path ?? a.AbsolutePath ?? a.Path;
	let s;
	if (tool === 'read' || tool === 'view_file' || tool === 'read_file') s = 'reading ' + (file ? path.relative(cwd, path.resolve(cwd, String(file))).replace(/\\/g, '/') || '.' : 'a file');
	else if (tool === 'grep' || tool === 'grep_search') s = `searching "${a.pattern ?? a.Query ?? ''}"`;
	else if (tool === 'glob' || tool === 'find_by_name') s = 'listing ' + (a.pattern ?? a.Pattern ?? 'files');
	else s = String(toolName || 'working');
	return s.length > 80 ? s.slice(0, 79) + '…' : s;
}

// Control lines refer to the original draft, not its escaped copy in the model input.
export function cleanEnhanced(text, draft) {
	const t = String(text || '').trim();
	if (t && t === draft?.trim()) return draft;
	const result = unwrapPrompt(t);
	if (result === KEEP_DRAFT) return draft;
	if (result === APPEND_DRAFT) return ''; // A truncated addition is not a keep decision.
	if (result.startsWith(`${APPEND_DRAFT}\n`) || result.startsWith(`${APPEND_DRAFT}\r\n`)) {
		const addition = result.slice(APPEND_DRAFT.length).trim();
		return draft ? `${draft}\n\n${addition}` : addition;
	}
	return result;
}

function unwrapPrompt(t) {
	const open = t.match(/^(`{3,}|~{3,})[ \t]*([^`\r\n]*)\r?(?:\n|$)/);
	if (!open) return t;
	const lines = t.split('\n');
	const closes = l => new RegExp(`^\\${open[1][0]}{${open[1].length},}\\s*$`).test(l.trim());
	const end = lines.findIndex((l, i) => i > 0 && closes(l));
	const wraps = end === -1 || end === lines.length - 1 || (/^(markdown|md)$/i.test(open[2].trim()) && closes(lines.at(-1)));
	return wraps ? lines.slice(1, end === -1 ? undefined : -1).join('\n').trim() : t;
}

// How long a finished turn's process may take to exit, a process may ignore SIGTERM, and the output of one that exited may
// still arrive (ms).
const DONE_GRACE = 3000, KILL_AFTER = 3000, EXIT_DRAIN = 2000;

// Resolves with the enhanced prompt; rejects with an Error (name 'AbortError' when `signal` aborted it; `api` = { status, code }
// when the API refused the run). `engine` is a key of `engines`, `mode` a key of `modes`; `bin` overrides its binary; `env` is
// added to the child's environment; it also carries check settings (CHECK_ENV), over process.env.
export function runEnhance({ draft, messages = [], images = [], cwd, engine = 'omp', mode = 'full', bin, env, model, thinking, signal, onStep = () => {} }) {
	return new Promise((resolve, reject) => {
		const eng = engines[engine];
		if (!eng) throw new Error(`Unknown enhance engine: ${engine}`);
		if (!modes[mode]) throw new Error(`Unknown enhance mode: ${mode}`);
		if (images.length && !eng.input) throw new Error(`The ${engine} engine takes no images.`);
		const checks = checkOptions({ ...process.env, ...env });
		const stdin = eng.input ? eng.input(enhanceInput(draft, messages), images, mode, checks) : enhanceInput(draft, messages);
		const lookups = path.join(os.tmpdir(), `prompt-enhancer-${randomUUID()}.lookups`);
		const resolvedBin = bin || (eng.find ? eng.find(env ? { ...process.env, ...env } : process.env) : eng.bin);
		const launch = eng.launch ? eng.launch(resolvedBin) : { command: resolvedBin, args: [] };
		const useShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(launch.command);
		// RIPGREP_CONFIG_PATH: a user's ripgrep config (`--hidden`, `--no-ignore`) must not widen the engines' searches.
		const child = spawn(launch.command, [...launch.args, ...eng.args({ model, thinking, lookups, images, mode, checks, cwd })], {
			cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, ...(useShell ? { shell: true } : {}),
			env: { ...process.env, ...env, ...(eng.env ? eng.env({ lookups, mode }) : {}), NO_COLOR: '1', FORCE_COLOR: '0', RIPGREP_CONFIG_PATH: '', [LOOKUP_LIMIT_ENV]: String(modes[mode].lookups), [CHILD_ENV]: '1' },
		});
		let stderr = '', answer = '', failure = '', api, timedOut = false, done = false, settled = false, complete = false, grace, drain, hard;
		// The caller gets its answer or error at once: neither a process that ignores SIGTERM nor a grandchild that keeps the
		// pipes open may hold it back.
		const stop = () => { child.kill(); hard ??= setTimeout(() => child.kill('SIGKILL'), KILL_AFTER); };
		const cancel = () => { stop(); finish(null); };
		const timer = setTimeout(() => { timedOut = true; stop(); finish(null); }, (timeoutSeconds(mode) + 30) * 1000);
		child.stdin.on('error', () => {});
		child.stdin.end(stdin, 'utf8');
		child.stderr.on('data', b => { stderr = (stderr + b).slice(-8000); });
		const state = {};
		const on = {
			step: (name, args) => onStep(stepLabel(name, args, cwd)), answer: t => { answer = t; }, error: (m, a) => { failure = m; api = a; },
			// The engine reported the end of its turn: a process that lingers after that is stopped, not waited for.
			done: () => { if (!settled) { settled = true; grace = setTimeout(() => { stop(); finish(null); }, DONE_GRACE); } },
			complete: v => { complete = v; },
		};
		createInterface({ input: child.stdout, crlfDelay: Infinity }).on('line', line => {
			let f;
			try { f = JSON.parse(line); } catch { return; }
			if (f && typeof f === 'object' && !done) eng.event(f, on, state);
		});
		const finish = (code, err) => {
			if (done) return;
			done = true;
			for (const t of [timer, grace, drain]) clearTimeout(t);
			signal?.removeEventListener('abort', cancel);
			for (const s of [child.stdin, child.stdout, child.stderr]) s.destroy();
			rmSync(lookups, { force: true });
			if (!err && !signal?.aborted && !timedOut) eng.end?.(on, state, code);
			const out = cleanEnhanced(answer, draft), ok = code === 0 || settled || timedOut;
			if (signal?.aborted) reject(Object.assign(new Error('Enhance cancelled.'), { name: 'AbortError' }));
			else if (timedOut && !((settled || complete) && out && !failure)) reject(new Error('Enhance timed out.'));
			else if (ok && !err && !failure && out) resolve(out);
			else if (ok && !err && !failure) reject(new Error('The enhancer returned no text.'));
			else {
				// OMP prints the error first and a "Run `omp …`" hint after it; skip warnings (e.g. MCP connect failures) and the engine's own noise.
				const line = stderr.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').split(/\r?\n/).map(l => l.trim()).find(l => l && !/^warning:/i.test(l) && !eng.noise?.test(l));
				const message = err?.message || failure || line || `${engine} exited (${code}).`;
				const refused = err ? undefined : failure && api ? api : eng.apiError?.(message);
				reject(Object.assign(new Error(message), refused ? { api: refused } : {}));
			}
		};
		child.on('error', e => finish(null, e));
		child.on('close', code => finish(code));
		child.on('exit', code => {
			clearTimeout(hard);
			rmSync(lookups, { force: true }); // a lookup that was under way when the caller got its answer
			if (!done) drain = setTimeout(() => finish(code), EXIT_DRAIN);
		});
		signal?.addEventListener('abort', cancel, { once: true });
		if (signal?.aborted) cancel();
	});
}
