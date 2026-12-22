import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { modes } from '../core/enhance.mjs';
import promptEnhancer, { MODES, activateWith, chipIcons, draftAttachments, enhancerImages, keepAttachments, refersToImages } from '../omp/index.mjs';

test('enhance keeps composer attachments: chips go to the enhancer as markers and come back, dropped ones are appended', () => {
	const icons = chipIcons({ symbol: k => ({ 'chip.image': '🖼', 'chip.video': '🎞' })[k] });
	const { text, refs } = draftAttachments('🖼 #1 image was this, 🖼 #12 too, see 🎞 #2 and [Image #3, 10x20]', icons);
	assert.equal(text, '[Image #1] image was this, [Image #12] too, see [Video #2] and [Image #3, 10x20]');

	assert.equal(keepAttachments('Match [Image #1] and [Image #12].', refs),
		'Match 🖼 #1 and 🖼 #12.\n\n🎞 #2 [Image #3, 10x20]');
	// A marker the model wrote with dims still counts; an unknown index stays as written.
	assert.equal(keepAttachments('[Image #1, 5x5] [Image #3] [Video #2] 🖼 #12 [Image #9]', refs),
		'[Image #1, 5x5] [Image #3, 10x20] 🎞 #2 🖼 #12 [Image #9]');
	assert.equal(keepAttachments('plain', draftAttachments('no attachments', icons).refs), 'plain');
});

