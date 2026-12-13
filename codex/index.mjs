// Codex front end: a UserPromptSubmit hook (codex/hooks.json, registered by .codex-plugin/plugin.json). A prompt starting
// with `::e` (`::ef` for fast, `::em` for max), or the skill mention `$enhance-full <draft>` (`$enhance-fast`,
// `$enhance-max`; `/enhance-*` where Codex lists skills as slash commands) never reaches the model: a separate locked-down
// `codex exec` run (or `claude -p` / `omp -p` / `agy -p` via PROMPT_ENHANCER_ENGINE) rewrites the draft, and the hook blocks
// the submit with the enhanced prompt as its message, also copied to the clipboard. Needs only Codex and node.
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
	BIN_ENV, CHILD_ENV, MARKERS, appendMissingImages, codexAuthHint, codexTranscriptMessages, codexTranscriptModel, copyToClipboard, engines,
	findAntigravityBin, findCodexBin, modes, parseDraft, parseSlashCommand, readCodexTranscript, resolveDraftWithImages, runEnhance,
} from '../core/enhance.mjs';

export { MARKERS, copyToClipboard, parseDraft };
export const transcriptMessages = codexTranscriptMessages;
export const transcriptModel = codexTranscriptModel;

export const ENV = {
	codex: BIN_ENV.codex,
	engine: 'PROMPT_ENHANCER_ENGINE',
	model: 'PROMPT_ENHANCER_MODEL',
	effort: 'PROMPT_ENHANCER_EFFORT',
	claude: BIN_ENV.claude,
	omp: BIN_ENV.omp,
	antigravity: BIN_ENV.antigravity,
	token: 'PROMPT_ENHANCER_OAUTH_TOKEN',
	// Set in the enhancer's own run: a Codex engine run loads the user's hooks too, and this hook must not answer there.
	child: CHILD_ENV,
};

const BIN_NAME = { codex: 'codex', claude: 'claude', omp: 'omp', antigravity: 'agy' };

// Inside Codex the enhancer runs on Codex itself unless PROMPT_ENHANCER_ENGINE names another engine.
export function resolveEngine(env = process.env) {
	const raw = String(env[ENV.engine] || 'codex').trim().toLowerCase();
	if (engines[raw]) return raw;
	throw new Error(`Unknown ${ENV.engine}: "${raw}". Expected one of: ${Object.keys(engines).join(', ')}.`);
}

export function resolveBin(engine, env = process.env) {
	if (engine === 'codex') return findCodexBin(env);
	if (engine === 'antigravity') return findAntigravityBin(env);
	return env[BIN_ENV[engine]] || undefined;
}

export function enhanceEnv(engine, env = process.env) {
	return engine === 'claude' && env[ENV.token] ? { CLAUDE_CODE_OAUTH_TOKEN: env[ENV.token] } : {};
}

// The enhance request in a hook payload, or null: `::e`, `::ef`, `::em`, `$enhance-full`, `$enhance-fast`, `$enhance-max`
// (a plugin's skill may be namespaced, `$prompt-enhancer:enhance-full`) or the same with `/`.
export function hookRequest(input) {
	if (input?.hook_event_name && input.hook_event_name !== 'UserPromptSubmit') return null;
	const prompt = input?.prompt;
	return parseDraft(prompt) || parseSlashCommand(prompt, { sigils: '/$' });
}

// Paths written in the draft; an image pasted into the composer (`[Image #1]`) is the one on the clipboard, saved to the
// repository's gitignored .prompt-enhancer-tmp/ (hooks don't receive Codex's attachments).
export const draftImages = (draft, cwd, opts = {}) => resolveDraftWithImages(draft, cwd, { hostName: 'Codex', examplePrefix: '::e', ...opts });

// Every outcome blocks the submit, so the draft never reaches the model; Codex shows the reason under the prompt.
export const block = reason => ({ decision: 'block', reason });

