// PreToolUse hook for the `agy -p` engine: the Antigravity counterpart of guard.mjs and claude-guard.mjs, same rules
// (guard-rules.mjs).
// Read, grep and glob lookups only, inside the repository, no .env files, at most `limit` lookups (9 by default).
// argv[2] (or PROMPT_ENHANCER_GUARD_COUNTER) is the file that counts this run's lookups; argv[3] (or
// PROMPT_ENHANCER_LOOKUP_LIMIT) is the limit. When neither is set (a normal user session), outputs `{}` and exits 0.
import fs from 'node:fs';
import path from 'node:path';
import { isEntry } from './entry.mjs';
import { ENV_FILE, IGNORED, LIMIT_USED, reachesEnv, real, refusePath, splitGlobs } from './guard-rules.mjs';

const ALLOWED = new Set(['view_file', 'read_file', 'grep_search', 'find_by_name', 'read', 'grep', 'glob']);
const GLOB_TOOLS = new Set(['find_by_name', 'glob']);
const GREP_TOOLS = new Set(['grep_search', 'grep']);
const NARROW = 'Enhance guard: those globs also match .env files; narrow them by extension (`*.ts`) or pass the folder as the search path.';

// Why a lookup is refused, or '' when it may run. `root` is the repository's real path.
export function refuse(tool, input, root) {
	const name = String(tool || '').toLowerCase();
	if (!ALLOWED.has(name)) return `Enhance guard: ${tool || 'unknown'} is not available here.`;
	const a = input || {};
	const grep = GREP_TOOLS.has(name);
	if (grep && (a.gitignore === false || a.IncludeIgnored === true)) return IGNORED;
	const paths = [
		a.AbsolutePath, a.Path, a.SearchPath, a.SearchDirectory, a.Directory,
		a.file_path, a.path,
		GLOB_TOOLS.has(name) ? (a.Pattern ?? a.pattern) : null,
	];
	for (const p of paths) {
		const why = typeof p === 'string' ? refusePath(p, root, root) : '';
		if (why) return why;
	}
	// An include glob decides over ignore rules and hidden files, so one that matches .env opens it.
	const globs = grep ? [a.Includes, a.includes, a.glob].flat().filter(g => typeof g === 'string').flatMap(splitGlobs) : [];
	if (globs.length && reachesEnv(globs)) return globs.some(g => /env/i.test(g)) ? ENV_FILE : NARROW;
	return '';
}

// Counts the call in `counter` (one byte per lookup) and returns the Antigravity PreToolUse decision.
export function decide(hookInput, counter, limit = 9) {
	let why;
	try {
		fs.appendFileSync(counter, '.');
		const toolCall = hookInput?.toolCall || {};
		const name = toolCall.name ?? hookInput?.tool_name;
		const args = toolCall.args ?? hookInput?.tool_input ?? {};
		why = fs.statSync(counter).size > limit ? LIMIT_USED
			: refuse(name, args, real(path.resolve(hookInput?.cwd || process.cwd())));
	} catch (e) {
		why = `Enhance guard: ${e.message}`;
	}
	return { decision: why ? 'deny' : 'allow', reason: why || 'Enhance guard: lookup allowed.' };
}

if (isEntry(import.meta.url)) {
	const counter = process.argv[2] || process.env.PROMPT_ENHANCER_GUARD_COUNTER;
	const limit = Number(process.argv[3] || process.env.PROMPT_ENHANCER_LOOKUP_LIMIT) || undefined;
	if (!counter) {
		process.stdout.write('{}');
	} else {
		let raw = '';
		for await (const chunk of process.stdin) raw += chunk;
		let input = null;
		try { input = JSON.parse(raw); } catch {}
		process.stdout.write(JSON.stringify(input ? decide(input, counter, limit) : { decision: 'deny', reason: 'Enhance guard: unreadable hook input.' }));
	}
}
