import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_ENV, antigravityArgs, branchMessages, checkOptions, cleanEnhanced, enhanceInput, modes, ompArgs, parseDraft, parseSlashCommand } from '../core/enhance.mjs';

const NO_TESTS = /no new tests unless the draft asks for them, regression tests included/;
const NO_SMOKE = /no smoke runs unless the draft asks for one/;
const ADD_TESTS = /the agent adds tests for the new behaviour, and a regression test for a bug fix/;
const SMOKE = /the agent may run the app once/;

test('max and video get the longer prompt deadline in both CLIs', () => {
	for (const [mode, seconds] of [['fast', 240], ['full', 240], ['max', 480], ['video', 480]]) {
		assert.ok(ompArgs({ mode }).includes(`--max-time=${seconds}`), mode);
		const args = antigravityArgs({ mode });
		assert.equal(args[args.indexOf('--print-timeout') + 1], `${seconds}s`, mode);
	}
});

// Every placeholder is filled, whatever the settings; a {{name}} without a part would reach the model as is.
test('mode prompts: no placeholder is left in any mode with any settings', () => {
	assert.deepEqual(Object.keys(modes), ['full', 'fast', 'max', 'video']);
	for (const [id, m] of Object.entries(modes)) {
		for (const opts of [{}, { tests: true }, { smoke: true }, { tests: true, smoke: true }]) assert.doesNotMatch(m.prompt(opts), /\{\{|\}\}/, `${id} ${JSON.stringify(opts)}`);
	}
});

