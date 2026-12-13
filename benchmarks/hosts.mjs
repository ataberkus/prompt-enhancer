// Compare the prompts sent by this checkout with the frozen benchmark candidate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { antigravityInput, claudeArgs, codexArgs, modes, ompArgs } from '../core/enhance.mjs';

const file = process.argv[2];
if (!file) throw Error('Usage: node benchmarks/hosts.mjs <unpacked>/projects/v4.json');
const snapshot = JSON.parse(readFileSync(file, 'utf8'));
let checked = 0;
for (const [mode, definition] of Object.entries(modes)) {
	assert.equal(definition.prompt({}), snapshot[mode], `${mode} changed since f9029de`);
	for (const tests of [false, true]) {
		for (const smoke of [false, true]) {
			const checks = { tests, smoke };
			const expected = definition.prompt(checks).trimEnd();
			const claude = claudeArgs({ mode, checks, lookups: 'counter' });
			const omp = ompArgs({ mode, checks }).find((a) => a.startsWith('--system-prompt='));
			const codex = codexArgs({ mode, checks }).find((a) => a.startsWith('developer_instructions='));
			const { message } = JSON.parse(antigravityInput('hello', [], mode, checks));
			const prompts = {
				omp: omp.slice('--system-prompt='.length),
				claude: claude[claude.indexOf('--system-prompt') + 1],
				codex: JSON.parse(codex.slice('developer_instructions='.length)),
				antigravity: message.content.split('</instructions>')[0].slice('<instructions>\n'.length),
			};
			for (const [engine, text] of Object.entries(prompts)) {
				assert.equal(text.trimEnd(), expected, `${engine} ${mode} tests=${tests} smoke=${smoke}`);
				assert.ok(text.includes('<append-to-draft/>') && text.includes('<keep-draft/>'));
				assert.doesNotMatch(text, /\{\{[a-z]+\}\}/);
				checked++;
			}
		}
	}
}
assert.equal(checked, 48);
console.log(`${checked} prompt configurations matched; default prompts match the recorded v4 templates.`);