const PASTE = 'paste it into the composer, edit it if you like, and send.';
// The prompt you send must still name each image for Codex to read it, so a path the enhancer left out is added at the end.
export function enhancedOutput(text, images = [], { copied = false, mode = 'full', model, lookups = 0 } = {}) {
	const body = appendMissingImages(text, images);
	const what = [modes[mode]?.title ?? 'Enhance', model, lookups ? `${lookups} lookup${lookups === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
	return block(`✨ ${what}. ${copied ? `Copied to the clipboard: ${PASTE}` : `Copy it from here: ${PASTE}`}\n\n${body}`);
}

export const emptyOutput = () => block('Write a prompt after ::e (::ef: fast, ::em: max, the best-in-class feature set) or $enhance-full ($enhance-fast, $enhance-max) first, e.g. `::e fix the login redirect`.');

export function failedOutput(e, draft = '', env = process.env) {
	const suffix = draft ? `\n\nYour draft (not sent):\n${draft}` : '';
	if (e?.name === 'AbortError') return block(`Enhance cancelled.${suffix}`);
	let eng;
	try { eng = resolveEngine(env); } catch { eng = 'codex'; }
	const binName = BIN_NAME[eng] ?? eng;
	let msg = /^spawn .+ ENOENT$/.test(e?.message) ? `${binName} not found. Set ${BIN_ENV[eng]} to the ${binName} executable.` : (e?.message || String(e));
	if (/timed out/i.test(msg)) msg += '\n\nTry fast mode (`::ef` or `$enhance-fast`), or check your network connection and sign-in.';
	if (e?.api?.status === 401 || e?.api?.status === 403) {
		const why = `(HTTP ${e.api.status}${e.api.code ? ` ${e.api.code}` : ''})`;
		if (eng === 'codex') msg += `\n\n${codexAuthHint(resolveBin('codex', env), e.api)}`;
		else if (eng === 'claude') {
			msg += env[ENV.token]
				? `\n\nThe API refused ${ENV.token} ${why}. Make a new one with \`claude setup-token\`.`
				: `\n\nThe API refused the sign-in of \`${env[ENV.claude] || 'claude'}\` ${why}. Run \`claude setup-token\` and set ${ENV.token}, or sign in with \`claude auth login\`.`;
		} else if (eng === 'omp') msg += `\n\nThe API refused the sign-in of \`${env[ENV.omp] || 'omp'}\` ${why}. Check your omp provider credentials and try again.`;
		else msg += `\n\nThe API refused the sign-in of \`${findAntigravityBin(env)}\` ${why}. Run \`agy\` interactively to sign in again.`;
	}
	return block(`Enhance failed: ${msg}${suffix}`);
}

export async function main() {
	if (process.env[ENV.child]) return; // the enhancer's own codex exec run: let its prompt through
	let input;
	try {
		let raw = '';
		for await (const chunk of process.stdin) raw += chunk;
		input = JSON.parse(raw);
	} catch { return; } // not a hook payload: let the prompt through untouched
	const req = hookRequest(input);
	if (!req) return;
	const { mode, draft } = req;

	let out;
	if (!draft) out = emptyOutput();
	else {
		const ctl = new AbortController();
		for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => ctl.abort());
		try {
			const engine = resolveEngine();
			// The session's model: the hook payload's `model`, else the transcript's last turn_context.
			let messages = [], sessionModel = typeof input.model === 'string' && input.model ? input.model : undefined;
			try {
				const jsonl = input.transcript_path ? await readCodexTranscript(input.transcript_path) : '';
				messages = codexTranscriptMessages(jsonl);
				sessionModel ??= codexTranscriptModel(jsonl);
			} catch {}
			const cwd = input.cwd || process.cwd();
			const { draft: resolved, images } = draftImages(draft, cwd);
			const model = process.env[ENV.model] || (engine === 'codex' ? sessionModel : undefined);
			let lookups = 0;
			const enhanced = await runEnhance({
				draft: resolved, messages, images, cwd, engine, mode, bin: resolveBin(engine), env: enhanceEnv(engine),
				model, thinking: process.env[ENV.effort] || undefined, signal: ctl.signal, onStep: () => { lookups++; },
			});
			const body = appendMissingImages(enhanced, images);
			out = enhancedOutput(enhanced, images, { copied: copyToClipboard(body), mode, model: model || engine, lookups });
		} catch (e) {
			out = failedOutput(e, draft);
		}
	}
	process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) await main();
