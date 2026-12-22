import test from 'node:test';
import assert from 'node:assert/strict';
import { activateWith } from '../antigravity/index.mjs';

class Position { constructor(line, character) { Object.assign(this, { line, character }); } }
class Range { constructor(start, end) { Object.assign(this, { start, end }); } }

// VS Code's document, editor and workspace, as far as an enhance touches them.
function ide(text, selected, enhance) {
	const messages = [], listeners = new Set(), picks = {};
	let clip = 'old clipboard', content = text, editable = true, clipboardWorks = true;
	const uri = { toString: () => 'file:///draft.md' };
	const document = {
		uri, isClosed: false,
		getText: range => range ? content.slice(document.offsetAt(range.start), document.offsetAt(range.end)) : content,
		offsetAt: p => content.split('\n').slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character,
		positionAt: n => { const before = content.slice(0, n).split('\n'); return new Position(before.length - 1, before.at(-1).length); },
	};
	const type = (from, length, added) => {
		content = content.slice(0, from) + added + content.slice(from + length);
		for (const fn of listeners) fn({ document, contentChanges: [{ rangeOffset: from, rangeLength: length, text: added }] });
	};
	const replace = (range, value) => type(document.offsetAt(range.start), document.offsetAt(range.end) - document.offsetAt(range.start), value);
	const from = text.indexOf(selected);
	const editor = {
		document, selection: Object.assign(new Range(document.positionAt(from), document.positionAt(from + selected.length)), { isEmpty: false }),
		async edit(build) {
			if (!editable) throw new Error('TextEditor#edit not possible on closed editors');
			build({ replace });
			return true;
		},
	};
	const show = kind => async (message, ...rest) => { messages.push([kind, message]); return picks[rest.find(r => typeof r === 'string')]; };
	const app = activateWith({ subscriptions: [] }, {
		Position, Range,
		WorkspaceEdit: class { edits = []; replace(_, range, value) { this.edits.push([range, value]); } },
		commands: { registerCommand() {} },
		env: { clipboard: { readText: async () => clip, writeText: async v => { if (!clipboardWorks) throw new Error('denied'); clip = v; } } },
		workspace: {
			textDocuments: [document],
			onDidChangeTextDocument: fn => { listeners.add(fn); return { dispose: () => listeners.delete(fn) }; },
			applyEdit: async change => { if (document.isClosed) return false; for (const e of change.edits) replace(...e); return true; },
		},
		window: {
			activeTextEditor: editor, createStatusBarItem: () => ({ show() {}, hide() {} }),
			showInformationMessage: show('info'), showWarningMessage: show('warning'), showErrorMessage: show('error'),
		},
	}, { env: {}, readTranscript: () => ({ messages: [] }), enhance: async () => { await enhance({ type, background() { editable = false; }, close() { editable = false; document.isClosed = true; }, breakClipboard() { clipboardWorks = false; } }); return 'BETTER'; } });
	return { ...app, messages, picks, listeners, get text() { return content; }, get clip() { return clip; } };
}
const DOC = 'intro\nadd dark mode\nend\n', DRAFT = 'add dark mode';

test('IDE result lands on the draft after text was added above or below it', async () => {
	const app = ide(DOC, DRAFT, ({ type }) => { type(0, 0, 'one\ntwo\n'); type(DOC.length + 8, 0, 'tail\n'); type(0, 4, ''); });
	await app.runMode('full');
	assert.equal(app.text, 'two\nintro\nBETTER\nend\ntail\n');
	assert.equal(app.listeners.size, 0);
	assert.deepEqual(app.messages.map(m => m[0]), ['info']);
});

test('IDE result still lands when the draft\'s tab is in the background', async () => {
	const app = ide(DOC, DRAFT, ({ background }) => background());
	await app.runMode('full');
	assert.equal(app.text, 'intro\nBETTER\nend\n');
	assert.match(app.messages.at(-1)[1], /^Prompt enhanced \(and copied/);
});

test('IDE result goes to the clipboard, never to an error, when the draft is closed or cut apart', async () => {
	for (const during of [({ close }) => close(), ({ type }) => type(0, 10, ''), ({ type }) => type(0, DOC.length, 'x')]) {
		const app = ide(DOC, DRAFT, during);
		await app.runMode('full');
		assert.equal(app.clip, 'BETTER');
		assert.doesNotMatch(app.text, /BETTER/);
		assert.deepEqual(app.messages.map(m => m[0]), ['info']);
		assert.match(app.messages[0][1], /copied to the clipboard\. The text you selected was closed or moved/);
		assert.equal(app.history[0].enhanced, 'BETTER');
	}
	const app = ide(DOC, DRAFT, ({ close, breakClipboard }) => { close(); breakClipboard(); });
	await app.runMode('full');
	assert.match(app.messages[0][1], /could not be copied to the clipboard.*Quick Pick & History/);
	assert.equal(app.messages[0][0], 'info');
});

test('IDE asks before it replaces an edited draft and says where a declined result is', async () => {
	const during = ({ type }) => { type(0, 0, 'top\n'); type(10 + 4, 4, 'light'); };
	const kept = ide(DOC, DRAFT, during);
	kept.picks['Copy Result'] = 'Copy Result';
	await kept.runMode('full');
	assert.equal(kept.text, 'top\nintro\nadd light mode\nend\n');
	assert.deepEqual(kept.messages.map(m => m[0]), ['warning', 'info']);
	assert.match(kept.messages[1][1], /Kept your text.*Quick Pick & History/);
	assert.equal(kept.clip, 'BETTER');
	const replaced = ide(DOC, DRAFT, during);
	replaced.picks.Replace = 'Replace';
	await replaced.runMode('full');
	assert.equal(replaced.text, 'top\nintro\nBETTER\nend\n');
});
