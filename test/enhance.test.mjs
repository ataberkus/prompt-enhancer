import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	CHECK_ENV, antigravityArgs, antigravityInput, branchMessages, checkOptions, claudeArgs, cleanEnhanced,
	codexArgs, enhanceInput, modes, ompArgs, parseDraft, parseSlashCommand,
} from '../core/enhance.mjs';

const NO_TESTS = /no new tests unless the draft asks for them, regression tests included/;
const NO_SMOKE = /no smoke runs unless the draft asks for one/;
const ADD_TESTS = /the agent adds tests for the new behaviour, and a regression test for a bug fix/;
const SMOKE = /the agent may run the app once/;
const sharedSettings = [{}, { tests: true }, { smoke: true }, { tests: true, smoke: true }];

const expectedModes = {
	full: ['::e', 'alt+e', 9, 240],
	fast: ['::ef', 'alt+shift+e', 6, 240],
	max: ['::em', 'alt+shift+m', 12, 480],
	video: ['::ev', 'alt+shift+v', 12, 480],
	design: ['::ed', 'alt+shift+d', 12, 480],
	game: ['::eg', 'alt+shift+g', 12, 480],
	polish: ['::ep', 'alt+shift+p', 12, 480],
	'3d': ['::e3', 'alt+shift+3', 12, 480],
};

test('every mode has a distinct shortcut, a complete trigger and the advertised CLI budgets', () => {
	assert.deepEqual(Object.keys(modes), Object.keys(expectedModes));
	const draft = 'Sadece bu bölümü düzenle.\n[Image #1]';
	for (const [mode, [marker, key, lookups, seconds]] of Object.entries(expectedModes)) {
		const command = 'enhance-' + mode;
		const m = modes[mode];
		assert.deepEqual([m.marker, m.key, m.command, m.lookups, m.seconds], [marker, key, command, lookups, seconds], mode);
		assert.deepEqual(parseDraft(' ' + marker + '\n' + draft), { mode, draft });
		assert.deepEqual(parseDraft(marker), { mode, draft: '' });
		assert.deepEqual(parseSlashCommand('/' + command + ' ' + draft), { mode, draft });
		assert.equal(parseDraft(marker + 'x ' + draft), null);
		assert.equal(parseDraft('text ' + marker), null);
		assert.equal(parseSlashCommand('/' + command + '-extra'), null);
		assert.ok(ompArgs({ mode }).includes(`--max-time=${seconds}`), mode);
		const args = antigravityArgs({ mode });
		assert.equal(args[args.indexOf('--print-timeout') + 1], `${seconds}s`, mode);
		assert.match(m.prompt({}), new RegExp(`at most ${lookups} tool calls`), mode);
	}
	assert.equal(new Set(Object.values(modes).map(m => m.key)).size, Object.keys(modes).length);
});

