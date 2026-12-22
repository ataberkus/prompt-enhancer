import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { runEnhance } from '../core/enhance.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-run-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

// Stand-ins for an engine's CLI: each prints its JSON events, then behaves the way its name says.
const EVENTS = {
	claude: [{ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'a' } }] } }, { type: 'result', subtype: 'success', is_error: false, result: 'Answer' }],
	antigravity: [{ event: 'result', result: { status: 'SUCCESS', response: 'Answer' } }],
	codex: [{ type: 'turn.started' }, { type: 'item.completed', item: { type: 'agent_message', text: 'Answer' } }, { type: 'turn.completed' }],
	omp: [{ type: 'agent_start' }, { type: 'tool_execution_start', toolName: 'read', args: { path: 'a' } }, { type: 'message_end', message: { role: 'assistant', content: 'Answer' } }, { type: 'agent_end', messages: [{ role: 'assistant', stopReason: 'stop' }] }],
};
const say = events => events.map(e => `console.log(${JSON.stringify(JSON.stringify(e))});`).join('');
const PID = "require('node:fs').writeFileSync(__filename + '.pid', String(process.pid));";
const LINGER = "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);";
let n = 0;
function cli(body) {
	const file = path.join(dir, `cli${n++}.cjs`);
	fs.writeFileSync(file, `#!${process.execPath}\n${PID}${body}`, { mode: 0o755 });
	return file;
}
const alive = file => { try { process.kill(Number(fs.readFileSync(file + '.pid', 'utf8')), 0); return true; } catch { return false; } };
const run = (engine, bin, options = {}) => runEnhance({ draft: 'draft', cwd: dir, engine, bin, ...options });
const timed = async p => { const t = Date.now(), [r] = await Promise.allSettled([p]); return { ms: Date.now() - t, value: r.value, error: r.reason }; };
const posix = { skip: process.platform === 'win32' && 'the stand-ins are started by their #! line', timeout: 20_000 };

test('a run ends for its caller whatever its process does', { ...posix, concurrency: true }, async t => {
	await Promise.all([
		...['claude', 'antigravity', 'codex'].map(engine => t.test(`${engine}: a process that lingers after its last event gives its answer`, async () => {
			const bin = cli(say(EVENTS[engine]) + LINGER), r = await timed(run(engine, bin));
			assert.equal(r.value, 'Answer');
			assert.ok(r.ms < 6000, `${r.ms} ms`);
			await sleep(3500);
			assert.equal(alive(bin), false);
		})),
		t.test('claude: a refusal is reported without waiting for the process', async () => {
			const r = await timed(run('claude', cli(say([{ type: 'result', subtype: 'error', is_error: true, result: 'Forbidden', api_error_status: 403 }]) + LINGER)));
			assert.equal(r.error.message, 'Forbidden');
			assert.equal(r.error.api.status, 403);
			assert.ok(r.ms < 6000, `${r.ms} ms`);
		}),
		t.test('cancelling settles at once and a process that ignores SIGTERM is killed', async () => {
			const bin = cli(LINGER + say(EVENTS.claude.slice(0, 1))), stop = new AbortController();
			let at;
			const r = await timed(run('claude', bin, { signal: stop.signal, onStep: () => { at = Date.now(); stop.abort(); } }));
			assert.equal(r.error.name, 'AbortError');
			assert.ok(Date.now() - at < 1000);
			assert.equal(alive(bin), true);
			await sleep(4000);
			assert.equal(alive(bin), false);
		}),
		t.test('a background process that keeps the pipes open does not hold back the answer or a cancel', async () => {
			const child = "require('node:child_process').spawn('sleep', ['8'], { stdio: 'inherit' }).unref();";
			const r = await timed(run('omp', cli(child + say(EVENTS.omp) + 'process.exitCode = 0;')));
			assert.equal(r.value, 'Answer');
			assert.ok(r.ms < 6000, `${r.ms} ms`);
			const stop = new AbortController();
			const c = await timed(run('omp', cli(child + say(EVENTS.omp.slice(0, 2)) + 'setInterval(() => {}, 1000);'), { signal: stop.signal, onStep: () => stop.abort() }));
			assert.equal(c.error.name, 'AbortError');
			assert.ok(c.ms < 6000, `${c.ms} ms`);
		}),
		t.test('an already aborted signal never waits', async () => {
			assert.equal((await timed(run('claude', cli(LINGER), { signal: AbortSignal.abort() }))).error.name, 'AbortError');
		}),
	]);
});

test('at the time limit a whole answer is kept and an unfinished one is not', posix, async t => {
	// The limit's own timer is held back and fired once the stand-in has said everything.
	const real = globalThis.setTimeout;
	let expire;
	globalThis.setTimeout = (fn, ms, ...args) => ms === 270_000 ? (expire = fn, real(() => {}, 0)) : real(fn, ms, ...args);
	t.after(() => { globalThis.setTimeout = real; });
	const last = "console.log(JSON.stringify({ type: 'tool_execution_start', toolName: 'last', args: {} })); setInterval(() => {}, 1000);";
	for (const [events, want] of [[EVENTS.omp, 'Answer'], [EVENTS.omp.slice(0, 3), undefined], [[...EVENTS.omp, { type: 'agent_start' }], undefined]]) {
		const { value, error } = await timed(run('omp', cli(say(events) + last), { onStep: s => { if (s === 'last') expire(); } }));
		assert.equal(value, want);
		if (!want) assert.equal(error.message, 'Enhance timed out.');
	}
});

test('a user\'s ripgrep config does not reach the engines', posix, async () => {
	const bin = cli("console.log(JSON.stringify({ type: 'result', subtype: 'success', result: JSON.stringify(process.env.RIPGREP_CONFIG_PATH) }));");
	assert.equal(await run('claude', bin, { env: { RIPGREP_CONFIG_PATH: '/home/me/.ripgreprc' } }), '""');
});