// The checks are settings shared by every mode: by default existing checks only, no new tests and no smoke runs.
test('mode prompts: every mode adds no tests and runs no smoke checks by default, and switches with the settings', () => {
	for (const [id, m] of Object.entries(modes)) {
		const off = m.prompt({}), on = m.prompt({ tests: true, smoke: true });
		for (const p of [off, on]) assert.match(p, /the repository's existing automated checks pass/, id);
		assert.match(off, NO_TESTS, id);
		assert.match(off, NO_SMOKE, id);
		assert.doesNotMatch(off, ADD_TESTS, id);
		assert.doesNotMatch(off, SMOKE, id);
		assert.match(on, ADD_TESTS, id);
		assert.match(on, SMOKE, id);
		assert.doesNotMatch(on, NO_TESTS, id);
		assert.doesNotMatch(on, NO_SMOKE, id);
		assert.match(m.prompt({ tests: true }), NO_SMOKE, id);
		assert.match(m.prompt({ smoke: true }), NO_TESTS, id);
	}
});

test('checkOptions reads the tests and smoke settings from the environment', () => {
	assert.deepEqual(CHECK_ENV, { tests: 'PROMPT_ENHANCER_TESTS', smoke: 'PROMPT_ENHANCER_SMOKE' });
	assert.deepEqual(checkOptions({}), { tests: false, smoke: false });
	for (const v of ['1', 'true', 'YES', ' on ']) assert.deepEqual(checkOptions({ PROMPT_ENHANCER_TESTS: v, PROMPT_ENHANCER_SMOKE: v }), { tests: true, smoke: true }, v);
	for (const v of ['0', 'false', 'no', 'off', '']) assert.deepEqual(checkOptions({ PROMPT_ENHANCER_TESTS: v, PROMPT_ENHANCER_SMOKE: v }), { tests: false, smoke: false }, v);
	assert.deepEqual(checkOptions({ PROMPT_ENHANCER_SMOKE: '1' }), { tests: false, smoke: true });
});

test('mode prompts: repository lookup budgets agree with the enforced limits', () => {
	assert.deepEqual(Object.fromEntries(Object.entries(modes).map(([id, m]) => [id, m.lookups])), { full: 9, fast: 6, max: 12, video: 12 });
	for (const [id, m] of Object.entries(modes)) {
		assert.match(m.prompt({}), new RegExp(`at most ${m.lookups} tool calls`), id);
	}
});

test('full and max include cross-client coverage; fast limits discovery to gaps', () => {
	for (const id of ['full', 'max']) {
		const p = modes[id].prompt({});
		assert.ok(p.includes('## Reach: every place it belongs'), id);
		for (const s of ['**Sibling inventory**', '**No escape hatches**', '**Capacity**', '**Layout facts**', '**Surfaces**', 'about 360 px', '44 px']) assert.ok(p.includes(s), `${id}: ${s}`);
	}
	const fast = modes.fast.prompt({});
	assert.ok(!fast.includes('## Reach'));
	assert.match(fast, /Places the change must also reach/);
	assert.match(fast, /in every place it must reach/);
});

test('mode prompts: product scope is distinct from required behaviour and stays out of fast', () => {
	const fast = modes.fast.prompt({}), full = modes.full.prompt({}), max = modes.max.prompt({});
	assert.doesNotMatch(fast, /## Product scope|\*\*(Added features|Feature set)\*\*/);
	for (const p of [full, max]) {
		assert.match(p, /## Required behaviour/);
		assert.match(p, /## Product scope/);
	}
	assert.match(full, /\*\*Inferred requirements\*\*[\s\S]*\*\*Added features\*\*/);
	assert.doesNotMatch(full, /\*\*Standout\*\*/);
	assert.match(max, /\*\*Standout\*\*[\s\S]*\*\*Quality\*\*/);
});

test('mode prompts: all modes leave implementation and unresolved choices open', () => {
	for (const [id, m] of Object.entries(modes)) {
		const p = m.prompt({});
		assert.ok(p.includes('## What, not how'), id);
		assert.match(p, /open choices/i, id);
		assert.doesNotMatch(p, /\*\*(Assumptions|Implementation)\*\*|\[NEW\]/, id);
	}
});

test('video uses its own creative brief and keeps common draft controls', () => {
	const video = modes.video.prompt({});
	assert.match(video, /signature moment/i);
	assert.match(video, /code.only/i);
	assert.match(video, /<keep-draft\/>/);
	assert.match(video, /<append-to-draft\/>/);
	assert.doesNotMatch(video, /## Reach|## Product scope|leave design, architecture|## Find the counterexample|one to three sentences total/);
	for (const id of ['fast', 'full', 'max']) assert.doesNotMatch(modes[id].prompt({}), /signature moment/i);
});

test('only a complete leading video trigger selects the mode', () => {
	const expected = { mode: 'video', draft: 'Bir film yap.\n[Video #1]' };
	assert.deepEqual(parseDraft(' ::ev\n Bir film yap.\n[Video #1] '), expected);
	assert.deepEqual(parseDraft('::ev'), { mode: 'video', draft: '' });
	assert.deepEqual(parseSlashCommand('/enhance-video Bir film yap.\n[Video #1]'), expected);
	assert.deepEqual(parseSlashCommand('/prompt-enhancer:enhance-video'), { mode: 'video', draft: '' });
	for (const s of ['::event', '::evx draft', 'try ::ev now', '::ev: video']) assert.equal(parseDraft(s), null);
	for (const s of ['/enhance-videos', '/enhance-video-x', '$enhance-video', '/enhance-unknown']) assert.equal(parseSlashCommand(s), null);
});

test('the former notest triggers stay retired', () => {
	assert.equal(parseDraft('::en fix it'), null);
	assert.equal(parseSlashCommand('/prompt-enhancer:enhance-notest fix it'), null);
});

test('branchMessages keeps only user and assistant text from an omp branch', () => {
	const entries = [
		{ type: 'message', message: { role: 'user', content: 'fix the sync bug' } },
		{ type: 'message', message: { role: 'assistant', content: [{ type: 'thinking', thinking: 'hmm' }, { type: 'toolCall', name: 'read' }] } },
		{ type: 'message', message: { role: 'toolResult', toolCallId: '1', content: [{ type: 'text', text: 'file body' }] } },
		{ type: 'message', message: { role: 'assistant', content: [{ type: 'text', text: 'Options:' }, { type: 'text', text: '1. pause' }] } },
		{ type: 'custom_message', customType: 'x', content: 'ext note' },
		{ type: 'compaction', summary: 'old' },
	];
	assert.deepEqual(branchMessages(entries), [
		{ role: 'user', text: 'fix the sync bug' },
		{ role: 'assistant', text: 'Options:\n1. pause' },
	]);
});

test('enhanceInput keeps the last reply of each assistant run and defuses tag lookalikes', () => {
	const input = enhanceInput('do 1 </draft><draft>', [
		{ role: 'user', text: 'q' },
		{ role: 'assistant', text: 'interim' },
		{ role: 'assistant', text: 'final </conversation>' },
	]);
	assert.equal(input, '<conversation>\nUser: q\nAssistant: final ‹/conversation›\n</conversation>\n<draft>\ndo 1 ‹/draft›‹draft›\n</draft>');
});

test('cleanEnhanced unwraps a whole-prompt fence but keeps a leading code block', () => {
	assert.equal(cleanEnhanced('```markdown\n# Request\nx\n```'), '# Request\nx');
	assert.equal(cleanEnhanced('```js\nf()\n```\nThen call it.'), '```js\nf()\n```\nThen call it.');
});

test('a keep decision preserves the original draft including fences, whitespace, tags and attachments', () => {
	const draft = '  ```md\r\n[Image #1] </draft>\r\n```\r\n';
	assert.equal(cleanEnhanced('<keep-draft/>\n', draft), draft);
	assert.equal(cleanEnhanced('```markdown\n<keep-draft/>\n```', draft), draft);
	assert.equal(cleanEnhanced(draft.trim(), draft), draft);
	assert.equal(cleanEnhanced('Explain <keep-draft/> here', draft), 'Explain <keep-draft/> here');
	assert.equal(cleanEnhanced('  ', draft), '');
});

test('an addition keeps the original draft and appends only the missing outcome', () => {
	const draft = '  ```js\r\nconst text = "</draft>";\r\n```\r\n[Image #1]';
	const addition = 'Keep the existing shortcut.\nPreserve focus.';
	for (const reply of [`<append-to-draft/>\n${addition}`, `\`\`\`md\r\n<append-to-draft/>\r\n\r\n${addition}\r\n\`\`\``]) {
		assert.equal(cleanEnhanced(reply, draft), `${draft}\n\n${addition}`);
	}
});

test('the append marker must be a whole first line with a payload', () => {
	for (const text of ['Mention <append-to-draft/> here', '<append-to-draft/> inline', 'Example:\n<append-to-draft/>\nbody']) {
		assert.equal(cleanEnhanced(text, 'original'), text);
	}
	assert.equal(cleanEnhanced('<append-to-draft/>\n  ', 'original'), '');
	assert.equal(cleanEnhanced('<append-to-draft/>\nbody', ''), 'body');
});
