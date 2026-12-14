import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { draftImages } from '../codex/index.mjs';
import { activateWith, resolveDraftWithImages } from '../antigravity/index.mjs';

for (const [host, resolve] of [['Codex', draftImages], ['IDE', resolveDraftWithImages]]) {
	test(`${host} rejects ambiguous clipboard images before reading or saving one`, t => {
		const cwd = mkdtempSync(join(tmpdir(), 'pe-images-'));
		t.after(() => rmSync(cwd, { recursive: true, force: true }));
		let reads = 0;
		const clipboard = { readClipboardImage() { reads++; return join(cwd, 'a.png'); } };
		assert.throws(() => resolve('Renk [Image #1] düzen [Image #2]', cwd, clipboard), /one image.*file paths/);
		assert.equal(reads, 0);
		for (const file of ['a.png', 'b.png']) writeFileSync(join(cwd, file), 'fixture');
		const same = resolve('Renk [Image #1] düzen [Image #1]', cwd, clipboard);
		assert.equal(same.draft, 'Renk a.png düzen a.png');
		assert.equal(same.images.length, 1);
		const paths = resolve('Renk a.png düzen b.png', cwd, clipboard);
		assert.deepEqual(paths.images.map(image => image.label), ['a.png', 'b.png']);
		assert.equal(reads, 1);
	});
}

function ide({ editor = false, output } = {}) {
	const calls = [], warnings = [], lines = ['ilk taslak', 'ikinci taslak'];
	let line = 0, clip = '', busy = false, onNotification;
	const window = {
		activeTextEditor: editor ? {
			document: { uri: 'file:///draft.md', getText: range => lines[range.start.line] },
			get selection() {
				return { isEmpty: false, start: { line, character: 0 }, end: { line, character: lines[line].length } };
			},
			async edit(callback) {
				callback({ replace: (range, value) => { lines[range.start.line] = value; } });
				return true;
			},
		} : undefined,
		createStatusBarItem: () => ({ show() { busy = true; }, hide() { busy = false; } }),
		showInputBox: async ({ value }) => output ? 'taslak ' + calls.length : value || 'ilk taslak',
		showQuickPick: async items => items.find(item => item.mode === 'polish'),
		showInformationMessage(message, ...buttons) {
			if (buttons.includes('Restore Draft') && onNotification) {
				const respond = onNotification;
				onNotification = undefined;
				return new Promise(resolve => respond(resolve));
			}
		},
		showWarningMessage: warning => warnings.push(warning),
		showErrorMessage: message => assert.fail(message),
	};
	const clipboard = { readText: async () => clip, writeText: async value => { clip = value; } };
	const ext = activateWith({ subscriptions: [] }, {
		window, env: { clipboard }, commands: { registerCommand() {} },
	}, {
		env: {}, readTranscript: () => ({ messages: [] }),
		enhance: async ({ mode, draft }) => {
			calls.push([mode, draft]);
			return output ?? draft + ' ' + mode;
		},
	});
	return {
		...ext, calls, lines, warnings, clipboard, busy: () => busy,
		select(index) { line = index; },
		holdNextNotification: () => new Promise(resolve => { onNotification = resolve; }),
	};
}

for (const editor of [true, false]) {
	test(`IDE switches from Design to Polish in the ${editor ? 'editor' : 'input box'} and restores one step`, async () => {
		const app = ide({ editor });
		await app.runMode('design');
		await app.openMenu();
		assert.deepEqual(app.calls, [['design', 'ilk taslak'], ['polish', 'ilk taslak design']]);
		await app.runMode('polish');
		assert.equal(editor ? app.lines[0] : await app.clipboard.readText(), 'ilk taslak design');
		assert.equal(app.calls.length, 2);
	});
}

test('repeating a mode on another selection leaves the previous result alone', async () => {
	const app = ide({ editor: true });
	await app.runMode('design');
	app.select(1);
	await app.runMode('design');
	assert.deepEqual(app.lines, ['ilk taslak design', 'ikinci taslak design']);
});

test('a pending completion notification allows the same shortcut to restore immediately', { timeout: 3000 }, async () => {
	const app = ide();
	const notified = app.holdNextNotification();
	const run = app.runMode('video');
	const close = await notified;
	assert.equal(app.busy(), false);
	await app.runMode('video');
	assert.equal(await app.clipboard.readText(), 'ilk taslak');
	close();
	await run;
});

for (const newerRun of [true, false]) {
	test(`stale Restore Draft cannot overwrite ${newerRun ? 'an identical new result' : 'an external clipboard change'}`, { timeout: 3000 }, async () => {
		const app = ide({ output: 'aynı sonuç' });
		const notified = app.holdNextNotification();
		const first = app.runMode('video');
		const close = await notified;
		if (newerRun) await app.runMode('game');
		else await app.clipboard.writeText('kullanıcının kopyaladığı metin');
		close('Restore Draft');
		await first;
		assert.equal(await app.clipboard.readText(), newerRun ? 'aynı sonuç' : 'kullanıcının kopyaladığı metin');
		assert.equal(app.warnings.length, 1);
		if (newerRun) {
			await app.runMode('game');
			assert.equal(await app.clipboard.readText(), 'taslak 1');
		}
	});
}
