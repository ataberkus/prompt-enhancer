// Antigravity IDE (VS Code-compatible) front end: Alt+E rewrites the selected draft (or an InputBox draft for the
// Agent sidebar) with the enhancer (full mode), Alt+Shift+E with fast, Alt+Shift+M with max.
// Pressing the shortcut again restores the original draft or cancels a running enhance.
// The `promptEnhancer.tests` and `promptEnhancer.smoke` settings reach the run as core's CHECK_ENV variables.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
	CHECK_ENV, antigravityTranscriptMessages, antigravityTranscriptModel, appendMissingImages, checkOptions,
	draftImages as coreDraftImages, engines, findAntigravityBin, modes, runEnhance,
} from '../core/enhance.mjs';

export const ENV = {
	antigravity: 'PROMPT_ENHANCER_ANTIGRAVITY',
	engine: 'PROMPT_ENHANCER_ENGINE',
	model: 'PROMPT_ENHANCER_MODEL',
	effort: 'PROMPT_ENHANCER_EFFORT',
	claude: 'PROMPT_ENHANCER_CLAUDE',
	omp: 'PROMPT_ENHANCER_OMP',
	token: 'PROMPT_ENHANCER_OAUTH_TOKEN',
	transcript: 'PROMPT_ENHANCER_TRANSCRIPT',
};

export const COMMANDS = {
	full: 'promptEnhancer.enhance',
	fast: 'promptEnhancer.enhanceFast',
	max: 'promptEnhancer.enhanceMax',
	cancel: 'promptEnhancer.cancel',
	menu: 'promptEnhancer.menu',
};

// Per command: the mode it runs, its key and wording.
export const MODES = Object.fromEntries(
	Object.entries(modes).map(([id, { key, command, verb, what, title }]) => [id, { mode: id, key, command, verb, what, title, commandId: COMMANDS[id] }]),
);

const KEY_LABEL = {
	'alt+e': 'Alt+E',
	'alt+shift+e': 'Alt+Shift+E',
	'alt+shift+m': 'Alt+Shift+M',
};

export function resolveConfig(vscode, env = process.env, overrides = {}) {
	const cfg = vscode.workspace?.getConfiguration?.('promptEnhancer');
	const get = (k, fallback = '') => String(cfg?.get?.(k, fallback) ?? fallback).trim();
	const rawEngine = (overrides.engine || env[ENV.engine] || get('engine', 'antigravity')).toLowerCase();
	if (!engines[rawEngine]) throw new Error(`Unknown enhance engine: "${rawEngine}". Expected one of: ${Object.keys(engines).join(', ')}.`);
	const binEnv = rawEngine === 'claude' ? env[ENV.claude] : rawEngine === 'omp' ? env[ENV.omp] : env[ENV.antigravity];
	const configuredBin = binEnv || get('binary', '');
	const bin = configuredBin || (rawEngine === 'antigravity' ? findAntigravityBin(env) : undefined);
	const model = (overrides.model !== undefined ? overrides.model : (env[ENV.model] || get('model', ''))) || undefined;
	const thinking = env[ENV.effort] || get('effort', '') || undefined;
	const transcriptPath = env[ENV.transcript] || get('transcriptPath', '') || undefined;
	// A CHECK_ENV variable set in the environment wins over the IDE setting, as for the settings above.
	const flag = k => (String(env[CHECK_ENV[k]] ?? '').trim() ? checkOptions(env)[k] : cfg?.get?.(k, false) === true);
	const tests = flag('tests'), smoke = flag('smoke');
	const childEnv = {
		...(rawEngine === 'claude' && env[ENV.token] ? { CLAUDE_CODE_OAUTH_TOKEN: env[ENV.token] } : {}),
		[CHECK_ENV.tests]: tests ? '1' : '0', [CHECK_ENV.smoke]: smoke ? '1' : '0',
	};
	return { engine: rawEngine, bin, model, thinking, transcriptPath, tests, smoke, env: childEnv };
}