test('enhance keeps omp <IMG>/<VID> tags and shows the enhancer the image file a tag names', () => {
	const dir = mkdtempSync(path.join(os.tmpdir(), 'pe-test-'));
	try {
		const png = path.join(dir, 'a&b.png');
		writeFileSync(png, 'x');
		const img = `<IMG id="1" size="963x916" path="${png.replace(/&/g, '&amp;')}"/>`, vid = '<VID id="2" size="10x10"/>';
		const { text, refs, paths } = draftAttachments(`fix ${img} and ${vid}`, {});
		assert.equal(text, 'fix [Image #1] and [Video #2]');
		assert.equal(paths.get('Image #1'), png);
		// Markers and `$$IMGN$$` citations get the tag back; a tag the result dropped is appended.
		assert.equal(keepAttachments('See [Image #1].', refs), `See ${img}.\n\n${vid}`);
		assert.equal(keepAttachments('See $$IMG1$$ and $$VID2$$.', refs), `See ${img} and ${vid}.`);
		// No attached data (the composer): the tag's file is forwarded as is.
		assert.deepEqual(enhancerImages(text, [], dir, paths), { images: [{ label: '[Image #1]', file: png }], skipped: [] });
		assert.deepEqual(enhancerImages('[Image #1]', [], dir, new Map()), { images: [], skipped: ['Image #1'] });
		assert.equal(refersToImages(`x ${img}`, 1), true);
		assert.equal(refersToImages('x $$IMG1$$', 1), true);
		assert.equal(refersToImages('x <IMG id="2"/>', 1), false);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test('omp registers every mode as both a shortcut and a command', t => {
	const shortcuts = new Map(), commands = new Map();
	promptEnhancer({
		setLabel() {},
		on(event, handler) { if (event === 'session_shutdown') t.after(handler); },
		registerShortcut(key, options) { shortcuts.set(key, options); },
		registerCommand(name, options) { commands.set(name, options); },
	});
	// omp 18.13.3 and 19.6.0 handle raw paste and plan mode before extension keys.
	assert.equal(shortcuts.has('alt+shift+v'), false);
	assert.equal(shortcuts.has('alt+shift+p'), false);
	assert.equal(shortcuts.size, Object.keys(modes).length);
	for (const [id, { command, key: defaultKey }] of Object.entries(modes)) {
		const key = ({ video: 'alt+shift+f', polish: 'alt+shift+r' })[id] ?? defaultKey;
		assert.equal(MODES[id].key, key);
		assert.equal(typeof shortcuts.get(key)?.handler, 'function', key);
		assert.equal(typeof commands.get(command)?.handler, 'function', command);
	}
});

test('omp passes the current result and its images to another mode, then restores just that step', async t => {
	const shortcuts = new Map(), commands = new Map(), calls = [];
	let text = '', input, notify;
	const ctx = {
		hasUI: true, cwd: process.cwd(), sessionManager: { getBranch: () => [] },
		ui: {
			supportsEditor: true, setStatus() {}, getEditorText: () => text, setEditorText: value => { text = value; },
			notify: (message, level) => notify({ message, level }),
		},
	};
	activateWith({
		setLabel() {},
		on(event, handler) {
			if (event === 'session_shutdown') t.after(handler);
			if (event === 'input') input = handler;
		},
		registerShortcut(key, { handler }) { shortcuts.set(key, handler); },
		registerCommand(name, { handler }) { commands.set(name, handler); },
	}, async ({ draft, mode, images }) => {
		calls.push([mode, draft, images.length]);
		if (mode === '3d') return draft;
		return draft + ' ' + mode;
	});
	// omp handlers launch asynchronous work and deliver their result to the composer.
	const capture = action => new Promise(resolve => {
		notify = resolve;
		action();
	});
	const images = [{ mimeType: 'image/png', data: 'eA==' }];
	input({ text: '/enhance-max [Image #1]', images });
	await capture(() => commands.get('enhance-max')('[Image #1]', ctx));
	const max = text;
	const result = await capture(() => shortcuts.get('alt+shift+r')(ctx));
	assert.deepEqual(calls, [['max', '[Image #1]', 1], ['polish', max, 1]]);
	assert.match(result.message, /alt\+shift\+r/);
	assert.equal(text, max + ' polish');
	await capture(() => shortcuts.get('alt+shift+r')(ctx));
	assert.equal(text, max);
	assert.equal(calls.length, 2);
	await capture(() => shortcuts.get('alt+shift+3')(ctx));
	await capture(() => shortcuts.get('alt+shift+f')(ctx));
	assert.deepEqual(calls.slice(2), [['3d', max, 1], ['video', max, 1]]);
	assert.deepEqual(input({ text }), { images });
});

// An omp session with a composer; `run` stands in for the enhancer, `copied` collects the clipboard.
function ompSession(t, run, { copies = true } = {}) {
	const shortcuts = new Map(), commands = new Map(), notes = [], copied = [];
	let text = '', input, waiting = [], confirm = false;
	const ctx = {
		hasUI: true, cwd: process.cwd(), sessionManager: { getBranch: () => [] },
		ui: {
			supportsEditor: true, setStatus() {}, getEditorText: () => text, setEditorText: value => { text = value; }, confirm: async () => confirm,
			notify: message => { notes.push(message); waiting.shift()?.(message); },
		},
	};
	activateWith({
		setLabel() {},
		on(event, handler) { if (event === 'session_shutdown') t.after(handler); if (event === 'input') input = handler; },
		registerShortcut(key, { handler }) { shortcuts.set(key, handler); },
		registerCommand(name, { handler }) { commands.set(name, handler); },
	}, run, { copy: value => copies && Boolean(copied.push(value)) });
	return {
		notes, copied, get text() { return text; }, type(value) { text = value; },
		noted: () => new Promise(resolve => waiting.push(resolve)),
		press: key => shortcuts.get(key)(ctx),
		send(value, images) { // omp clears the composer, then runs the command or sends the message
			text = '';
			const result = input({ text: value, images }), command = /^\/(\S+)\s*([\s\S]*)$/.exec(value);
			if (command) void commands.get(command[1])(command[2], ctx);
			return result;
		},
	};
}
const PNG = [{ mimeType: 'image/png', data: 'eA==' }];

test('omp puts a command\'s draft and images back when the enhance fails or is cancelled', async t => {
	let fail = Object.assign(new Error('No credits'), {});
	const seen = [], app = ompSession(t, async ({ draft, images }) => { seen.push([draft, images.length]); if (fail) throw fail; return 'Better [Image #1]'; });
	let noted = app.noted();
	app.send('/enhance-full match [Image #1]', PNG);
	assert.equal(await noted, 'Enhance failed: No credits. Your draft is back in the composer. Its images are attached again when you send it.');
	assert.equal(app.text, 'match [Image #1]');

	// The next try sees the images again, from the shortcut or a command typed in front of the draft.
	fail = Object.assign(new Error('x'), { name: 'AbortError' });
	noted = app.noted();
	app.press(MODES.full.key);
	assert.equal(await noted, 'Enhance cancelled.');
	assert.equal(app.text, 'match [Image #1]');
	noted = app.noted();
	app.send('/enhance-max match [Image #1]');
	assert.match(await noted, /^Enhance cancelled\. Your draft is back in the composer\. Its images/);
	assert.deepEqual(seen, [['match [Image #1]', 1], ['match [Image #1]', 1], ['match [Image #1]', 1]]);
	assert.deepEqual(app.send('match [Image #1]'), { images: PNG });
	assert.equal(app.send('match [Image #1]'), undefined);
});

test('omp keeps the draft of a command sent while another enhance runs', async t => {
	let finish;
	const app = ompSession(t, () => new Promise(resolve => { finish = resolve; }));
	app.type('first');
	app.press(MODES.full.key);
	app.send('/enhance-fast second [Image #1]', PNG);
	assert.match(app.notes.at(-1), /already running.*Your draft is back in the composer/);
	assert.equal(app.text, 'second [Image #1]');
	finish('done');
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(app.text, 'second [Image #1]'); // the finished run asks before it replaces another prompt
	assert.deepEqual(app.send('second [Image #1]'), { images: PNG });
});

test('omp never writes over a prompt typed meanwhile: the draft or the result goes to the clipboard', async t => {
	let settle;
	const run = () => new Promise((resolve, reject) => { settle = { resolve, reject }; });
	const app = ompSession(t, run);
	app.send('/enhance-full old draft');
	app.type('new prompt');
	let noted = app.noted();
	settle.reject(new Error('No credits.'));
	assert.equal(await noted, 'Enhance failed: No credits. Your draft is on the clipboard.');
	assert.deepEqual([app.text, app.copied], ['new prompt', ['old draft']]);
	app.send('/enhance-full old draft');
	app.type('new prompt');
	noted = app.noted();
	settle.resolve('Better');
	assert.match(await noted, /Kept your new prompt\. The enhanced one is on the clipboard/);
	assert.deepEqual([app.text, app.copied.at(-1)], ['new prompt', 'Better']);

	const bare = ompSession(t, run, { copies: false });
	bare.send('/enhance-full old draft');
	bare.type('new prompt');
	noted = bare.noted();
	settle.reject(new Error('No credits'));
	assert.equal(await noted, 'Enhance failed: No credits. Your draft was: old draft');
});
