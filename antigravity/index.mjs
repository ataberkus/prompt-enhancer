// Antigravity IDE (VS Code-compatible). Each mode can enhance an editor selection or an InputBox draft for Agent chat.
// Pressing the shortcut again restores the original draft or cancels a running enhance.
// IDE check settings reach the run through the corresponding CHECK_ENV variables.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
	BIN_ENV, CHECK_ENV, antigravityTranscriptMessages, antigravityTranscriptModel, appendMissingImages, checkOptions, codexAuthHint,
	engines, findAntigravityBin, findCodexBin, modes, resolveDraftWithImages as coreResolveDraftWithImages, runEnhance, saveClipboardImage,
} from '../core/enhance.mjs';

export { saveClipboardImage };

export const ENV = {
	antigravity: 'PROMPT_ENHANCER_ANTIGRAVITY',
	engine: 'PROMPT_ENHANCER_ENGINE',
	model: 'PROMPT_ENHANCER_MODEL',
	effort: 'PROMPT_ENHANCER_EFFORT',
	claude: 'PROMPT_ENHANCER_CLAUDE',
	omp: 'PROMPT_ENHANCER_OMP',
	codex: BIN_ENV.codex,
	token: 'PROMPT_ENHANCER_OAUTH_TOKEN',
	transcript: 'PROMPT_ENHANCER_TRANSCRIPT',
};

// What each engine runs, for the engine quick pick.
export const ENGINE_DETAIL = {
	antigravity: 'agy -p (Antigravity CLI)',
	claude: 'claude -p (Claude Code)',
	omp: 'omp -p (oh-my-pi)',
	codex: 'codex exec (Codex CLI, read-only sandbox)',
};

export const COMMANDS = {
	full: 'promptEnhancer.enhance',
	fast: 'promptEnhancer.enhanceFast',
	max: 'promptEnhancer.enhanceMax',
	video: 'promptEnhancer.enhanceVideo',
	polish: 'promptEnhancer.enhancePolish',
	'3d': 'promptEnhancer.enhance3D',
	cancel: 'promptEnhancer.cancel',
	menu: 'promptEnhancer.menu',
};

// Per command: the mode it runs, its key and wording.
export const MODES = Object.fromEntries(
	Object.entries(modes).map(([id, { key, command, verb, what, title }]) => [id, { mode: id, key, command, verb, what, title, commandId: COMMANDS[id] }]),
);

const keyLabel = key => key.replace(/\b[a-z]/g, letter => letter.toUpperCase());

function modeItem(mode, icon, description) {
	const { key, title } = MODES[mode];
	return {
		label: `$(${icon}) ${mode === 'full' ? 'Enhance (full)' : title}`,
		description: `${keyLabel(key)} — ${description}`,
		action: 'mode', mode,
	};
}

export function resolveConfig(vscode, env = process.env, overrides = {}) {
	const cfg = vscode.workspace?.getConfiguration?.('promptEnhancer');
	const get = (k, fallback = '') => String(cfg?.get?.(k, fallback) ?? fallback).trim();
	const rawEngine = (overrides.engine || env[ENV.engine] || get('engine', 'antigravity')).toLowerCase();
	if (!engines[rawEngine]) throw new Error(`Unknown enhance engine: "${rawEngine}". Expected one of: ${Object.keys(engines).join(', ')}.`);
	const binEnv = env[BIN_ENV[rawEngine]];
	const configuredBin = binEnv || get('binary', '');
	const bin = configuredBin || (rawEngine === 'antigravity' ? findAntigravityBin(env) : rawEngine === 'codex' ? findCodexBin(env) : undefined);
	const model = (overrides.model !== undefined ? overrides.model : (env[ENV.model] || get('model', ''))) || undefined;
	const thinking = env[ENV.effort] || get('effort', '') || undefined;
	const transcriptPath = env[ENV.transcript] || get('transcriptPath', '') || undefined;
	// A CHECK_ENV variable set in the environment wins over the IDE setting, as for the settings above.
	const options = checkOptions(env);
	const childEnv = rawEngine === 'claude' && env[ENV.token] ? { CLAUDE_CODE_OAUTH_TOKEN: env[ENV.token] } : {};
	for (const [key, name] of Object.entries(CHECK_ENV)) {
		if (!String(env[name] ?? '').trim()) options[key] = cfg?.get?.(key, false) === true;
		childEnv[name] = options[key] ? '1' : '0';
	}
	return { engine: rawEngine, bin, model, thinking, transcriptPath, ...options, env: childEnv };
}

