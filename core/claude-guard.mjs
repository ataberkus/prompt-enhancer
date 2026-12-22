// PreToolUse hook for the `claude -p` engine: the Claude Code counterpart of guard.mjs, same rules (guard-rules.mjs). Read,
// Grep and Glob only, inside the repository, no .env files, at most `limit` lookups (9 by default). argv[2] is the file that
// counts this run's lookups, argv[3] the limit.
// Every call gets an explicit allow or deny, and anything unexpected denies.
import fs from 'node:fs';
import path from 'node:path';
import { isEntry } from './entry.mjs';
import { ENV_FILE, EXCLUDE_ENV, LIMIT_USED, namesEnv, real, refusePath, splitGlobs } from './guard-rules.mjs';

const ALLOWED = new Set(['Read', 'Grep', 'Glob']);

// Why a lookup is refused, or '' when it may run. `root` is the repository's real path.
export function refuse(tool, input, root) {
	if (!ALLOWED.has(tool)) return `Enhance guard: ${tool} is not available here.`;
	for (const p of [input.file_path, input.path, tool === 'Glob' ? input.pattern : null]) {
		const why = typeof p === 'string' ? refusePath(p, root, root) : '';
		if (why) return why;
	}
	return tool === 'Grep' && input.glob && splitGlobs(input.glob).some(namesEnv) ? ENV_FILE : '';
}

// Claude's Grep searches hidden files, so a repository's .env is read unless git ignores it, and a glob such as `*` brings
// back an ignored one. Every Grep therefore runs with .env files excluded.
export function revise(tool, input) {
	return tool === 'Grep' ? { ...input, glob: [...splitGlobs(input.glob ?? ''), ...EXCLUDE_ENV].join(' ') } : undefined;
}

// Counts the call in `counter` (one byte per lookup) and returns the PreToolUse decision.
export function decide(hookInput, counter, limit = 9) {
	let why, updatedInput;
	try {
		fs.appendFileSync(counter, '.');
		const input = hookInput.tool_input || {};
		why = fs.statSync(counter).size > limit ? LIMIT_USED : refuse(hookInput.tool_name, input, real(path.resolve(hookInput.cwd || process.cwd())));
		if (!why) updatedInput = revise(hookInput.tool_name, input);
	} catch (e) {
		why = `Enhance guard: ${e.message}`;
	}
	return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: why ? 'deny' : 'allow', permissionDecisionReason: why || 'Enhance guard: lookup allowed.', ...(updatedInput ? { updatedInput } : {}) } };
}

if (isEntry(import.meta.url)) {
	let raw = '';
	for await (const chunk of process.stdin) raw += chunk;
	let input = null;
	try { input = JSON.parse(raw); } catch {}
	process.stdout.write(JSON.stringify(input ? decide(input, process.argv[2], Number(process.argv[3]) || undefined) : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'Enhance guard: unreadable hook input.' } }));
}
