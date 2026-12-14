import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modes } from '../core/enhance.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('each mode has explicit Claude, Codex and Antigravity CLI entries with the correct marker', () => {
	for (const { command, marker } of Object.values(modes)) {
		const claude = read(`claude/commands/${command}.md`);
		assert.match(claude, /^disable-model-invocation: true$/m);
		assert.ok(claude.includes('/' + command) && claude.includes('same as ' + marker + ')'), command);
		for (const root of ['skills', 'codex/skills']) {
			const skill = read(`${root}/${command}/SKILL.md`);
			assert.ok(skill.includes(`name: ${command}\n`) && skill.includes('same as ' + marker + ')'), command);
		}
		const yaml = read(`codex/skills/${command}/agents/openai.yaml`);
		assert.ok(yaml.includes(`default_prompt: "$${command} "`), command);
		assert.match(yaml, /allow_implicit_invocation: false/);
	}
});