export function formatError(e, { engine = 'antigravity', bin } = {}, env = process.env) {
	if (e?.name === 'AbortError') return 'Enhance cancelled.';
	const binVar = engine === 'claude' ? ENV.claude : engine === 'omp' ? ENV.omp : ENV.antigravity;
	const binName = engine === 'claude' ? 'claude' : engine === 'omp' ? 'omp' : 'agy';
	let msg = /^spawn .+ ENOENT$/.test(e?.message) ? `${binName} not found. Set ${binVar} or promptEnhancer.binary to the ${binName} executable.` : (e?.message || String(e));
	if (/timed out/i.test(msg)) {
		msg += ' Try fast mode (Alt+Shift+E) or check your network connection and sign-in.';
	}
	if (e?.api?.status === 401 || e?.api?.status === 403) {
		const why = `(HTTP ${e.api.status}${e.api.code ? ` ${e.api.code}` : ''})`;
		if (engine === 'claude') {
			msg += env[ENV.token]
				? ` The API refused ${ENV.token} ${why}. Make a new token with \`claude setup-token\`.`
				: ` The API refused the sign-in of \`${bin || 'claude'}\` ${why}. Run \`claude setup-token\` and set ${ENV.token}, or run \`claude auth login\`.`;
		} else if (engine === 'omp') {
			msg += ` The API refused the sign-in of \`${bin || 'omp'}\` ${why}. Check your omp provider credentials and try again.`;
		} else {
			msg += ` The API refused the sign-in of \`${bin || 'agy'}\` ${why}. Run \`agy\` in a terminal to sign in again.`;
		}
	}
	return `Enhance failed: ${msg}`;
}

// Reads recent Antigravity JSONL transcript messages and active model when an explicit transcript path or a
// workspace-matching local Antigravity JSONL transcript exists on disk. Falls back cleanly when unavailable.
export function readTranscriptContext(cwd, {
	transcriptPath,
	homeDir = os.homedir(),
	readFile = p => readFileSync(p, 'utf8'),
	stat = statSync,
	readdir = readdirSync,
} = {}) {
	const parse = file => {
		try {
			const jsonl = readFile(file);
			return { messages: antigravityTranscriptMessages(jsonl), model: antigravityTranscriptModel(jsonl) };
		} catch {
			return null;
		}
	};
	if (transcriptPath) {
		const res = parse(transcriptPath);
		if (res) return res;
	}
	const local = path.join(cwd, '.gemini', 'transcript.jsonl');
	try {
		if (stat(local).isFile()) {
			const res = parse(local);
			if (res) return res;
		}
	} catch {}

	const candidates = [];
	for (const sub of ['antigravity', 'antigravity-cli']) {
		const brainDir = path.join(homeDir, '.gemini', sub, 'brain');
		let dirs = [];
		try { dirs = readdir(brainDir, { withFileTypes: true }); } catch { continue; }
		for (const d of dirs) {
			if (!d.isDirectory?.()) continue;
			const sessionDir = path.join(brainDir, d.name);
			let files = [];
			try { files = readdir(sessionDir, { withFileTypes: true }); } catch { continue; }
			for (const f of files) {
				if (!f.isFile?.() || !f.name.endsWith('.jsonl')) continue;
				const full = path.join(sessionDir, f.name);
				try {
					const st = stat(full);
					candidates.push({ full, mtimeMs: st.mtimeMs || 0 });
				} catch {}
			}
		}
	}
	candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
	const normCwd = path.resolve(cwd).replace(/\\/g, '/').toLowerCase();
	for (const { full } of candidates.slice(0, 10)) {
		try {
			const jsonl = readFile(full);
			if (!jsonl.replace(/\\\\/g, '/').replace(/\\/g, '/').toLowerCase().includes(normCwd)) continue;
			return { messages: antigravityTranscriptMessages(jsonl), model: antigravityTranscriptModel(jsonl) };
		} catch {}
	}
	return { messages: [], model: undefined };
}

// Saves a PNG image from the system clipboard into a gitignored workspace folder (`.prompt-enhancer-tmp/`)
// so `agy -p`'s repo-bounded `view_file` guard can read it; falls back to `os.tmpdir()` if cwd is not writable.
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
			const r = spawnSyncFn(cmd, args, { timeout: 5000 });
			if (r.status === 0 && r.stdout?.length) {
				writeFileSync(out, r.stdout);
				return out;
			}
		}
	}
	return null;
}

