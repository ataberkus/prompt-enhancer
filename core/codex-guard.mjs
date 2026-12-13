// PreToolUse hook for the `codex exec` engine: the Codex counterpart of guard.mjs, claude-guard.mjs and antigravity-guard.mjs,
// same rules. Codex looks things up through its shell tool (hook tool name `Bash`, a bash or PowerShell command line), so
// only plain read, search and list commands pass (cat, sed -n, head, Get-Content; rg, grep, Select-String; ls, find,
// Get-ChildItem), plus view_image. Every path stays inside the repository, no .env files, no searches of ignored files, at
// most `limit` lookups (9 by default). argv[2] is the file that counts this run's lookups, argv[3] the limit, argv[4] the
// repository root (the hook's `cwd` is the command's working directory, which may be a subfolder).
// Denials are returned as JSON; an allowed lookup prints nothing. Anything unexpected denies.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const OUTSIDE = 'Enhance guard: only paths inside this repository can be looked up; keep the reference as the user wrote it.';
const SECRET = /^\.env(?:\.(?!example$|sample$|template$|dist$)[^\\/]*)?$/i;
const PLAIN = 'Enhance guard: only plain read, search and list commands run here (rg, grep, cat, sed -n, head, ls, find; Get-Content, Select-String, Get-ChildItem), without $, backticks, scripts or redirection to files.';
const SHELL_TOOLS = new Set(['bash', 'shell', 'exec_command', 'local_shell', 'shell_command', 'unified_exec']);

function real(p) {
	let cur = p; const rest = [];
	for (;;) { try { return path.join(fs.realpathSync.native(cur), ...rest); } catch { const up = path.dirname(cur); if (up === cur) return p; rest.unshift(path.basename(cur)); cur = up; } }
}
function inside(root, p) { const rel = path.relative(root, p); return rel === '' || rel.split(/[\\/]/)[0] !== '..' && !path.isAbsolute(rel); }

