import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { modes } from '../core/enhance.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('each mode has explicit Claude, Codex and Antigravity CLI entries with the correct marker', () => {
	for (const { command, marker } of Object.values(modes)) {
		// skills/ serves Claude Code, Antigravity CLI and omp: only the user starts an enhance, never the model.
		for (const root of ['skills', 'codex/skills']) {
			const skill = read(`${root}/${command}/SKILL.md`);
			assert.ok(skill.includes(`name: ${command}\n`) && skill.includes('same as ' + marker + ')'), command);
			if (root === 'skills') assert.match(skill, /^argument-hint: .+\ndisable-model-invocation: true$/m);
		}
		const yaml = read(`codex/skills/${command}/agents/openai.yaml`);
		assert.ok(yaml.includes(`default_prompt: "$${command} "`), command);
		assert.match(yaml, /allow_implicit_invocation: false/);
	}
});

// Claude Code loads the root skills/ folder whatever the manifest says, so commands declared beside it would list each mode twice.
test('the Claude Code plugin offers each mode once', () => {
	assert.equal(JSON.parse(read('.claude-plugin/plugin.json')).commands, undefined);
	for (const dir of ['commands', 'claude/commands']) assert.equal(existsSync(new URL('../' + dir, import.meta.url)), false, dir);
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
