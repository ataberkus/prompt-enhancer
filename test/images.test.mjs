import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appendMissingImages, draftImages, saveClipboardImage } from '../core/enhance.mjs';

function folder(t, ...files) {
	const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-img-')));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	for (const f of files) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), 'x'); }
	return dir;
}

test('an image path is found however the draft writes it, and its label is what the draft says', t => {
	const dir = folder(t, 'shot.png', 'my shots/b.jpeg', 'a,b.png', '@scope/c.gif');
	for (const [draft, label, file = label] of [
		['match shot.png', 'shot.png'], ['match shot.png.', 'shot.png'], ['match @shot.png, please', 'shot.png'], ['match `shot.png`', 'shot.png'], ['match (shot.png)', 'shot.png'], ['match ("shot.png")', 'shot.png'],
		['![ref](shot.png)', 'shot.png'], ['![ref](shot.png "Title")', 'shot.png'], ['[shot.png]', 'shot.png'], ['<shot.png>', 'shot.png'], ['**shot.png**', 'shot.png'], ['“shot.png”', 'shot.png'], ['src="shot.png"', 'shot.png'],
		["shot.png's colours", 'shot.png'], ["shot.png'deki renkler", 'shot.png'], ['shot.png’deki renkler', 'shot.png'], ['görsel:shot.png', 'shot.png'], ['./shot.png', './shot.png', 'shot.png'],
		['"my shots/b.jpeg"', 'my shots/b.jpeg'], ['`my shots/b.jpeg`', 'my shots/b.jpeg'], ['![x](my shots/b.jpeg)', 'my shots/b.jpeg'], ['("my shots/b.jpeg")', 'my shots/b.jpeg'], ['a,b.png', 'a,b.png'], ['@scope/c.gif', '@scope/c.gif'],
		...(process.platform === 'win32' ? [] : [['my\\ shots/b.jpeg', 'my\\ shots/b.jpeg', 'my shots/b.jpeg']]),
	]) {
		assert.deepEqual(draftImages(draft, dir), [{ label, file: path.join(dir, file) }], draft);
		assert.ok(draft.includes(label));
	}
	for (const draft of ['save it as new.png', 'shot.png.bak', 'https://example.com/shot.png', 'shot.pngx', 'my shots/', 'png']) assert.deepEqual(draftImages(draft, dir), [], draft);
	assert.deepEqual(draftImages("shot.png'den `my shots/b.jpeg`'e geç, sonra shot.png", dir).map(i => i.label), ['shot.png', 'my shots/b.jpeg']);
	const home = os.homedir;
	os.homedir = () => dir;
	try { assert.deepEqual(draftImages('like ~/shot.png', '/'), [{ label: '~/shot.png', file: path.join(dir, 'shot.png') }]); } finally { os.homedir = home; }
});

test('an image the enhanced prompt leaves out is added, one it names is not', () => {
	const file = path.resolve('/w/a.png'), added = `\n\nImage: ${file}`;
	const append = (text, label = 'a.png') => appendMissingImages(text, [{ label, file }]).slice(text.length);
	for (const text of ['use a.png', '`a.png`', '[x](a.png)', './a.png', "a.png'deki", 'a.png.', '@a.png', `see ${file}`]) assert.equal(append(text), '', text);
	for (const text of ['use data.png', 'old/a.png', 'a.png.bak', 'my-a.png', 'a.pngx', 'ça.png', 'nothing']) assert.equal(append(text), added, text);
	assert.equal(append('see shots/my-a (1).png', 'shots\\my-a (1).png'), '');
	assert.equal(append('see my shots/a.png', 'my\\ shots/a.png'), '');
});

test('a clipboard image larger than 1 MB is saved on Linux', { skip: process.platform === 'win32' }, t => {
	const dir = folder(t), bin = path.join(dir, 'bin'), PATH = process.env.PATH;
	fs.mkdirSync(bin);
	fs.writeFileSync(path.join(bin, 'wl-paste'), `#!${process.execPath}\nprocess.stdout.write(Buffer.alloc(3 * 1024 * 1024, 7));`, { mode: 0o755 });
	process.env.PATH = bin;
	t.after(() => { process.env.PATH = PATH; });
	assert.equal(fs.statSync(saveClipboardImage(dir, { platform: 'linux' })).size, 3 * 1024 * 1024);
});
