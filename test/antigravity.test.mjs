import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
	antigravityArgs, antigravityInput, engines, findAntigravityBin, modes, stepLabel,
} from '../core/enhance.mjs';
import { decide, refuse } from '../core/antigravity-guard.mjs';
import {
	draftImages, emptyOutput, enhancedOutput, failedOutput, hookRequest, resolveEngine, transcriptMessages, transcriptModel,
} from '../antigravity-cli/index.mjs';
import { spawnSync } from 'node:child_process';
import {
	COMMANDS, MODES, activateWith, formatError, readTranscriptContext, resolveConfig, resolveDraftWithImages,
} from '../antigravity/index.mjs';
import { packVsix } from '../antigravity/pack-vsix.mjs';

test('antigravity engine args, input and event parsing', t => {
	const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-agy-'));
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
	const img = path.join(cwd, 'shot.png');
	fs.writeFileSync(img, 'PNG');

	const args = antigravityArgs({ model: 'gemini-4-neon-medium', thinking: 'high', mode: 'max' });
	assert.deepEqual(args, [
		'--input-format', 'stream-json', '--output-format', 'stream-json',
		'--disable-slash-commands', '--print-timeout', '480s',
		'--model', 'gemini-4-neon-medium', '--effort', 'high', '-p', '',
	]);

	const guardedArgs = antigravityArgs({ model: 'gemini-4-neon-medium', thinking: 'high', lookups: path.join(cwd, 'a.lookups'), mode: 'max' });
	const settingsIdx = guardedArgs.indexOf('--settings');
	assert.ok(settingsIdx >= 0);
	const settings = JSON.parse(guardedArgs[settingsIdx + 1]);
	assert.equal(settings.hooks.PreToolUse[0].matcher, '*');
	assert.match(settings.hooks.PreToolUse[0].hooks[0].command, /antigravity-guard\.mjs".* 12$/);

	const line = antigravityInput('<draft>\nadd auth\n</draft>', [{ label: 'shot.png', file: img }], 'fast');
	const parsed = JSON.parse(line);
	assert.equal(parsed.event, 'user');
	assert.equal(parsed.message.role, 'user');
	assert.ok(parsed.message.content.includes('<instructions>\n'));
	assert.ok(parsed.message.content.includes('no smoke runs'));
	assert.ok(parsed.message.content.includes(`<images>\nshot.png: image 1 (${img})\n</images>`));

	const seen = [];
	const on = {
		step: (n, a) => seen.push(['step', n, a.AbsolutePath ?? a.Query]),
		answer: txt => seen.push(['answer', txt]),
		error: (m, api) => seen.push(['error', m, api]),
	};
	const ev = engines.antigravity.event;
	ev({ event: 'step_update', step_update: { state: 'ACTIVE', step_type: 'tool', tool_name: 'view_file', tool_info: { name: 'view_file', parameters: { AbsolutePath: 'core/enhance.mjs' } } } }, on);
	ev({ event: 'step_update', step_update: { state: 'DONE', step_type: 'tool', tool_name: 'view_file', tool_info: { name: 'view_file', parameters: { AbsolutePath: 'core/enhance.mjs' } } } }, on);
	ev({ event: 'result', result: { status: 'SUCCESS', response: '# Request\nok' } }, on);
	ev({ event: 'result', result: { status: 'ERROR', error: 'HTTP 401 UNAUTHENTICATED: sign in required' } }, on);
	assert.deepEqual(seen, [
		['step', 'view_file', 'core/enhance.mjs'],
		['answer', '# Request\nok'],
		['error', 'HTTP 401 UNAUTHENTICATED: sign in required', { status: 401, code: 'UNAUTHENTICATED' }],
	]);
});

test('stepLabel formats Antigravity tool names and parameters', () => {
	const root = process.cwd();
	assert.equal(stepLabel('view_file', { AbsolutePath: path.join(root, 'core', 'enhance.mjs') }, root), 'reading core/enhance.mjs');
	assert.equal(stepLabel('read_file', { Path: path.join(root, 'README.md') }, root), 'reading README.md');
	assert.equal(stepLabel('grep_search', { Query: 'runEnhance' }, root), 'searching "runEnhance"');
	assert.equal(stepLabel('find_by_name', { Pattern: '*.mjs' }, root), 'listing *.mjs');
});

test('findAntigravityBin prefers override, execPath agy, ~/.gemini/bin/agy, then PATH', () => {
	assert.equal(findAntigravityBin({ PROMPT_ENHANCER_ANTIGRAVITY: '/custom/agy' }), '/custom/agy');
	assert.equal(findAntigravityBin({}, { execPath: '/opt/agy', exists: () => false }), '/opt/agy');
	assert.equal(findAntigravityBin({}, { execPath: '/usr/bin/node', homeDir: '/home/u', platform: 'linux', exists: p => p === path.join('/home/u', '.gemini', 'bin', 'agy') }), path.join('/home/u', '.gemini', 'bin', 'agy'));
	assert.equal(findAntigravityBin({}, { execPath: 'C:\\node\\node.exe', homeDir: 'C:\\Users\\u', platform: 'win32', exists: p => p === path.join('C:\\Users\\u', '.gemini', 'bin', 'agy.exe') }), path.join('C:\\Users\\u', '.gemini', 'bin', 'agy.exe'));
	assert.equal(findAntigravityBin({}, { execPath: '/usr/bin/node', exists: () => false }), 'agy');
});

test('antigravity guard allows repository lookups only and enforces lookup limits', t => {
	const root = fs.realpathSync.native(process.cwd());
	assert.equal(refuse('view_file', { AbsolutePath: path.join(root, 'core', 'enhance.mjs') }, root), '');
	assert.equal(refuse('read_file', { Path: 'README.md' }, root), '');
	assert.equal(refuse('grep_search', { SearchPath: 'core', Query: 'modes' }, root), '');
	assert.equal(refuse('find_by_name', { SearchDirectory: '.', Pattern: '*.mjs' }, root), '');
	assert.equal(refuse('view_file', { AbsolutePath: '.env.example' }, root), '');
	assert.match(refuse('run_command', { CommandLine: 'ls' }, root), /run_command is not available/);
	assert.match(refuse('write_to_file', { TargetFile: 'a.txt' }, root), /write_to_file is not available/);
	assert.match(refuse('call_mcp_tool', { ServerName: 'x' }, root), /call_mcp_tool is not available/);
	assert.match(refuse('view_file', { AbsolutePath: '.env' }, root), /\.env files/);
	assert.match(refuse('view_file', { AbsolutePath: 'config/.env.local' }, root), /\.env files/);
	assert.match(refuse('view_file', { AbsolutePath: '../other/README.md' }, root), /only paths inside/);
	assert.match(refuse('view_file', { AbsolutePath: '~/.ssh/id_rsa' }, root), /only paths inside/);
	assert.match(refuse('view_file', { AbsolutePath: 'https://example.com' }, root), /only paths inside/);

	for (const [limit, args] of [[9, []], [6, [6]]]) {
		const counter = path.join(os.tmpdir(), `prompt-enhancer-agy-guard-${process.pid}-${limit}.lookups`);
		t.after(() => fs.rmSync(counter, { force: true }));
		const call = () => decide({ toolCall: { name: 'find_by_name', args: { SearchDirectory: '.', Pattern: '*' } }, cwd: process.cwd() }, counter, ...args);
		for (let i = 0; i < limit; i++) assert.equal(call().decision, 'allow');
		const over = call();
		assert.equal(over.decision, 'deny');
		assert.equal(over.reason, 'Enhance guard: the lookup limit is used up; write the prompt with what you found.');
	}
});

test('antigravity-cli hookRequest, transcript parsing and outputs', t => {
	assert.deepEqual(hookRequest({ lastUserInput: '::e fix login' }), { mode: 'full', draft: 'fix login' });
	assert.equal(hookRequest({ lastUserInput: '::en fix login' }), null);
	assert.deepEqual(hookRequest({ lastUserInput: '::ef fix login' }), { mode: 'fast', draft: 'fix login' });
	assert.deepEqual(hookRequest({ lastUserInput: '::em music player' }), { mode: 'max', draft: 'music player' });
	for (const [mode, { marker, command }] of Object.entries(modes)) {
		assert.equal(hookRequest({ lastUserInput: '/another-plugin:' + command + ' festival' }), null);
		for (const trigger of [marker, '/' + command, '/prompt-enhancer:' + command]) {
			assert.deepEqual(hookRequest({ lastUserInput: trigger + ' festival' }), { mode, draft: 'festival' });
		}
		assert.ok(emptyOutput(mode).injectSteps[0].errorMessage.userMessage.includes(`${marker} or /${command}`));
	}
	assert.deepEqual(hookRequest({ lastUserInput: '/enhance-full fix login' }), { mode: 'full', draft: 'fix login' });
	assert.equal(hookRequest({ lastUserInput: '/enhance-notest fix login' }), null);
	assert.deepEqual(hookRequest({ lastUserInput: '/enhance-fast fix login' }), { mode: 'fast', draft: 'fix login' });
	assert.deepEqual(hookRequest({ lastUserInput: '/prompt-enhancer:enhance-max music player' }), { mode: 'max', draft: 'music player' });
	assert.deepEqual(hookRequest({ lastUserInput: '/enhance-full' }), { mode: 'full', draft: '' });
	assert.equal(hookRequest({ lastUserInput: '/enhance fix login' }), null);
	assert.equal(hookRequest({ lastUserInput: 'normal prompt' }), null);

	const jsonl = [
		{ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: '<USER_REQUEST>\nfix the sync bug\n</USER_REQUEST>' },
		{ type: 'PLANNER_RESPONSE', source: 'MODEL', model: 'auto', content: '' },
		{ type: 'GENERIC', source: 'MODEL', content: 'tool output' },
		{ type: 'PLANNER_RESPONSE', source: 'MODEL', model: 'gemini-4-neon-medium', content: 'Options:\n1. pause' },
		{ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: 'pick 1' },
	].map(e => JSON.stringify(e)).join('\n') + '\n{not json';
	assert.deepEqual(transcriptMessages(jsonl), [
		{ role: 'user', text: 'fix the sync bug' },
		{ role: 'assistant', text: 'Options:\n1. pause' },
		{ role: 'user', text: 'pick 1' },
	]);
	assert.equal(transcriptModel(jsonl), 'gemini-4-neon-medium');

	const ok = enhancedOutput('# Request\nx');
	assert.equal(ok.terminationBehavior, 'terminate');
	assert.equal(ok.injectSteps[0].systemMessage.systemMessage, '');
	assert.equal(ok.injectSteps[0].systemMessage.metadata.user_markdown, '# Request\nx');

	assert.equal(emptyOutput().terminationBehavior, 'terminate');
	assert.ok(emptyOutput().injectSteps[0].errorMessage.userMessage.includes('::e'));

	const cancelled = failedOutput(Object.assign(new Error('Enhance cancelled.'), { name: 'AbortError' }), 'my draft');
	assert.equal(cancelled.terminationBehavior, 'terminate');
	assert.match(cancelled.injectSteps[0].errorMessage.userMessage, /Enhance cancelled\./);
	assert.match(cancelled.injectSteps[0].errorMessage.userMessage, /my draft/);

	const enoent = failedOutput(new Error('spawn agy ENOENT'), 'my draft', {});
	assert.match(enoent.injectSteps[0].errorMessage.userMessage, /PROMPT_ENHANCER_ANTIGRAVITY/);

	const authErr = failedOutput(Object.assign(new Error('Unauthorized'), { api: { status: 401, code: 'UNAUTHENTICATED' } }), 'my draft', {});
	assert.match(authErr.injectSteps[0].errorMessage.userMessage, /HTTP 401 UNAUTHENTICATED/);
	assert.match(authErr.injectSteps[0].errorMessage.userMessage, /Original draft:\nmy draft/);

	assert.equal(resolveEngine({}), 'antigravity');
	assert.equal(resolveEngine({ PROMPT_ENHANCER_ENGINE: 'claude' }), 'claude');
	assert.equal(resolveEngine({ PROMPT_ENHANCER_ENGINE: 'omp' }), 'omp');
	assert.throws(() => resolveEngine({ PROMPT_ENHANCER_ENGINE: 'unknown' }), /Unknown PROMPT_ENHANCER_ENGINE/);

	const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-agy-img-'));
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
	assert.throws(() => draftImages('check [Image #1]', cwd), /Antigravity CLI does not pass pasted images/);
});

test('IDE forwards video review to the engine and respects environment overrides in both directions', () => {
	const pkg = JSON.parse(fs.readFileSync(new URL('../antigravity/package.json', import.meta.url)));
	const setting = pkg.contributes.configuration.properties['promptEnhancer.videoReview'];
	assert.equal(setting?.default, false);
	for (const [configured, override, expected] of [[true, '', true], [false, 'yes', true], [true, '0', false], [false, undefined, false]]) {
		const vscode = { workspace: { getConfiguration: () => ({ get: (k, d) => k === 'videoReview' ? configured : d }) } };
		const cfg = resolveConfig(vscode, { PROMPT_ENHANCER_VIDEO_REVIEW: override });
		assert.equal(cfg.videoReview, expected);
		assert.equal(cfg.env.PROMPT_ENHANCER_VIDEO_REVIEW, expected ? '1' : '0');
		assert.equal(cfg.env.PROMPT_ENHANCER_SMOKE, '0');
		assert.equal(cfg.env.PROMPT_ENHANCER_TESTS, '0');
	}
});

test('antigravity IDE extension: selection replace, restore, cancel, modified guard and InputBox fallback', async () => {
	assert.deepEqual(Object.keys(MODES), Object.keys(modes));

	const registered = new Map();
	const infos = [], warns = [], errors = [], statusUpdates = [];
	let clipboardText = '';
	let editorText = 'add dark mode';
	let selectionEmpty = false;
	let inputBoxValue;
	let warnPick;

	const vscode = {
		StatusBarAlignment: { Left: 1 },
		commands: {
			registerCommand: (id, fn) => { registered.set(id, fn); return { dispose() {} }; },
		},
		env: {
			clipboard: {
				readText: async () => clipboardText,
				writeText: async txt => { clipboardText = txt; },
			},
		},
		workspace: {
			workspaceFolders: [{ uri: { fsPath: process.cwd() } }],
			getConfiguration: () => ({ get: (k, d) => d }),
			openTextDocument: async opts => opts,
		},
		window: {
			activeTextEditor: {
				document: { uri: { toString: () => 'file:///draft.md' }, getText: () => editorText },
				get selection() {
					const lines = editorText.split('\n');
					const end = { line: lines.length - 1, character: lines.at(-1).length };
					return { isEmpty: selectionEmpty, start: selectionEmpty ? end : { line: 0, character: 0 }, end };
				},
				edit: async fn => { fn({ replace: (_r, txt) => { editorText = txt; } }); return true; },
			},
			createStatusBarItem: () => ({
				text: '', command: '', tooltip: '',
				show() { statusUpdates.push(this.text); },
				hide() { statusUpdates.push('HIDDEN'); },
				dispose() {},
			}),
			showInputBox: async () => inputBoxValue,
			showInformationMessage: async msg => { infos.push(msg); },
			showWarningMessage: async msg => { warns.push(msg); return warnPick; },
			showErrorMessage: async msg => { errors.push(msg); },
			showTextDocument: async () => {},
		},
	};

	const cfg = resolveConfig(vscode, { PROMPT_ENHANCER_ENGINE: 'antigravity', PROMPT_ENHANCER_MODEL: 'gemini-4-neon-medium' });
	assert.equal(cfg.engine, 'antigravity');
	assert.equal(cfg.model, 'gemini-4-neon-medium');
	assert.match(formatError(Object.assign(new Error('Forbidden'), { api: { status: 403 } }), cfg, {}), /HTTP 403/);

	let enhanceFn = async ({ onStep }) => {
		onStep('reading core/enhance.mjs');
		return '# Request\nAdd dark mode';
	};
	activateWith({ subscriptions: [] }, vscode, { enhance: opts => enhanceFn(opts), env: {} });

	// 1. Enhance editor selection
	await registered.get(COMMANDS.full)();
	assert.equal(editorText, '# Request\nAdd dark mode');
	assert.equal(clipboardText, '# Request\nAdd dark mode');
	assert.ok(statusUpdates.some(s => s.includes('✨ Enhancing: reading core/enhance.mjs')));
	assert.equal(statusUpdates.at(-1), 'HIDDEN');

	// 2. Pressing shortcut again restores the original draft
	await registered.get(COMMANDS.full)();
	assert.equal(editorText, 'add dark mode');
	assert.equal(infos.at(-1), 'Restored your draft.');

	// A ready selection must not create a no-op restore that swallows the next shortcut.
	enhanceFn = async ({ draft }) => draft;
	await registered.get(COMMANDS.max)();
	assert.equal(clipboardText, editorText);
	enhanceFn = async () => 'Change the accessible theme';
	await registered.get(COMMANDS.fast)();
	assert.equal(editorText, 'Change the accessible theme');
	await registered.get(COMMANDS.fast)();
	assert.equal(editorText, 'add dark mode');

	// 3. Pressing shortcut while running cancels with AbortError
	let aborted = false, started;
	const ready = new Promise(r => { started = r; });
	enhanceFn = ({ signal }) => new Promise((_res, rej) => {
		started();
		signal.addEventListener('abort', () => {
			aborted = true;
			rej(Object.assign(new Error('Enhance cancelled.'), { name: 'AbortError' }));
		});
	});
	const running = registered.get(COMMANDS.max)();
	await ready;
	await registered.get(COMMANDS.video)();
	assert.equal(aborted, false);
	assert.match(warns.at(-1), /Alt\+Shift\+M/);
	await registered.get(COMMANDS.max)();
	await running;
	assert.equal(aborted, true);
	assert.equal(infos.at(-1), 'Enhance cancelled.');

	// 4. Modified-while-running asks before overwriting
	warnPick = undefined;
	enhanceFn = async () => {
		editorText = 'user changed it';
		return '# Request\nStale';
	};
	await registered.get(COMMANDS.fast)();
	assert.equal(editorText, 'user changed it');
	assert.ok(warns.some(w => w.includes('changed the prompt while it was being enhanced')));

	// 5. No editor selection -> InputBox + clipboard fallback + restore
	selectionEmpty = true;
	inputBoxValue = 'build a music player';
	enhanceFn = async () => '# Request\nMusic player spec';
	await registered.get(COMMANDS.max)();
	assert.equal(clipboardText, '# Request\nMusic player spec');
	await registered.get(COMMANDS.max)();
	assert.equal(clipboardText, 'build a music player');
	assert.equal(infos.at(-1), 'Restored your draft to the clipboard.');

	// Both the installed keybinding and the Quick Pick must select and restore the same mode.
	const { contributes, activationEvents } = JSON.parse(fs.readFileSync(new URL('../antigravity/package.json', import.meta.url)));
	for (const [id, letter, command] of [
		['video', 'v', 'promptEnhancer.enhanceVideo'],
		['design', 'd', 'promptEnhancer.enhanceDesign'],
		['game', 'g', 'promptEnhancer.enhanceGame'],
		['polish', 'p', 'promptEnhancer.enhancePolish'],
		['3d', '3', 'promptEnhancer.enhance3D'],
	]) {
		const key = contributes.keybindings.find(b => b.key === 'alt+shift+' + letter);
		assert.equal(key?.command, command);
		assert.ok(contributes.commands.some(c => c.command === command));
		assert.ok(activationEvents.includes('onCommand:' + command));
		inputBoxValue = 'my ' + id + ' draft';
		const requests = [];
		enhanceFn = async ({ mode, draft }) => { requests.push({ mode, draft }); return 'Enhanced brief'; };
		await registered.get(command)();
		assert.ok(infos.at(-1).includes('Alt+Shift+' + letter.toUpperCase()));
		await registered.get(command)();
		assert.equal(clipboardText, inputBoxValue);
		vscode.window.showQuickPick = items => items.find(item => item.mode === id);
		await registered.get(COMMANDS.menu)();
		assert.deepEqual(requests, Array(2).fill({ mode: id, draft: inputBoxValue }));
		await registered.get(command)();
	}

	// 6. Error handling surfaces Enhance failed
	inputBoxValue = 'broken';
	enhanceFn = async () => { throw new Error('The enhancer returned no text.'); };
	await registered.get(COMMANDS.full)();
	assert.equal(errors.at(-1), 'Enhance failed: The enhancer returned no text.');
});

test('packVsix creates a valid ZIP archive containing manifest, extension and core files', t => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-vsix-'));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const out = packVsix(path.join(dir, 'test.vsix'));
	const buf = fs.readFileSync(out);
	assert.equal(buf.subarray(0, 4).toString('hex'), '504b0304');

	// Read central directory entry names from EOCD.
	const eocdOffset = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
	assert.ok(eocdOffset >= 0);
	const totalEntries = buf.readUInt16LE(eocdOffset + 10);
	let cursor = buf.readUInt32LE(eocdOffset + 16);
	const names = [];
	for (let i = 0; i < totalEntries; i++) {
		assert.equal(buf.readUInt32LE(cursor), 0x02014b50);
		const nameLen = buf.readUInt16LE(cursor + 28);
		const extraLen = buf.readUInt16LE(cursor + 30);
		const commentLen = buf.readUInt16LE(cursor + 32);
		names.push(buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8'));
		cursor += 46 + nameLen + extraLen + commentLen;
	}
	for (const expected of [
		'[Content_Types].xml',
		'extension.vsixmanifest',
		'extension/package.json',
		'extension/antigravity/extension.cjs',
		'extension/antigravity/index.mjs',
		'extension/core/enhance.mjs',
		...fs.readdirSync(new URL('../core/', import.meta.url)).filter(f => f.endsWith('.md')).map(f => 'extension/core/' + f),
	]) {
		assert.ok(names.includes(expected), `missing ${expected}`);
	}
});

test('antigravity guard blocks gitignore=false and is a {} no-op when counter is unset', () => {
	const root = fs.realpathSync.native(process.cwd());
	assert.match(refuse('grep_search', { SearchPath: 'core', Query: 'x', gitignore: false }, root), /ignored files/);
	assert.match(refuse('grep_search', { SearchPath: 'core', Query: 'x', IncludeIgnored: true }, root), /ignored files/);

	const env = { ...process.env };
	delete env.PROMPT_ENHANCER_GUARD_COUNTER;
	delete env.PROMPT_ENHANCER_LOOKUP_LIMIT;
	const r = spawnSync(process.execPath, ['core/antigravity-guard.mjs'], {
		input: '{"toolCall":{"name":"run_command"}}',
		encoding: 'utf8',
		env,
	});
	assert.equal(r.status, 0);
	assert.equal(r.stdout, '{}');
});

test('antigravity-cli failedOutput handles timeout and omp/claude/agy auth errors', () => {
	const to = failedOutput(new Error('Enhance timed out.'), 'draft');
	assert.match(to.injectSteps[0].errorMessage.userMessage, /fast mode/);
	const omp401 = failedOutput(Object.assign(new Error('HTTP 401'), { api: { status: 401 } }), 'draft', { PROMPT_ENHANCER_ENGINE: 'omp' });
	assert.match(omp401.injectSteps[0].errorMessage.userMessage, /omp provider credentials/);
});

test('antigravity IDE: transcript context, clipboard image capture, smart prefill and quick-pick menu', async t => {
	const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-ide-'));
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
	const homeDir = path.join(cwd, 'home');
	const brainSession = path.join(homeDir, '.gemini', 'antigravity', 'brain', 'sess-1');
	fs.mkdirSync(brainSession, { recursive: true });
	const jsonlPath = path.join(brainSession, 'transcript.jsonl');
	fs.writeFileSync(jsonlPath, [
		JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: `Working in ${cwd}` }),
		JSON.stringify({ type: 'PLANNER_RESPONSE', source: 'MODEL', model: 'gemini-4-neon-medium', content: 'Ready.' }),
	].join('\n'));

	const ctx = readTranscriptContext(cwd, { homeDir });
	assert.equal(ctx.model, 'gemini-4-neon-medium');
	assert.equal(ctx.messages.length, 2);
	assert.deepEqual(readTranscriptContext(path.join(cwd, 'other'), { homeDir }), { messages: [], model: undefined });

	const clipImg = path.join(cwd, '.prompt-enhancer-tmp', 'clip.png');
	fs.mkdirSync(path.dirname(clipImg), { recursive: true });
	fs.writeFileSync(clipImg, 'PNG');
	const resolved = resolveDraftWithImages('match [Image #1]', cwd, { readClipboardImage: () => clipImg });
	assert.equal(resolved.images.length, 1);
	assert.equal(resolved.images[0].file, clipImg);
	assert.throws(() => resolveDraftWithImages('match [Image #1]', cwd, { readClipboardImage: () => null }), /does not pass pasted images/);

	const registered = new Map();
	const inputValues = [];
	let quickPickItems, quickPickChoice;
	let clipboardText = 'copied sidebar draft';
	let inputBoxReturn = 'copied sidebar draft';
	let configUpdates = [];
	let openedDocs = [];

	const vscode = {
		StatusBarAlignment: { Left: 1 },
		commands: { registerCommand: (id, fn) => { registered.set(id, fn); return { dispose() {} }; } },
		env: { clipboard: { readText: async () => clipboardText, writeText: async txt => { clipboardText = txt; } } },
		workspace: {
			workspaceFolders: [{ uri: { fsPath: cwd } }],
			getConfiguration: () => ({
				get: (_k, d) => d,
				update: async (k, v) => { configUpdates.push([k, v]); },
			}),
			openTextDocument: async opts => opts,
		},
		window: {
			activeTextEditor: undefined,
			createStatusBarItem: () => ({ text: '', command: '', tooltip: '', show() {}, hide() {}, dispose() {} }),
			showInputBox: async opts => { inputValues.push(opts.value); return inputBoxReturn; },
			showQuickPick: async items => { if (!quickPickItems) quickPickItems = items; return typeof quickPickChoice === 'function' ? quickPickChoice(items) : quickPickChoice; },
			showInformationMessage: async () => {},
			showWarningMessage: async () => {},
			showErrorMessage: async () => {},
			showTextDocument: async doc => { openedDocs.push(doc); },
		},
	};

	let seenMessages, seenModel;
	const ext = activateWith({ subscriptions: [] }, vscode, {
		env: {},
		readTranscript: () => ctx,
		enhance: async ({ messages, model }) => {
			seenMessages = messages;
			seenModel = model;
			return '# Request\nEnhanced sidebar draft';
		},
	});

	await registered.get(COMMANDS.full)();
	assert.equal(inputValues[0], 'copied sidebar draft');
	assert.equal(seenMessages.length, 2);
	assert.equal(seenModel, 'gemini-4-neon-medium');
	assert.equal(ext.history.length, 1);

	// Quick pick: switch engine
	quickPickChoice = items => items.find(i => i.action === 'engine') || 'claude';
	await registered.get(COMMANDS.menu)();
	assert.ok(quickPickItems.some(i => i.action === 'history'));
	assert.deepEqual(configUpdates[0], ['engine', 'claude']);

	// Quick pick: replay history
	quickPickChoice = items => items.find(i => i.action === 'history');
	clipboardText = '';
	await registered.get(COMMANDS.menu)();
	assert.equal(clipboardText, '# Request\nEnhanced sidebar draft');
});
