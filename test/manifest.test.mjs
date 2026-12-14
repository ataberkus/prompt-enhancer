import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modes } from '../core/enhance.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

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

test('all installable plugins have the package version and list the registered commands', () => {
	const { version } = JSON.parse(read('package.json'));
	for (const file of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.antigravity-plugin/plugin.json', 'antigravity/package.json']) {
		const manifest = JSON.parse(read(file));
		assert.equal(manifest.version, version, file);
		for (const { marker, command, key, title } of Object.values(modes)) {
			if (manifest.contributes) {
				const { commands, keybindings } = manifest.contributes;
				const binding = keybindings.find(b => b.key === key);
				assert.ok(binding, key);
				assert.ok(commands.some(c => c.command === binding.command && c.title === 'Prompt Enhancer: ' + title), command);
				assert.ok(manifest.activationEvents.includes('onCommand:' + binding.command), command);
			} else {
				const sigil = file === '.codex-plugin/plugin.json' ? '$' : '/';
				assert.ok(manifest.description.includes(marker + ' (' + sigil + command + ')'), file + ' ' + command);
			}
		}
	}
});