// Resolves image file paths in `draft` and handles `[Image #N]` markers via clipboard capture when available.
export function resolveDraftWithImages(draft, cwd, { readClipboardImage = saveClipboardImage } = {}) {
	let resolvedDraft = String(draft);
	if (/\[Image #\d+\]/.test(resolvedDraft)) {
		const clipFile = readClipboardImage?.(cwd);
		if (clipFile) {
			const rel = path.relative(cwd, clipFile).replace(/\\/g, '/');
			const ref = rel.startsWith('..') ? clipFile : rel;
			resolvedDraft = resolvedDraft.replace(/\[Image #\d+\]/g, ref.includes(' ') ? `"${ref}"` : ref);
		}
	}
	const images = coreDraftImages(resolvedDraft, cwd, { hostName: 'Antigravity IDE', examplePrefix: '' });
	return { draft: resolvedDraft, images };
}

function workspaceCwd(vscode, editor) {
	const uri = editor?.document?.uri;
	const folder = uri && vscode.workspace?.getWorkspaceFolder?.(uri);
	return folder?.uri?.fsPath || vscode.workspace?.workspaceFolders?.[0]?.uri?.fsPath || process.cwd();
}

function endPositionFor(start, text) {
	const lines = String(text).split(/\r?\n/);
	return lines.length === 1
		? { line: start.line, character: start.character + lines[0].length }
		: { line: start.line + lines.length - 1, character: lines.at(-1).length };
}

let activeDeactivate = null;

export function activateWith(context, vscode, {
	enhance = runEnhance,
	env = process.env,
	readClipboardImage = saveClipboardImage,
	readTranscript = readTranscriptContext,
} = {}) {
	let job = null;
	// last: { kind: 'editor', uri, range, draft, text } | { kind: 'clipboard', draft, text }
	let last = null;
	let lastPendingDraft = '';
	const history = [];
	const sessionOverrides = {};

	const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment?.Left ?? 1, 100);
	status.command = COMMANDS.cancel;
	status.tooltip = 'Click to cancel the running prompt enhancement';
	context?.subscriptions?.push?.(status);

	const showStatus = text => {
		status.text = text;
		status.show();
	};
	const hideStatus = () => status.hide();

	const cancelRunning = () => {
		if (!job) return false;
		job.abort();
		return true;
	};

	async function tryRestore(editor) {
		if (!last) return false;
		if (last.kind === 'editor' && editor && editor.document.uri.toString() === last.uri) {
			const current = editor.document.getText(last.range);
			if (current === last.text) {
				const draft = last.draft;
				const ok = await editor.edit(eb => eb.replace(last.range, draft));
				if (ok) {
					last = null;
					vscode.window.showInformationMessage('Restored your draft.');
					return true;
				}
			}
		}
		if (last.kind === 'clipboard' && (!editor || editor.selection.isEmpty)) {
			const clip = await vscode.env.clipboard.readText();
			if (clip === last.text) {
				await vscode.env.clipboard.writeText(last.draft);
				last = null;
				vscode.window.showInformationMessage('Restored your draft to the clipboard.');
				return true;
			}
		}
		return false;
	}

	async function inputBoxDraft(M) {
		let prefill = lastPendingDraft;
		if (!prefill) {
			try {
				const clip = String(await vscode.env.clipboard.readText() ?? '').trim();
				if (clip && clip.length <= 2000 && clip !== last?.text) prefill = clip;
			} catch {}
		}
		return vscode.window.showInputBox({
			title: `Prompt Enhancer: ${M.title}`,
			prompt: `Enter your prompt draft (${M.what}). Result is copied to the clipboard for Antigravity Agent chat.`,
			placeHolder: 'e.g. add rate limiting to the upload endpoint',
			value: prefill || undefined,
			ignoreFocusOut: true,
		});
	}

	async function runMode(id) {
		if (cancelRunning()) return;
		const M = MODES[id];
		const keyHint = KEY_LABEL[M.key] || M.key;
		const editor = vscode.window.activeTextEditor;

		if (last && await tryRestore(editor)) return;

		const hasSelection = Boolean(editor && !editor.selection.isEmpty);
		let rawDraft, targetRange = null;
		if (hasSelection) {
			targetRange = editor.selection;
			rawDraft = editor.document.getText(targetRange);
		} else {
			rawDraft = await inputBoxDraft(M);
			if (rawDraft === undefined) return;
		}

		if (!String(rawDraft).trim()) {
			vscode.window.showWarningMessage(`Write or select a prompt first, then press ${keyHint}.`);
			return;
		}

		let cfg;
		try {
			cfg = resolveConfig(vscode, env, sessionOverrides);
		} catch (e) {
			vscode.window.showErrorMessage(`Enhance failed: ${e.message}`);
			return;
		}

		const cwd = workspaceCwd(vscode, editor);
		let draft = rawDraft, images = [];
		try {
			({ draft, images } = resolveDraftWithImages(rawDraft, cwd, { readClipboardImage }));
		} catch (e) {
			vscode.window.showWarningMessage(e.message);
			return;
		}

		const transcript = readTranscript(cwd, { transcriptPath: cfg.transcriptPath });
		const model = cfg.model || (cfg.engine === 'antigravity' ? transcript.model : undefined);

		const ctl = new AbortController();
		job = ctl;
		const modelLabel = model || cfg.engine;
		showStatus(`✨ ${M.verb} with ${modelLabel}… (${keyHint} cancels)`);

		try {
			const enhanced = appendMissingImages(await enhance({
				draft, messages: transcript.messages, images, cwd,
				engine: cfg.engine, mode: M.mode, bin: cfg.bin, env: cfg.env,
				model, thinking: cfg.thinking,
				signal: ctl.signal,
				onStep: s => showStatus(`✨ ${M.verb}: ${s}`),
			}), images);

			lastPendingDraft = '';
			history.unshift({ mode: M.mode, engine: cfg.engine, model: modelLabel, draft: rawDraft, enhanced });
			if (history.length > 10) history.pop();

			if (hasSelection && editor && targetRange) {
				const now = editor.document.getText(targetRange);
				if (now !== rawDraft) {
					const pick = await vscode.window.showWarningMessage(
						'You changed the prompt while it was being enhanced. Replace it with the enhanced version?',
						{ modal: true },
						'Replace',
					);
					if (pick !== 'Replace') return;
				}
				const ok = await editor.edit(eb => eb.replace(targetRange, enhanced));
				if (ok) {
					const end = endPositionFor(targetRange.start, enhanced);
					const newRange = vscode.Range && vscode.Position
						? new vscode.Range(targetRange.start, new vscode.Position(end.line, end.character))
						: { start: targetRange.start, end };
					last = { kind: 'editor', uri: editor.document.uri.toString(), range: newRange, draft: rawDraft, text: enhanced };
					await vscode.env.clipboard.writeText(enhanced);
					vscode.window.showInformationMessage(`Prompt enhanced (and copied to clipboard). Press ${keyHint} to restore your draft.`);
					return;
				}
			}

			await vscode.env.clipboard.writeText(enhanced);
			last = { kind: 'clipboard', draft: rawDraft, text: enhanced };
			const action = await vscode.window.showInformationMessage(
				`Prompt enhanced and copied to the clipboard. Paste into the Agent chat (Ctrl+V), or press ${keyHint} to restore your draft.`,
				'Open Result',
				'Restore Draft',
			);
			if (action === 'Open Result') {
				const doc = await vscode.workspace.openTextDocument({ content: enhanced, language: 'markdown' });
				await vscode.window.showTextDocument(doc, { preview: false });
			} else if (action === 'Restore Draft') {
				await vscode.env.clipboard.writeText(rawDraft);
				last = null;
				vscode.window.showInformationMessage('Restored your draft to the clipboard.');
			}
		} catch (e) {
			lastPendingDraft = rawDraft;
			if (e?.name === 'AbortError') {
				vscode.window.showInformationMessage('Enhance cancelled.');
			} else {
				const action = await vscode.window.showErrorMessage(formatError(e, cfg, env), 'Copy Original Draft');
				if (action === 'Copy Original Draft') await vscode.env.clipboard.writeText(rawDraft);
			}
		} finally {
			if (job === ctl) job = null;
			hideStatus();
		}
	}

	async function openMenu() {
		if (!vscode.window.showQuickPick) return;
		let cfg;
		try { cfg = resolveConfig(vscode, env, sessionOverrides); } catch { cfg = { engine: 'antigravity', model: '' }; }
		const items = [
			{ label: '$(sparkle) Enhance (full)', description: 'Alt+E — complete repo-grounded spec', action: 'mode', mode: 'full' },
			{ label: '$(zap) Enhance (fast)', description: 'Alt+Shift+E — lean prompt (6 lookups)', action: 'mode', mode: 'fast' },
			{ label: '$(star-full) Enhance (max)', description: 'Alt+Shift+M — best-in-class spec (12 lookups)', action: 'mode', mode: 'max' },
			{ label: `$(gear) Switch Engine`, description: `current: ${cfg.engine}`, action: 'engine' },
			{ label: `$(symbol-property) Set Model Override`, description: `current: ${cfg.model || 'auto'}`, action: 'model' },
			...history.map((h, i) => ({
				label: `$(history) ${h.draft.replace(/\s+/g, ' ').slice(0, 60)}`,
				description: `${h.mode} · ${h.engine}`,
				action: 'history',
				entry: h,
				index: i,
			})),
		];
		const picked = await vscode.window.showQuickPick(items, { placeHolder: 'Prompt Enhancer: choose a mode, setting, or recent result' });
		if (!picked) return;
		if (picked.action === 'mode') return runMode(picked.mode);
		if (picked.action === 'engine') {
			const eng = await vscode.window.showQuickPick(Object.keys(engines), { placeHolder: 'Select enhancer engine' });
			if (eng) {
				sessionOverrides.engine = eng;
				await vscode.workspace?.getConfiguration?.('promptEnhancer')?.update?.('engine', eng, true);
				vscode.window.showInformationMessage(`Prompt Enhancer engine set to ${eng}.`);
			}
			return;
		}
		if (picked.action === 'model') {
			const m = await vscode.window.showInputBox({
				title: 'Prompt Enhancer: Model Override',
				prompt: 'Enter a model ID (leave empty to use the session/engine default).',
				value: cfg.model || '',
			});
			if (m !== undefined) {
				sessionOverrides.model = m.trim();
				await vscode.workspace?.getConfiguration?.('promptEnhancer')?.update?.('model', m.trim(), true);
				vscode.window.showInformationMessage(m.trim() ? `Prompt Enhancer model set to ${m.trim()}.` : 'Prompt Enhancer model reset to default.');
			}
			return;
		}
		if (picked.action === 'history') {
			await vscode.env.clipboard.writeText(picked.entry.enhanced);
			const action = await vscode.window.showInformationMessage('Copied enhanced prompt to clipboard.', 'Open Result');
			if (action === 'Open Result') {
				const doc = await vscode.workspace.openTextDocument({ content: picked.entry.enhanced, language: 'markdown' });
				await vscode.window.showTextDocument(doc, { preview: false });
			}
		}
	}

	for (const [id, M] of Object.entries(MODES)) {
		const disp = vscode.commands.registerCommand(M.commandId, () => runMode(id));
		context?.subscriptions?.push?.(disp);
	}
	const cancelDisp = vscode.commands.registerCommand(COMMANDS.cancel, () => {
		if (!cancelRunning()) vscode.window.showInformationMessage('No enhance is currently running.');
	});
	context?.subscriptions?.push?.(cancelDisp);
	const menuDisp = vscode.commands.registerCommand(COMMANDS.menu, openMenu);
	context?.subscriptions?.push?.(menuDisp);

	activeDeactivate = () => {
		cancelRunning();
		status.dispose?.();
	};
	return { cancelRunning, runMode, openMenu, history };
}

export function deactivate() {
	activeDeactivate?.();
	activeDeactivate = null;
}