export function formatError(e, { engine = 'antigravity', bin } = {}, env = process.env) {
	if (e?.name === 'AbortError') return 'Enhance cancelled.';
	const binVar = BIN_ENV[engine] ?? ENV.antigravity;
	const binName = { claude: 'claude', omp: 'omp', codex: 'codex' }[engine] ?? 'agy';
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
		} else if (engine === 'codex') {
			msg += ` ${codexAuthHint(bin, e.api)}`;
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

// Resolves image file paths in `draft` and handles `[Image #N]` markers via clipboard capture when available.
export function resolveDraftWithImages(draft, cwd, { readClipboardImage = saveClipboardImage } = {}) {
	return coreResolveDraftWithImages(draft, cwd, { readClipboardImage, hostName: 'Antigravity IDE', examplePrefix: '' });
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

// The editor can leave the new text selected or collapse the selection at its end.
function matchesTarget(selection, range) {
	const same = (a, b) => a.line === b.line && a.character === b.character;
	return same(selection.end, range.end) && (selection.isEmpty || same(selection.start, range.start));
}

// Follows `range` of a document through the edits made while an enhance runs: text added above moves it, text typed inside
// belongs to it. `range()` is null once an edit crossed its border or the document was closed and changed.
function trackRange(vscode, document, range) {
	const uri = document.uri.toString(), text = document.getText(range);
	const live = () => (document.isClosed && vscode.workspace?.textDocuments?.find(d => !d.isClosed && d.uri.toString() === uri)) || document;
	if (!document.offsetAt || !document.positionAt) return { live, range: () => range, dispose() {} };
	let start = document.offsetAt(range.start), end = document.offsetAt(range.end), lost = false;
	const listener = vscode.workspace?.onDidChangeTextDocument?.(e => {
		if (e.document.uri.toString() !== uri) return;
		for (const { rangeOffset: from, rangeLength, text: added } of e.contentChanges) {
			const to = from + rangeLength, moved = added.length - rangeLength;
			if (to <= start) { start += moved; end += moved; }
			else if (from >= start && to <= end && from < end) end += moved;
			else if (from < end) lost = true;
		}
	});
	return {
		live,
		range() {
			const doc = live(), now = lost ? null : new vscode.Range(doc.positionAt(start), doc.positionAt(end));
			return now && (!document.isClosed || doc.getText(now) === text) ? now : null;
		},
		dispose: () => listener?.dispose?.(),
	};
}

let activeDeactivate = null;

export function activateWith(context, vscode, {
	enhance = runEnhance,
	env = process.env,
	readClipboardImage = saveClipboardImage,
	readTranscript = readTranscriptContext,
} = {}) {
	let job = null;
	// Only the mode that produced this result can restore it.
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
		job.ctl.abort();
		return true;
	};

	async function restoreClipboard(entry) {
		if (job || last !== entry) return false;
		const clip = await vscode.env.clipboard.readText();
		// A notification may outlive its result, even when a later run produced identical text.
		if (job || last !== entry || clip !== entry.text) return false;
		await vscode.env.clipboard.writeText(entry.draft);
		if (last === entry) last = null;
		vscode.window.showInformationMessage('Restored your draft to the clipboard.');
		return true;
	}

	async function tryRestore(editor, entry) {
		if (entry.kind === 'clipboard') {
			return (!editor || editor.selection.isEmpty) && restoreClipboard(entry);
		}
		if (!editor || editor.document.uri.toString() !== entry.uri || !matchesTarget(editor.selection, entry.range)) return false;
		if (editor.document.getText(entry.range) !== entry.text) return false;
		const ok = await editor.edit(eb => eb.replace(entry.range, entry.draft));
		if (ok) {
			if (last === entry) last = null;
			vscode.window.showInformationMessage('Restored your draft.');
		}
		return ok;
	}

	// Writes `text` over the tracked range while it still holds `expected`: through an editor that shows the document, or
	// through the workspace when its tab is in the background, where an editor can't edit. → the range written, or null.
	async function writeBack(tracked, editor, expected, text) {
		const uri = editor.document.uri.toString();
		const shown = vscode.window.visibleTextEditors?.find(e => e.document.uri.toString() === uri) ?? editor;
		for (const write of [
			range => shown.edit(eb => eb.replace(range, text)),
			range => {
				if (tracked.live().isClosed || !vscode.WorkspaceEdit) return false;
				const change = new vscode.WorkspaceEdit();
				change.replace(editor.document.uri, range, text);
				return vscode.workspace.applyEdit(change);
			},
		]) {
			const range = tracked.range();
			if (!range || tracked.live().getText(range) !== expected) return null;
			try { if (await write(range)) return range; } catch {}
		}
		return null;
	}

	async function inputBoxDraft(M) {
		let prefill = lastPendingDraft;
		if (!prefill) {
			try {
				const clip = String(await vscode.env.clipboard.readText() ?? '').trim();
				if (clip && clip === last?.text && last.mode !== M.mode) prefill = clip;
				else if (clip && clip.length <= 2000 && clip !== last?.text) prefill = clip;
			} catch {}
		}
		return vscode.window.showInputBox({
			title: `Prompt Enhancer: ${M.title}`,
			prompt: `Enter your prompt draft (${M.what}). Result is copied to the clipboard for Antigravity Agent chat.`,
			placeHolder: 'e.g. ' + (modes[M.mode].example ?? 'add rate limiting to the upload endpoint'),
			value: prefill || undefined,
			ignoreFocusOut: true,
		});
	}

	function warnBusy() {
		vscode.window.showWarningMessage(`An enhancement is already running. Press ${keyLabel(MODES[job.mode].key)} to cancel it.`);
	}

	async function runMode(id) {
		if (job) {
			if (job.mode === id) cancelRunning();
			else warnBusy();
			return;
		}
		const M = MODES[id];
		const keyHint = keyLabel(M.key);
		const editor = vscode.window.activeTextEditor;

		if (last?.mode === id && await tryRestore(editor, last)) return;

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

		// Another shortcut may have started a run while the input box was open.
		if (job) return warnBusy();
		const cwd = workspaceCwd(vscode, editor);
		let draft = rawDraft, images = [];
		try {
			({ draft, images } = resolveDraftWithImages(rawDraft, cwd, { readClipboardImage }));
		} catch (e) {
			if (!hasSelection) lastPendingDraft = rawDraft;
			vscode.window.showWarningMessage(e.message);
			return;
		}

		const transcript = readTranscript(cwd, { transcriptPath: cfg.transcriptPath });
		const model = cfg.model || (cfg.engine === 'antigravity' ? transcript.model : undefined);

		const ctl = new AbortController();
		job = { mode: id, ctl };
		const finish = () => {
			if (job?.ctl !== ctl) return;
			job = null;
			hideStatus();
		};
		const modelLabel = model || cfg.engine;
		const tracked = targetRange && trackRange(vscode, editor.document, targetRange);
		showStatus(`✨ ${M.verb} with ${modelLabel}… (${keyHint} cancels)`);

		try {
			let enhanced;
			try {
				enhanced = appendMissingImages(await enhance({
					draft, messages: transcript.messages, images, cwd,
					engine: cfg.engine, mode: M.mode, bin: cfg.bin, env: cfg.env,
					model, thinking: cfg.thinking,
					signal: ctl.signal,
					onStep: s => showStatus(`✨ ${M.verb}: ${s}`),
				}), images);
			} catch (e) {
				finish();
				lastPendingDraft = rawDraft;
				if (e?.name === 'AbortError') {
					vscode.window.showInformationMessage('Enhance cancelled.');
				} else {
					const action = await vscode.window.showErrorMessage(formatError(e, cfg, env), 'Copy Original Draft');
					if (action === 'Copy Original Draft' && !job && lastPendingDraft === rawDraft) await vscode.env.clipboard.writeText(rawDraft);
				}
				return;
			}
			// There is a result from here on: whatever goes wrong below, it is delivered another way, never reported as failed.
			await deliver({ id, M, cfg, modelLabel, keyHint, editor, tracked, rawDraft, enhanced, finish });
		} finally {
			tracked?.dispose();
			finish();
		}
	}

	async function toClipboard(text) {
		try { await vscode.env.clipboard.writeText(text); return true; } catch { return false; }
	}
	async function openResult(text) {
		const doc = await vscode.workspace.openTextDocument({ content: text, language: 'markdown' });
		await vscode.window.showTextDocument(doc, { preview: false });
	}

	async function deliver({ id, M, cfg, modelLabel, keyHint, editor, tracked, rawDraft, enhanced, finish }) {
		const current = () => { const range = tracked.range(); return range && tracked.live().getText(range); };
		lastPendingDraft = '';
		if (enhanced === rawDraft) {
			last = null;
			if (tracked && current() !== rawDraft) return;
			await toClipboard(enhanced);
			vscode.window.showInformationMessage('Your draft is already complete. Copied as written.');
			return;
		}
		history.unshift({ mode: M.mode, engine: cfg.engine, model: modelLabel, draft: rawDraft, enhanced });
		if (history.length > 10) history.pop();

		if (tracked) {
			const now = current();
			if (now !== null && now !== rawDraft) {
				const pick = await vscode.window.showWarningMessage(
					'You changed the prompt while it was being enhanced. Replace it with the enhanced version?',
					{ modal: true },
					'Replace',
				);
				if (pick !== 'Replace') {
					finish();
					const action = await vscode.window.showInformationMessage('Kept your text. The enhanced prompt is in Quick Pick & History.', 'Copy Result');
					if (action === 'Copy Result') await toClipboard(enhanced);
					return;
				}
			}
			const written = now === null ? null : await writeBack(tracked, editor, now, enhanced);
			if (written) {
				const end = endPositionFor(written.start, enhanced);
				const newRange = vscode.Range && vscode.Position
					? new vscode.Range(written.start, new vscode.Position(end.line, end.character))
					: { start: written.start, end };
				last = {
					kind: 'editor', mode: id, uri: editor.document.uri.toString(), range: newRange,
					draft: rawDraft, text: tracked.live().getText(newRange),
				};
				const copied = await toClipboard(enhanced);
				vscode.window.showInformationMessage(`Prompt enhanced${copied ? ' (and copied to clipboard)' : ''}. Press ${keyHint} to restore your draft.`);
				return;
			}
		}

		const copied = await toClipboard(enhanced);
		const entry = { kind: 'clipboard', mode: id, draft: rawDraft, text: enhanced };
		last = copied ? entry : null;
		// The result is delivered. A non-modal notification must not keep the run active.
		finish();
		const missed = tracked ? ' The text you selected was closed or moved, so it was not replaced.' : '';
		const action = await vscode.window.showInformationMessage(
			copied
				? `Prompt enhanced and copied to the clipboard.${missed} Paste into the Agent chat (Ctrl+V), or press ${keyHint} to restore your draft.`
				: `Prompt enhanced, but it could not be copied to the clipboard.${missed} It is in Quick Pick & History.`,
			'Open Result',
			...(copied ? ['Restore Draft'] : []),
		);
		if (action === 'Open Result') {
			await openResult(enhanced);
		} else if (action === 'Restore Draft') {
			if (!await restoreClipboard(entry)) {
				vscode.window.showWarningMessage('A newer result or clipboard change prevented restoring this draft.');
			}
		}
	}

	async function openMenu() {
		if (!vscode.window.showQuickPick) return;
		let cfg;
		try { cfg = resolveConfig(vscode, env, sessionOverrides); } catch { cfg = { engine: 'antigravity', model: '' }; }
		const items = [
			modeItem('full', 'sparkle', 'complete the requested flow'),
			modeItem('fast', 'zap', 'fill essential gaps only'),
			modeItem('max', 'star-full', 'distinctive features for products, UI/UX and games'),
			modeItem('video', 'play', 'art direction, motion and timing'),
			modeItem('polish', 'wand', 'refine existing work and preserve what works'),
			modeItem('3d', 'package', 'geometry, materials, lighting and camera'),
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
			const items = Object.keys(engines).map(id => ({ label: id, description: `${ENGINE_DETAIL[id] ?? ''}${id === cfg.engine ? ' · current' : ''}` }));
			const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Select enhancer engine' });
			const eng = typeof pick === 'string' ? pick : pick?.label;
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
			if (last?.kind === 'clipboard') last = null;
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