// Every placeholder is filled, whatever the settings; a {{name}} without a part would reach the model as is.
test('mode prompts: no placeholder is left in any mode with any settings', () => {
	for (const [id, m] of Object.entries(modes)) {
		for (const opts of sharedSettings) {
			for (const videoReview of [false, true]) {
				const settings = { ...opts, videoReview };
				assert.doesNotMatch(m.prompt(settings), /\{\{|\}\}/, `${id} ${JSON.stringify(settings)}`);
			}
		}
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

test('checkOptions parses independent test, smoke and video review flags', () => {
	assert.deepEqual(CHECK_ENV, {
		tests: 'PROMPT_ENHANCER_TESTS', smoke: 'PROMPT_ENHANCER_SMOKE', videoReview: 'PROMPT_ENHANCER_VIDEO_REVIEW',
	});
	const off = { tests: false, smoke: false, videoReview: false };
	assert.deepEqual(checkOptions({}), off);
	for (const [key, name] of Object.entries(CHECK_ENV)) {
		for (const v of ['1', 'true', 'YES', ' on ']) assert.deepEqual(checkOptions({ [name]: v }), { ...off, [key]: true });
		for (const v of ['0', 'false', 'no', 'off', '', 'unknown']) assert.deepEqual(checkOptions({ [name]: v }), off);
	}
});

test('staged video previews do not enable app smoke runs, add tests or change other modes', () => {
	for (const opts of sharedSettings) {
		const enabled = { ...opts, videoReview: true };
		const video = modes.video.prompt(enabled);
		assert.match(video, /low-resolution/i);
		assert.match(video, opts.smoke ? SMOKE : NO_SMOKE);
		assert.match(video, opts.tests ? ADD_TESTS : NO_TESTS);
		assert.doesNotMatch(modes.video.prompt(opts), /low-resolution/i);
		for (const [id, mode] of Object.entries(modes)) {
			if (id !== 'video') assert.equal(mode.prompt(enabled), mode.prompt(opts), id);
		}
	}
});

function enginePrompts(mode, checks) {
	const request = { mode, checks, lookups: 'counter' };
	const claude = claudeArgs(request);
	const codex = codexArgs(request).find(arg => arg.startsWith('developer_instructions='));
	return {
		omp: ompArgs(request).find(arg => arg.startsWith('--system-prompt=')),
		claude: claude[claude.indexOf('--system-prompt') + 1],
		codex: JSON.parse(codex.slice('developer_instructions='.length)),
		antigravity: JSON.parse(antigravityInput('<draft>Bir taslak.</draft>', [], mode, checks)).message.content,
	};
}

test('all engine payloads include the selected design review policy without video instructions', () => {
	for (const smoke of [false, true]) {
		const checks = checkOptions({ PROMPT_ENHANCER_SMOKE: String(smoke), PROMPT_ENHANCER_VIDEO_REVIEW: 'yes' });
		for (const [engine, prompt] of Object.entries(enginePrompts('design', checks))) {
			assert.match(prompt, /visual hierarchy/i, engine);
			assert.match(prompt, /responsive composition/i, engine);
			assert.equal(prompt.includes('static layout and style checks'), !smoke, engine);
			assert.equal(prompt.includes('single permitted smoke run'), smoke, engine);
			assert.doesNotMatch(prompt, /low-resolution|storyboard/i, engine);
		}
	}
});

test('all engine payloads include the selected video review policy and keep visual direction', () => {
	for (const value of ['off', 'yes']) {
		const checks = checkOptions({ PROMPT_ENHANCER_VIDEO_REVIEW: value });
		for (const [engine, prompt] of Object.entries(enginePrompts('video', checks))) {
			assert.equal(/low-resolution/i.test(prompt), value === 'yes', engine);
			assert.doesNotMatch(prompt, /foley|procedural synthesis|sound sync/i, engine);
			for (const subject of [/storyboard/i, /visual identity/i, /simulation/i, /weakest beat/i, /source-only/i]) {
				assert.match(prompt, subject, `${engine} missing ${subject}`);
			}
		}
	}
});

test('game briefs cover decisions, controls, feedback and fair retries across all four engines', () => {
	for (const smoke of [false, true]) {
		const checks = { smoke, videoReview: true };
		for (const [engine, prompt] of Object.entries(enginePrompts('game', checks))) {
			for (const topic of [
				/core loop/i, /game feel/i, /controls/i, /success.*refusal.*expiry/i,
				/fair miss.*risk.*respond/i, /retry/i,
			]) {
				assert.match(prompt, topic, `${engine} missing ${topic}`);
			}
			assert.equal(prompt.includes('single permitted playtest'), smoke, engine);
			assert.equal(prompt.includes('trace the rules statically'), !smoke, engine);
			assert.doesNotMatch(prompt, /low-resolution|## Product scope|## Art direction and visual hierarchy/i, engine);
		}
	}
});

test('polish requires evidence, preservation and an observable improvement in every engine', () => {
	for (const smoke of [false, true]) {
		for (const [engine, prompt] of Object.entries(enginePrompts('polish', { smoke, videoReview: true }))) {
			for (const topic of [/baseline/i, /preserve/i, /before and after/i, /no new features/i, /stop when/i]) {
				assert.match(prompt, topic, engine);
			}
			assert.equal(prompt.includes('single permitted comparison run'), smoke, engine);
			assert.equal(prompt.includes('compare statically'), !smoke, engine);
			assert.doesNotMatch(prompt, /## Product scope|## Core loop|## Art direction and visual hierarchy|low-resolution/i, engine);
		}
	}
});

test('3D accepts its exact numeric trigger and rejects unrelated numeric prefixes', () => {
	assert.deepEqual(parseDraft(' ::e3\nKupa modeli yap.'), { mode: '3d', draft: 'Kupa modeli yap.' });
	for (const token of ['::3', '::e33', '::e3:', '::e0', '::e30', '::eg3', '::ed2', '::e3d']) {
		assert.equal(parseDraft(token + ' draft'), null, token);
	}
});

test('3D distinguishes geometry, materials and delivery from a film or viewer request', () => {
	for (const smoke of [false, true]) {
		for (const [engine, prompt] of Object.entries(enginePrompts('3d', { smoke, videoReview: true }))) {
			for (const topic of [/silhouette/i, /geometry/i, /materials/i, /lighting/i, /camera/i, /scale/i, /parallax/i, /source-only/i, /export/i]) {
				assert.match(prompt, topic, engine);
			}
			assert.equal(prompt.includes('single permitted viewer run'), smoke, engine);
			assert.equal(prompt.includes('static scene checks'), !smoke, engine);
			assert.doesNotMatch(prompt, /low-resolution|## Time and motion|## Core loop|## Product scope/i, engine);
		}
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
	for (const [id, mode] of Object.entries(modes)) {
		if (id !== 'video') assert.doesNotMatch(mode.prompt({}), /signature moment/i);
	}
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

test('design preserves references and requires a complete leading trigger', () => {
	const draft = 'Yalnızca ödeme ekranı.\n[Image #1]';
	const expected = { mode: 'design', draft };
	assert.deepEqual(parseDraft(' ::ed\n' + draft + ' '), expected);
	assert.deepEqual(parseDraft('::ed'), { mode: 'design', draft: '' });
	assert.deepEqual(parseSlashCommand('/prompt-enhancer:enhance-design ' + draft), expected);
	assert.deepEqual(parseSlashCommand('/enhance-design'), { mode: 'design', draft: '' });
	for (const s of ['::edit now', '::edx', 'try ::ed', '::ed:']) assert.equal(parseDraft(s), null);
	for (const s of ['/enhance-designer', '/enhance-design-extra', '$enhance-design']) assert.equal(parseSlashCommand(s), null);
});

test('design gives visual direction and limits UI inspection to the selected smoke policy', () => {
	for (const opts of sharedSettings) {
		const brief = modes.design.prompt(opts);
		assert.match(brief, /visual hierarchy/i);
		assert.match(brief, /typography/i);
		assert.match(brief, /reduced motion/i);
		assert.match(brief, /<keep-draft\/>/);
		assert.match(brief, /<append-to-draft\/>/);
		assert.doesNotMatch(brief, /## Product scope|leave design, architecture|## Find the counterexample|one to three sentences total|final render/);
		assert.equal(/single permitted smoke run/i.test(brief), !!opts.smoke);
	}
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
