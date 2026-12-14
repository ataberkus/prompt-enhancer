import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import promptEnhancer, { chipIcons, draftAttachments, enhancerImages, keepAttachments, refersToImages } from '../omp/index.mjs';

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

test('omp exposes video and design shortcuts and commands', t => {
	const shortcuts = new Map(), commands = new Map();
	promptEnhancer({
		setLabel() {},
		on(event, handler) { if (event === 'session_shutdown') t.after(handler); },
		registerShortcut(key, options) { shortcuts.set(key, options); },
		registerCommand(name, options) { commands.set(name, options); },
	});
	assert.equal(typeof shortcuts.get('alt+shift+v')?.handler, 'function');
	assert.equal(typeof commands.get('enhance-video')?.handler, 'function');
	assert.equal(typeof shortcuts.get('alt+shift+d')?.handler, 'function');
	assert.equal(typeof commands.get('enhance-design')?.handler, 'function');
});
