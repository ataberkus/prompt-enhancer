import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_ENV, branchMessages, checkOptions, cleanEnhanced, enhanceInput, modes, parseDraft, parseSlashCommand } from '../core/enhance.mjs';

const NO_TESTS = /no new tests unless the draft asks for them, regression tests included/;
const NO_SMOKE = /no smoke runs unless the draft asks for one/;
const ADD_TESTS = /the agent adds tests for the new behaviour, and a regression test for a bug fix/;
const SMOKE = /the agent may run the app once/;

// Every placeholder is filled, whatever the settings; a {{name}} without a part would reach the model as is.
test('mode prompts: no placeholder is left in any mode with any settings', () => {
	assert.deepEqual(Object.keys(modes), ['full', 'fast', 'max']);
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

// fast ⊂ full ⊂ max: each prompt says where it stands on the ladder, and the larger modes get more lookups.
test('mode prompts: the modes are a ladder with growing lookup limits', () => {
	assert.deepEqual(Object.fromEntries(Object.entries(modes).map(([id, m]) => [id, m.lookups])), { full: 9, fast: 6, max: 12 });
	assert.match(modes.fast.prompt({}), /the first step of the ladder fast, full, max/);
	for (const id of ['full', 'max']) assert.match(modes[id].prompt({}), /The modes form a ladder, each holding everything of the one below it/, id);
	assert.match(modes.max.prompt({}), /Max is never narrower than full/);
});

// full and max share the Reach rules and list every place the change belongs as Surfaces; fast keeps the places in Notes.
test('mode prompts: full and max carry the Reach rules and a Surfaces section; fast names the places it must reach', () => {
	for (const id of ['full', 'max']) {
		const p = modes[id].prompt({});
		assert.ok(p.includes('## Reach: every place it belongs'), id);
		for (const s of ['**Sibling inventory**', '**No escape hatches**', '**Capacity**', '**Layout facts**', '2. **Surfaces**', 'about 360 px', '44 px']) assert.ok(p.includes(s), `${id}: ${s}`);
	}
	const fast = modes.fast.prompt({});
	assert.ok(!fast.includes('## Reach'));
	assert.match(fast, /Places the change must also reach/);
	assert.match(fast, /in every place it must reach/);
});

// full adds the features the best products of the kind have, as their own section between Inferred requirements and Assumptions.
test('mode prompts: full has Surfaces, Inferred requirements and Added features, numbered in order and covered by Done when', () => {
	const p = modes.full.prompt({}), at = s => p.indexOf(s);
	const order = ['1. **Request**', '2. **Surfaces**', '3. **Inferred requirements**', '4. **Added features**', '5. **Open choices**', '6. **Done when**'];
	for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) !== -1 && at(order[i - 1]) < at(order[i]), order[i]);
	assert.equal(p.match(/^\d\. \*\*/gm).length, 6);
	assert.match(p, /the Request works completely in every Surface, then every Inferred requirement and Added feature, with no/);
	assert.match(p, /use all six sections\./);
	assert.match(p, /not the symptom\. No Added features\./);
	assert.match(p, /explicit choices .* win/);
});

// max has two goals, complete and beyond the brief, and neither shortens the other.
test('mode prompts: max is complete everywhere plus the best-in-class feature set', () => {
	const max = modes.max.prompt({});
	assert.match(max, /Max has two goals, both required; neither replaces or shortens the other/);
	assert.ok(max.includes('1. **Complete**') && max.includes('2. **Beyond the brief**'));
	const at = s => max.indexOf(s);
	const order = ['1. **Request**', '2. **Surfaces**', '3. **Feature set**', '4. **Open choices**', '5. **Done when**'];
	for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) !== -1 && at(order[i - 1]) < at(order[i]), order[i]);
	for (const s of ['**Core**', '**Expected**', '**Standout**', '**Quality**', '**Later**']) assert.ok(max.includes(s), s);
	assert.ok(!max.includes('**Implementation**') && !max.includes('**Inferred requirements**'));
	assert.match(max, /a few features built well make a better product than many built thin/);
	assert.match(max, /Leave out what any strong engineer would add unprompted/);
	assert.match(max, /never how it works in detail or how to build it/);
	assert.match(max, /the placements the user did not think of/);
	assert.match(max, /explicit choices .* win over anything you add/);
});

// Every mode says what and where and leaves the how (steps, files, names, schemas) to the agent.
test('mode prompts: every mode gives what, not how', () => {
	for (const [id, m] of Object.entries(modes)) {
		const p = m.prompt({});
		assert.ok(p.includes('## What, not how'), id);
		assert.match(p, /Never write \*\*how\*\*: no implementation steps, build order, file-by-file plan/, id);
		assert.ok(!p.includes('**Assumptions**') && !p.includes('[NEW]'), id);
		assert.match(p, /\*\*Open choices\*\*/, id);
		assert.match(p, /The point of the rewritten prompt is to let the agent think/, id);
		assert.match(p, /starting with its first heading\. No preamble/, id);
		assert.match(p, /no line numbers/, id);
	}
});

// max and full (for a feature) ask for ambition written for the task, never a generic line; fast and fixes stay focused.
test('mode prompts: max and full add a task-specific ambition line, fast and fixes do not', () => {
	const max = modes.max.prompt({}), full = modes.full.prompt({}), fast = modes.fast.prompt({});
	for (const [id, p] of [['max', max], ['full', full]]) {
		assert.match(p, /of ambition, written for this task, never a generic "do your best"|of ambition written for this task, never a generic "do your best"/, id);
		assert.match(p, /bug fix or a question gets no ambition line|no ambition line: a fix stays focused/, id);
	}
	assert.match(max, /the Feature set is a floor, not a ceiling/);
	assert.match(max, /they are the floor: more in the same spirit is welcome within the user's choices/);
	assert.ok(!/ambition/.test(fast));
});

// Exactly three modes; the former notest names are gone.
test('there are three modes and no notest names', () => {
	assert.deepEqual(Object.keys(modes), ['full', 'fast', 'max']);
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
