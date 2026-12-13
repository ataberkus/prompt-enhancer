import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hookRequest, transcriptMessages } from '../codex/index.mjs';

test('Codex recognizes explicit video triggers and excludes them from future context', () => {
	const triggers = ['::ev', '$enhance-video', '$prompt-enhancer:enhance-video', '/enhance-video'];
	const prompts = triggers.map(s => s + ' title sequence');
	for (const prompt of prompts) {
		assert.deepEqual(hookRequest({ hook_event_name: 'UserPromptSubmit', prompt }), { mode: 'video', draft: 'title sequence' });
	}
	assert.equal(hookRequest({ prompt: '$enhance-videos title sequence' }), null);
	const jsonl = [...prompts, 'Make it silent'].map(message =>
		JSON.stringify({ type: 'event_msg', payload: { type: 'user_message', message } })).join('\n');
	assert.deepEqual(transcriptMessages(jsonl), [{ role: 'user', text: 'Make it silent' }]);
});