// Why `t` (a path or glob as written) may not be looked up from `base`, or ''.
function refusePath(t, base, root) {
	t = String(t).trim();
	if (!t) return '';
	if (/^[a-z][a-z0-9+.-]+:/i.test(t) || t.startsWith('~')) return OUTSIDE;
	if (t.split(/[\\/]/).includes('..')) return OUTSIDE;
	if (SECRET.test(path.basename(t))) return 'Enhance guard: .env files are not looked up.';
	if (!inside(root, real(path.resolve(base, t.replace(/[*?[{].*$/, '') || '.')))) return OUTSIDE;
	return '';
}

// A command line → [[word, …], …], one entry per simple command (split at |, ||, &&, ; and newlines), with quotes resolved
// as bash and PowerShell both read them. null when the line needs anything a lookup doesn't: variables, command
// substitution, backticks, subshells or script blocks, background jobs, input redirection or output to a file
// (only 2>/dev/null, 2>$null, 2>nul and 2>&1 pass).
export function parseCommand(line) {
	const s = String(line ?? ''), segments = [];
	let words = [], word = null, i = 0;
	const push = () => { if (word !== null) words.push(word); word = null; };
	const cut = () => { push(); if (words.length) segments.push(words); words = []; };
	while (i < s.length) {
		const c = s[i];
		if (c === "'") {
			const j = s.indexOf("'", i + 1);
			if (j < 0) return null;
			word = (word ?? '') + s.slice(i + 1, j); i = j + 1;
		} else if (c === '"') {
			let j = i + 1, out = '';
			for (; j < s.length && s[j] !== '"'; j++) {
				if (s[j] === '\\' && /["\\]/.test(s[j + 1] ?? '')) { out += s[++j]; continue; }
				if (s[j] === '$' || s[j] === '`') return null;
				out += s[j];
			}
			if (j >= s.length) return null;
			word = (word ?? '') + out; i = j + 1;
		} else if (c === '\\' && /[\s'"()$;|&<>`\\]/.test(s[i + 1] ?? '')) {
			word = (word ?? '') + s[i + 1]; i += 2;
		} else if (c === '\n' || c === ';') { cut(); i++; }
		else if (c === '|') { cut(); i += s[i + 1] === '|' ? 2 : 1; }
		else if (c === '&') {
			if (s[i + 1] !== '&') return null;
			cut(); i += 2;
		} else if (c === '>') {
			// Only a stream (`2`, `*` in PowerShell) going to nowhere or to another stream.
			if (word !== null && !/^[12*]$/.test(word)) return null;
			word = null;
			let j = i + 1;
			if (s[j] === '>') j++;
			while (s[j] === ' ' || s[j] === '\t') j++;
			const target = s.slice(j).match(/^(&[12]|\/dev\/null|\$null|nul)(?=$|[\s;|&])/i);
			if (!target) return null;
			i = j + target[0].length;
		} else if (/\s/.test(c)) { push(); i++; }
		else if (c === '#' && word === null) {
			while (i < s.length && s[i] !== '\n') i++;
		} else if ('$`(){}<'.includes(c) || (c === '@' && /[({]/.test(s[i + 1] ?? ''))) return null;
		else { word = (word ?? '') + c; i++; }
	}
	cut();
	return segments;
}

const command = w => path.basename(String(w)).toLowerCase().replace(/\.(exe|cmd|bat|com)$/, '');

// `bash -lc '…'`, `pwsh -NoProfile -Command '…'`, `cmd /c …` → the script they run, or null for any other command.
function shellScript(words) {
	const c = command(words[0]);
	if (['bash', 'sh', 'zsh', 'dash'].includes(c)) {
		const k = words.findIndex((w, j) => j > 0 && /^-[a-z]*c[a-z]*$/.test(w));
		return k > 0 && k + 1 < words.length ? words[k + 1] : null;
	}
	if (c === 'pwsh' || c === 'powershell') {
		const k = words.findIndex((w, j) => j > 0 && /^-(c|command)$/i.test(w));
		return k > 0 && k + 1 < words.length ? words.slice(k + 1).join(' ') : null;
	}
	if (c === 'cmd') {
		const k = words.findIndex((w, j) => j > 0 && /^\/[ck]$/i.test(w));
		return k > 0 && k + 1 < words.length ? words.slice(k + 1).join(' ') : null;
	}
	return null;
}

// Simple commands of a line with shell wrappers unwrapped (two levels), or null when it doesn't parse.
export function commandSegments(line, depth = 0) {
	const segments = parseCommand(line);
	if (!segments) return null;
	const out = [];
	for (const words of segments) {
		const script = depth < 2 ? shellScript(words) : null;
		if (script === null) { out.push(words); continue; }
		const inner = commandSegments(script, depth + 1);
		if (!inner) return null;
		out.push(...inner);
	}
	return out;
}

// Per command: its kind (read / search / list / filter / cd / say), the flags that take a value, the flags that take a
// path, the flags it refuses, and how positionals read: 'paths' (every one), 'pattern' (a pattern first, then paths),
// 'none' (property names, character sets) or 'nopaths' (no positional allowed).
const RG_VALUE = ['-e', '-f', '-g', '-t', '-T', '-m', '-A', '-B', '-C', '-M', '-j', '-d', '-E', '-r', '--regexp', '--file', '--glob', '--iglob', '--type', '--type-not', '--type-add', '--max-count', '--context', '--after-context', '--before-context', '--max-columns', '--max-depth', '--maxdepth', '--sort', '--sortr', '--encoding', '--color', '--colors', '--path-separator', '--replace', '--max-filesize', '--threads', '--context-separator', '--field-match-separator', '--field-context-separator', '--engine'];
const GREP_VALUE = ['-e', '-f', '-m', '-A', '-B', '-C', '-d', '-D', '--regexp', '--file', '--max-count', '--context', '--after-context', '--before-context', '--include', '--exclude', '--exclude-dir', '--color', '--colour', '--label', '--binary-files', '--directories', '--devices'];
const PS_READ_VALUE = ['-totalcount', '-head', '-tail', '-first', '-last', '-readcount', '-encoding', '-delimiter', '-filter', '-include', '-exclude', '-stream'];
const RULES = {
	cat: { kind: 'read', pos: 'paths' }, type: { kind: 'read', pos: 'paths' }, nl: { kind: 'read', pos: 'paths', value: ['-b', '-v', '-i', '-w', '-s', '-n'] },
	head: { kind: 'read', pos: 'paths', value: ['-n', '-c', '--lines', '--bytes'] }, tail: { kind: 'read', pos: 'paths', value: ['-n', '-c', '--lines', '--bytes'] },
	wc: { kind: 'read', pos: 'paths' }, stat: { kind: 'read', pos: 'paths', value: ['-c', '-f', '--format'] }, file: { kind: 'read', pos: 'paths' },
	'get-content': { kind: 'read', pos: 'paths', value: PS_READ_VALUE, pathValue: ['-path', '-literalpath'] },
	gc: { kind: 'read', pos: 'paths', value: PS_READ_VALUE, pathValue: ['-path', '-literalpath'] },
	sed: { kind: 'read', pos: 'sed' },
	rg: { kind: 'search', pos: 'pattern', value: RG_VALUE, pathValue: ['-f', '--file'], patternValue: ['-e', '--regexp', '-f', '--file'], refuse: /^(--pre|--pre-glob|--search-zip|--no-ignore.*|--unrestricted|-[a-zA-Z]*[uz][a-zA-Z]*)(=|$)/, files: ['--files'] },
	grep: { kind: 'search', pos: 'pattern', value: GREP_VALUE, pathValue: ['-f', '--file'], patternValue: ['-e', '--regexp', '-f', '--file'] },
	egrep: { kind: 'search', pos: 'pattern', value: GREP_VALUE, pathValue: ['-f', '--file'], patternValue: ['-e', '--regexp', '-f', '--file'] },
	fgrep: { kind: 'search', pos: 'pattern', value: GREP_VALUE, pathValue: ['-f', '--file'], patternValue: ['-e', '--regexp', '-f', '--file'] },
	'select-string': { kind: 'search', pos: 'pattern', value: ['-pattern', '-include', '-exclude', '-context', '-encoding', '-culture'], pathValue: ['-path', '-literalpath'], patternValue: ['-pattern'] },
	sls: { kind: 'search', pos: 'pattern', value: ['-pattern', '-include', '-exclude', '-context', '-encoding', '-culture'], pathValue: ['-path', '-literalpath'], patternValue: ['-pattern'] },
	findstr: { kind: 'search', pos: 'pattern', slashFlags: true },
	ls: { kind: 'list', pos: 'paths', value: ['-I', '--ignore', '--hide', '--sort', '--format', '--color', '-w', '--width', '--time-style'] },
	dir: { kind: 'list', pos: 'paths', slashFlags: true, value: ['-filter', '-include', '-exclude', '-depth'], pathValue: ['-path', '-literalpath'] },
	tree: { kind: 'list', pos: 'paths', value: ['-L', '-P', '-I', '--charset'] },
	'get-childitem': { kind: 'list', pos: 'paths', value: ['-filter', '-include', '-exclude', '-depth', '-attributes'], pathValue: ['-path', '-literalpath'], patternValue: ['-filter', '-include'] },
	gci: { kind: 'list', pos: 'paths', value: ['-filter', '-include', '-exclude', '-depth', '-attributes'], pathValue: ['-path', '-literalpath'], patternValue: ['-filter', '-include'] },
	find: { kind: 'list', pos: 'find' },
	fd: { kind: 'list', pos: 'pattern', value: ['-e', '-t', '-d', '-E', '-S', '-j', '-c', '--extension', '--type', '--max-depth', '--min-depth', '--exact-depth', '--exclude', '--size', '--changed-within', '--changed-before', '--threads', '--color', '--max-results'], refuse: /^(-x|-X|--exec|--exec-batch|-I|-u|--no-ignore.*|--unrestricted)(=|$)/ },
	fdfind: { kind: 'list', pos: 'pattern', value: ['-e', '-t', '-d', '-E', '-S', '-j', '-c', '--extension', '--type', '--max-depth', '--min-depth', '--exact-depth', '--exclude', '--size', '--changed-within', '--changed-before', '--threads', '--color', '--max-results'], refuse: /^(-x|-X|--exec|--exec-batch|-I|-u|--no-ignore.*|--unrestricted)(=|$)/ },
	'test-path': { kind: 'list', pos: 'paths', pathValue: ['-path', '-literalpath'] }, 'resolve-path': { kind: 'list', pos: 'paths', pathValue: ['-path', '-literalpath'] },
	realpath: { kind: 'list', pos: 'paths' }, pwd: { kind: 'list', pos: 'nopaths' }, 'get-location': { kind: 'list', pos: 'nopaths' },
	sort: { kind: 'filter', pos: 'paths', value: ['-k', '-t', '-S', '--key', '--field-separator'], refuse: /^(-o|--output)(=|$)/ },
	uniq: { kind: 'filter', pos: 'paths', value: ['-f', '-s', '-w'], max: 1 }, cut: { kind: 'filter', pos: 'paths', value: ['-d', '-f', '-c', '-b'] },
	tr: { kind: 'filter', pos: 'none' }, 'select-object': { kind: 'filter', pos: 'none' }, select: { kind: 'filter', pos: 'none' },
	'sort-object': { kind: 'filter', pos: 'none' }, 'measure-object': { kind: 'filter', pos: 'none' }, 'out-string': { kind: 'filter', pos: 'none' },
	'format-list': { kind: 'filter', pos: 'none' }, 'format-table': { kind: 'filter', pos: 'none' },
	echo: { kind: 'say', pos: 'none' }, 'write-output': { kind: 'say', pos: 'none' }, 'write-host': { kind: 'say', pos: 'none' },
	cd: { kind: 'cd', pos: 'paths', max: 1 }, 'set-location': { kind: 'cd', pos: 'paths', max: 1, pathValue: ['-path', '-literalpath'] },
	sl: { kind: 'cd', pos: 'paths', max: 1 }, pushd: { kind: 'cd', pos: 'paths', max: 1 }, popd: { kind: 'cd', pos: 'nopaths' },
	git: { kind: 'search', pos: 'git' },
};
const FIND_REFUSED = new Set(['-exec', '-execdir', '-ok', '-okdir', '-delete', '-fprint', '-fprint0', '-fprintf', '-fls']);

// One simple command → { kind, paths, pattern } (paths as written), or a refusal string.
function readSegment(words) {
	const name = command(words[0]), rule = RULES[name];
	if (!rule) return `Enhance guard: ${name} is not available here; ${PLAIN.slice('Enhance guard: '.length)}`;
	const args = words.slice(1), paths = [], positionals = [];
	let pattern, hasPattern = false;
	if (rule.pos === 'sed') {
		// sed -n with line-range prints only (sed scripts can write files and run commands).
		let script = null;
		const files = [];
		let quiet = false;
		for (let k = 0; k < args.length; k++) {
			const a = args[k];
			if (a === '-n' || a === '--quiet' || a === '--silent') quiet = true;
			else if (a === '-e' || a === '--expression') { if (script !== null) return PLAIN; script = args[++k] ?? ''; }
			else if (a.startsWith('-')) return PLAIN;
			else if (script === null) script = a;
			else files.push(a);
		}
		if (!quiet || script === null || !/^\s*(\d+|\$)?\s*(,\s*(\d+|\$))?\s*p\s*(;\s*(\d+|\$)?\s*(,\s*(\d+|\$))?\s*p\s*)*;?\s*$/.test(script)) return PLAIN;
		return { kind: 'read', paths: files };
	}
	if (rule.pos === 'find') {
		let k = 0;
		for (; k < args.length && !/^[-(!]/.test(args[k]); k++) paths.push(args[k]);
		for (; k < args.length; k++) if (FIND_REFUSED.has(args[k])) return PLAIN;
		return { kind: 'list', paths, pattern: args[args.indexOf('-name') + 1] ?? args[args.indexOf('-iname') + 1] };
	}
	if (rule.pos === 'git') {
		let k = 0;
		const roots = [];
		for (; k < args.length && args[k].startsWith('-'); k++) {
			if (args[k] === '-C') roots.push(args[++k] ?? '');
			else if (args[k] !== '--no-pager' && !/^--(no-)?(paginate|literal-pathspecs)$/.test(args[k])) return PLAIN;
		}
		const sub = args[k];
		if (sub !== 'grep' && sub !== 'ls-files') return 'Enhance guard: only `git grep` and `git ls-files` run here.';
		const rest = args.slice(k + 1);
		if (rest.some(a => /^(-O|--open-files-in-pager|--untracked|--no-index|--no-exclude-standard|-o|--others)(=|$)/.test(a))) return 'Enhance guard: ignored and untracked files are not searched.';
		const dash = rest.indexOf('--');
		if (sub === 'grep') {
			const opts = dash < 0 ? rest : rest.slice(0, dash);
			const e = opts.findIndex(a => a === '-e');
			const pos = opts.filter((a, j) => !a.startsWith('-') && opts[j - 1] !== '-e' && !/^-[ABCm]$/.test(opts[j - 1] ?? ''));
			pattern = e >= 0 ? opts[e + 1] : pos[0];
			paths.push(...(e >= 0 ? pos : pos.slice(1)), ...(dash < 0 ? [] : rest.slice(dash + 1)));
		} else paths.push(...rest.filter(a => !a.startsWith('-')));
		return { kind: sub === 'grep' ? 'search' : 'list', paths: [...roots, ...paths], pattern };
	}
	// PowerShell parameters match in any case; Unix flags don't (rg -c counts, -C takes a value).
	const fold = name.includes('-') || ['gc', 'sls', 'gci', 'dir', 'sl'].includes(name) ? a => a.toLowerCase() : a => a;
	const valueFlags = new Set((rule.value || []).map(fold)), pathFlags = new Set((rule.pathValue || []).map(fold)), patternFlags = new Set((rule.patternValue || []).map(fold));
	let filesMode = false, ended = false;
	for (let k = 0; k < args.length; k++) {
		const a = args[k];
		if (!ended && a === '--') { ended = true; continue; }
		const flag = !ended && (a.startsWith('-') && a.length > 1 || rule.slashFlags && /^\/[a-z?][^\\/]*$/i.test(a));
		if (!flag) { positionals.push(a); continue; }
		if (rule.refuse?.test(a)) return /ignore|unrestricted|^-[a-z]*u/i.test(a) ? 'Enhance guard: ignored files are not searched.' : PLAIN;
		if (rule.files?.includes(a)) filesMode = true;
		const [key, inline] = a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, undefined];
		const caseKey = fold(key);
		if (!(valueFlags.has(caseKey) || pathFlags.has(caseKey))) continue;
		const value = inline ?? args[++k];
		if (value === undefined) break;
		if (pathFlags.has(caseKey)) paths.push(value);
		if (patternFlags.has(caseKey)) { hasPattern = true; if (!pathFlags.has(caseKey)) pattern ??= value; }
	}
	if (rule.pos === 'nopaths' && positionals.length) return PLAIN;
	if (rule.max !== undefined && positionals.length > rule.max) return PLAIN;
	if (rule.pos === 'paths') paths.push(...positionals);
	else if (rule.pos === 'pattern') {
		if (filesMode || hasPattern) paths.push(...positionals);
		else { pattern = positionals[0]; paths.push(...positionals.slice(1)); }
	}
	return { kind: rule.kind, paths, pattern };
}

// Why a Codex tool call is refused, or '' when it may run. `root` is the repository's real path, `base` the directory a
// relative path is read from (the command's working directory).
export function refuse(tool, input, root, base = root) {
	const name = String(tool || '').toLowerCase();
	const a = input && typeof input === 'object' ? input : {};
	if (name === 'view_image') return refusePath(a.path ?? '', base, root) || (a.path ? '' : 'Enhance guard: view_image needs a path.');
	if (!SHELL_TOOLS.has(name)) return `Enhance guard: ${tool || 'unknown'} is not available here.`;
	const line = Array.isArray(a.command) ? a.command.map(w => /[\s'"]/.test(w) ? `'${String(w).replace(/'/g, `'\\''`)}'` : String(w)).join(' ') : a.command;
	if (typeof line !== 'string' || !line.trim()) return PLAIN;
	const segments = commandSegments(line);
	if (!segments?.length) return PLAIN;
	let dir = base;
	for (const words of segments) {
		const r = readSegment(words);
		if (typeof r === 'string') return r;
		for (const p of r.paths) {
			const why = refusePath(p, dir, root);
			if (why) return why;
		}
		if (r.kind === 'cd') dir = r.paths[0] ? path.resolve(dir, r.paths[0]) : root;
	}
	return '';
}

// The first lookup in a command line as { tool, args } in omp's terms (read / grep / glob), for progress labels; null when
// the line isn't one.
export function describeCommand(line) {
	const segments = commandSegments(line);
	for (const words of segments || []) {
		const r = readSegment(words);
		if (typeof r === 'string' || r.kind === 'filter' || r.kind === 'say' || r.kind === 'cd') continue;
		if (r.kind === 'read') return { tool: 'read', args: { path: r.paths[0] } };
		if (r.kind === 'search' && r.pattern !== undefined) return { tool: 'grep', args: { pattern: r.pattern } };
		return { tool: 'glob', args: { pattern: r.pattern ?? r.paths[0] ?? '.' } };
	}
	return null;
}

const deny = why => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } });

// Counts the call in `counter` (one byte per lookup) and returns the denial, or null to let the lookup run.
export function decide(hookInput, counter, limit = 9, root) {
	let why;
	try {
		fs.appendFileSync(counter, '.');
		const top = real(path.resolve(root || hookInput?.cwd || process.cwd()));
		const base = real(path.resolve(top, hookInput?.cwd || '.'));
		why = fs.statSync(counter).size > limit ? 'Enhance guard: the lookup limit is used up; write the prompt with what you found.'
			: !inside(top, base) ? OUTSIDE
				: refuse(hookInput?.tool_name, hookInput?.tool_input, top, base);
	} catch (e) {
		why = `Enhance guard: ${e.message}`;
	}
	return why ? deny(why) : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
	let out;
	try {
		let raw = '';
		for await (const chunk of process.stdin) raw += chunk;
		let input = null;
		try { input = JSON.parse(raw); } catch {}
		out = !process.argv[2] ? deny('Enhance guard: no lookup counter.')
			: input ? decide(input, process.argv[2], Number(process.argv[3]) || undefined, process.argv[4] || undefined)
				: deny('Enhance guard: unreadable hook input.');
	} catch (e) {
		out = deny(`Enhance guard: ${e.message}`);
	}
	if (out) process.stdout.write(JSON.stringify(out));
}
