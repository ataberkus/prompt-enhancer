import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modes } from '../core/enhance.mjs';
import { emptyOutput, hookRequest, transcriptMessages } from '../codex/index.mjs';

for (const [mode, { marker }] of Object.entries(modes)) {
	test(`Codex recognizes explicit ${mode} triggers and excludes them from future context`, () => {
		const name = 'enhance-' + mode;
		const triggers = [marker, '$' + name, '$prompt-enhancer:' + name, '/' + name];
		const prompts = triggers.map(s => s + ' festival');
		for (const prompt of prompts) {
			assert.deepEqual(hookRequest({ hook_event_name: 'UserPromptSubmit', prompt }), { mode, draft: 'festival' });
		}
		assert.equal(hookRequest({ prompt: `$${name}s festival` }), null);
		assert.ok(emptyOutput(mode).reason.includes(`${marker} or $${name}`));
		const foreign = ['$other:' + name + ' test', '/other:' + name + ' test'];
		for (const prompt of foreign) assert.equal(hookRequest({ prompt }), null);
		const keep = [...foreign, 'Keep the logo'];
		const jsonl = [...prompts, ...keep].map(message =>
			JSON.stringify({ type: 'event_msg', payload: { type: 'user_message', message } })).join('\n');
		assert.deepEqual(transcriptMessages(jsonl), keep.map(text => ({ role: 'user', text })));
	});
}
