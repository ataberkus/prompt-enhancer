// PreToolUse hook for the `codex exec` engine: the Codex counterpart of guard.mjs, claude-guard.mjs and antigravity-guard.mjs,
// same rules (guard-rules.mjs). Codex looks things up through its shell tool (hook tool name `Bash`, a bash or PowerShell
// command line), so only plain read, search and list commands pass (cat, sed -n, head, Get-Content; rg, grep, Select-String;
// ls, find, Get-ChildItem), plus view_image. Commands and their flags are allowlists: a flag this file doesn't know may name
// a file, follow links or run a program, so it is refused. Every path stays inside the repository, no .env files, no
// searches of ignored files, at most `limit` lookups (9 by default). argv[2] is the file that counts this run's lookups,
// argv[3] the limit, argv[4] the repository root.
// The hook doesn't see the call's `workdir`, so an allowed command is rewritten to run in the directory its paths were
// checked against. Denials and rewrites are returned as JSON. Anything unexpected denies.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isEntry } from './entry.mjs';
import { ENV_FILE, IGNORED, inside, LIMIT_USED, namesEnv, OUTSIDE, reachesEnv, real, refusePath, secretName, segmentRegExp } from './guard-rules.mjs';

const PLAIN = 'Enhance guard: only plain read, search and list commands run here (rg, grep, cat, sed -n, head, ls, find; Get-Content, Select-String, Get-ChildItem), without $, backticks, scripts or redirection to files.';
const HIDDEN = "Enhance guard: that search would also read .env files; add -g '!.env*' as the last glob, or narrow it by extension.";
const RECURSIVE = "Enhance guard: a recursive grep also reads .env and ignored files; use rg or git grep, or add --exclude='.env*'.";
const BROAD = 'Enhance guard: that glob is too broad to check; name the files, or search the folder with rg.';
const SHELL_TOOLS = new Set(['bash', 'shell', 'exec_command', 'local_shell', 'shell_command', 'unified_exec']);
const WINDOWS = process.platform === 'win32';

// A command line → [[word, …], …], one entry per simple command (split at |, ||, &&, ; and newlines; `piped` marks one that
// reads the previous one's output, `open` holds the words a shell would expand as globs), with quotes and backslashes resolved as bash does, or as PowerShell does when `win`.
// null when the line needs anything a lookup doesn't: variables, command substitution, backticks, subshells or script
// blocks, background jobs, input redirection or output to a file (only 2>/dev/null, 2>$null, 2>nul and 2>&1 pass), or
// when bash and PowerShell would quote it differently on Windows, where either may run it.
export function parseCommand(line, { win = WINDOWS } = {}) {
	const s = String(line ?? ''), segments = [];
	if (s.includes('\0') || win && /[\u2013-\u2015\u2018-\u201F]|%\w+%/.test(s)) return null; // PowerShell reads curly quotes and long dashes as plain ones
	let words = [], open = [], word = null, glob = false, piped = false, i = 0;
	const push = () => { if (word !== null) words.push(word); if (glob) open.push(word); word = null; glob = false; };
	const cut = (pipe = false) => { push(); if (words.length) segments.push(Object.assign(words, { win, piped, open })); words = []; open = []; piped = pipe; };
	while (i < s.length) {
		const c = s[i];
		if (c === "'") {
			const j = s.indexOf("'", i + 1);
			if (j < 0 || win && s[j + 1] === "'") return null;
			word = (word ?? '') + s.slice(i + 1, j); i = j + 1;
		} else if (c === '"') {
			let j = i + 1, out = '';
			for (; j < s.length && s[j] !== '"'; j++) {
				if (s[j] === '\\') {
					if (win && s[j + 1] === '"') return null;
					if (!win && /["\\$`\n]/.test(s[j + 1] ?? '')) { j++; if (s[j] !== '\n') out += s[j]; continue; }
				}
				if (s[j] === '$' || s[j] === '`') return null;
				out += s[j];
			}
			if (j >= s.length || win && s[j + 1] === '"') return null;
			word = (word ?? '') + out; i = j + 1;
		} else if (c === '\\' && !win) {
			if (i + 1 >= s.length) return null;
			if (s[i + 1] !== '\n') word = (word ?? '') + s[i + 1];
			i += 2;
		} else if (c === '\\' && /['"]/.test(s[i + 1] ?? '')) return null;
		else if (c === '\n' || c === ';') { cut(); i++; }
		else if (c === '|') { const or = s[i + 1] === '|'; cut(!or); i += or ? 2 : 1; }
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
		else { word = (word ?? '') + c; glob ||= '*?['.includes(c); i++; }
	}
	cut();
	return segments;
}

const command = w => String(w).split(/[\\/]/).at(-1).toLowerCase().replace(/\.(exe|cmd|bat|com)$/, '');

// `bash -lc '…'`, `pwsh -NoProfile -Command '…'`, `cmd /c …` → { script, win, cmd } to read it with, or null for any other command.
function shellScript(words) {
	const c = command(words[0]);
	const after = (flag, before) => {
		const k = words.findIndex((w, j) => j > 0 && flag.test(w));
		return k > 0 && k + 1 < words.length && words.slice(1, k).every(w => before.test(w)) ? k + 1 : 0;
	};
	if (['bash', 'sh', 'zsh', 'dash'].includes(c)) {
		const k = after(/^-l?c$/, /^(-l|--login|--noprofile|--norc)$/);
		return k ? { script: words[k], win: false } : null;
	}
	if (c === 'pwsh' || c === 'powershell') {
		const k = after(/^-(c|command)$/i, /^(-nologo|-noprofile|-nop|-noninteractive|-executionpolicy|-ep|bypass|remotesigned)$/i);
		return k ? { script: words.slice(k).join(' '), win: true } : null;
	}
	if (c === 'cmd') {
		const k = after(/^\/[ck]$/i, /^\/[dsq]$/i);
		return k ? { script: words.slice(k).join(' '), win: true, cmd: true } : null;
	}
	return null;
}

const unwrap = (segments, depth) => {
	const out = [];
	for (const words of segments) {
		const shell = depth < 2 ? shellScript(words) : null;
		if (!shell) { out.push(words); continue; }
		if (shell.cmd && /[%^]/.test(shell.script)) return null;
		const inner = commandSegments(shell.script, { win: shell.win, depth: depth + 1 });
		if (!inner || shell.cmd && inner.some(w => !['dir', 'type', 'cd', 'echo'].includes(command(w[0])))) return null; // cmd looks for programs in the working directory first
		out.push(...inner);
	}
	return out;
};
// Simple commands of a line with shell wrappers unwrapped (two levels), or null when it doesn't parse.
export function commandSegments(line, { win = WINDOWS, depth = 0 } = {}) {
	const segments = parseCommand(line, { win });
	return segments && unwrap(segments, depth);
}

// Per command: its kind (read / search / list / filter / cd / say) and how positionals read: 'paths' (every one), 'pattern'
// (a pattern first, then paths), 'nopaths' (no positional allowed) or 'any' (property names, character sets: no files, any
// flag). Flags are allowlists: `bool` and `value` are short letters, `long` and `longValue` long names, `maybe` long names
// with an optional `=value`, `num` allows -5. `ps` holds a PowerShell command's switches, value and path parameters.
// Flags in `path` name a file, in `pattern` what is searched for, in `glob` which files are searched.
const set = s => new Set(s.split(' ').filter(Boolean));
const unix = ({ long = '', longValue = '', maybe = '', path = '', pattern = '', glob = '', ...rest }) => ({
	bool: '', value: '', ...rest, long: set(long), longValue: set(longValue), maybe: set(maybe), path: set(path), pattern: set(pattern), glob: set(glob),
});
const ps = (switches, value = '', pattern = '') => ({ switches: set(switches), value: set(value), path: set('path literalpath'), pattern: set(pattern) });
const PS_READ = ps('raw force asbytestream', 'totalcount head first tail last readcount encoding delimiter filter include exclude');
const PS_SEARCH = ps('simplematch casesensitive quiet list allmatches notmatch noemphasis raw', 'pattern include exclude context encoding culture', 'pattern');
const PS_LIST = ps('recurse force file directory name hidden readonly system', 'filter include exclude depth attributes', 'filter include');
const PS_SORT = ps('descending unique stable casesensitive', 'property top bottom culture');
const GREP = unix({
	kind: 'search', pos: 'pattern', num: true, bool: 'EFGPivwxcLloqsbHhnTUzyaIZrR', value: 'eABCmf', path: 'f file', pattern: 'e f regexp file',
	long: 'ignore-case no-ignore-case word-regexp line-regexp count files-with-matches files-without-match only-matching quiet silent no-messages byte-offset with-filename no-filename line-number initial-tab null null-data text extended-regexp fixed-strings perl-regexp basic-regexp invert-match line-buffered recursive dereference-recursive',
	longValue: 'regexp file max-count after-context before-context context include exclude exclude-dir label binary-files', maybe: 'color colour',
});
const FD = unix({
	kind: 'list', pos: 'pattern', bool: 'HgsiaFlp01q', value: 'etdESjco',
	long: 'hidden glob regex fixed-strings case-sensitive ignore-case absolute-path list-details full-path print0 quiet',
	longValue: 'extension type max-depth min-depth exact-depth exclude size changed-within changed-before threads color max-results',
});
const RULES = {
	cat: unix({ kind: 'read', pos: 'paths', bool: 'AbeEnstTuv', long: 'number number-nonblank squeeze-blank show-all show-ends show-tabs show-nonprinting', ps: PS_READ }),
	type: unix({ kind: 'read', pos: 'paths', ps: PS_READ }),
	nl: unix({ kind: 'read', pos: 'paths', bool: 'p', value: 'bdfhilnsvw' }),
	head: unix({ kind: 'read', pos: 'paths', num: true, bool: 'qvz', value: 'nc', long: 'quiet silent verbose', longValue: 'lines bytes' }),
	tail: unix({ kind: 'read', pos: 'paths', num: true, bool: 'qvz', value: 'nc', long: 'quiet silent verbose', longValue: 'lines bytes' }),
	wc: unix({ kind: 'read', pos: 'paths', bool: 'lwcmL', long: 'lines words bytes chars max-line-length' }),
	stat: unix({ kind: 'read', pos: 'paths', bool: 'Lx', value: 'c', long: 'dereference', longValue: 'format printf' }),
	file: unix({ kind: 'read', pos: 'paths', bool: 'bikhLN', long: 'brief mime mime-type mime-encoding' }),
	'get-content': unix({ kind: 'read', pos: 'paths', ps: PS_READ }), gc: unix({ kind: 'read', pos: 'paths', ps: PS_READ }),
	sed: { kind: 'read', pos: 'sed' },
	rg: unix({
		kind: 'search', pos: 'pattern', bool: 'aFHiIlnNoPpqsSUvwxcb0.', value: 'efgtTmABCMjdEr', path: 'f file', pattern: 'e f regexp file', glob: 'g glob iglob',
		long: 'files files-with-matches files-without-match hidden no-hidden no-config no-messages line-number no-line-number with-filename no-filename heading no-heading column no-column count count-matches only-matching ignore-case smart-case case-sensitive fixed-strings no-fixed-strings word-regexp line-regexp invert-match multiline multiline-dotall no-multiline pcre2 no-pcre2 text no-text null quiet json no-json stats no-stats trim no-trim vimgrep pretty passthru passthrough byte-offset crlf glob-case-insensitive max-columns-preview include-zero line-buffered block-buffered one-file-system no-unicode auto-hybrid-regex type-list binary sort-files null-data stop-on-nonmatch no-context-separator no-require-git',
		longValue: 'regexp file glob iglob type type-not max-count context after-context before-context max-columns max-depth maxdepth sort sortr encoding color colors path-separator replace max-filesize threads context-separator field-match-separator field-context-separator engine',
	}),
	grep: GREP, egrep: GREP, fgrep: GREP,
	'select-string': unix({ kind: 'search', pos: 'pattern', ps: PS_SEARCH }), sls: unix({ kind: 'search', pos: 'pattern', ps: PS_SEARCH }),
	findstr: unix({ kind: 'search', pos: 'pattern', slash: /^[/-]([inmlrbexvpo]+|c:.*)$/i }),
	ls: unix({
		kind: 'list', pos: 'paths', bool: '1aAbBcCdfFgGhHiklLmnNopqQrRsStuUvxXZ', value: 'IwT', ps: PS_LIST,
		long: 'all almost-all directory human-readable recursive reverse size inode numeric-uid-gid no-group group-directories-first full-time si dereference',
		longValue: 'ignore hide sort format time time-style width', maybe: 'color classify',
	}),
	dir: unix({ kind: 'list', pos: 'paths', bool: '1aAbBCdFhlnRrStU', slash: /^\/([bcdlnpqrswx4]|o:?[-negsd]{0,3}|a:?[-dhsrailo]{0,3}|t:?[caw]?)$/i, ps: PS_LIST }),
	tree: unix({ kind: 'list', pos: 'paths', bool: 'adfiqrstuvhpgDFCANSUcn', value: 'LPI', slash: /^\/[af]$/i, long: 'dirsfirst filesfirst noreport prune gitignore du si inodes', longValue: 'charset filelimit sort' }),
	'get-childitem': unix({ kind: 'list', pos: 'paths', ps: PS_LIST }), gci: unix({ kind: 'list', pos: 'paths', ps: PS_LIST }),
	find: { kind: 'list', pos: 'find' }, fd: FD, fdfind: FD,
	'test-path': unix({ kind: 'list', pos: 'paths', ps: ps('isvalid', 'pathtype') }), 'resolve-path': unix({ kind: 'list', pos: 'paths', ps: ps('relative') }),
	realpath: unix({ kind: 'list', pos: 'paths', bool: 'emLPqsz', path: 'relative-to relative-base', long: 'canonicalize-existing canonicalize-missing strip no-symlinks quiet', longValue: 'relative-to relative-base' }),
	pwd: unix({ kind: 'list', pos: 'nopaths', bool: 'LP' }), 'get-location': unix({ kind: 'list', pos: 'nopaths' }),
	sort: unix({
		kind: 'filter', pos: 'paths', bool: 'bdfgihMnrRVsucCmz', value: 'ktS', ps: PS_SORT, longValue: 'key field-separator',
		long: 'numeric-sort reverse unique ignore-case ignore-leading-blanks human-numeric-sort version-sort stable general-numeric-sort month-sort dictionary-order',
	}),
	uniq: unix({ kind: 'filter', pos: 'paths', max: 1, bool: 'cdDiuz', value: 'fsw', long: 'count repeated unique ignore-case', longValue: 'skip-fields skip-chars check-chars' }),
	cut: unix({ kind: 'filter', pos: 'paths', bool: 'snz', value: 'dfcb', long: 'complement only-delimited', longValue: 'delimiter fields characters bytes output-delimiter' }),
	...Object.fromEntries(['tr', 'select-object', 'select', 'sort-object', 'measure-object', 'out-string', 'format-list', 'format-table'].map(n => [n, { kind: 'filter', pos: 'any' }])),
	...Object.fromEntries(['echo', 'write-output', 'write-host'].map(n => [n, { kind: 'say', pos: 'any' }])),
	cd: unix({ kind: 'cd', pos: 'paths', ps: ps('') }), 'set-location': unix({ kind: 'cd', pos: 'paths', ps: ps('') }),
	sl: unix({ kind: 'cd', pos: 'paths', ps: ps('') }), pushd: unix({ kind: 'cd', pos: 'paths', ps: ps('') }),
	git: { kind: 'search', pos: 'git' },
};
const GIT_GREP = unix({
	num: true, bool: 'aivwEPGFnlLzcpWqhHIor', value: 'eABCm', pattern: 'e',
	long: 'text ignore-case word-regexp invert-match full-name extended-regexp basic-regexp perl-regexp fixed-strings line-number column files-with-matches name-only files-without-match null only-matching count break heading show-function function-context all-match and or not quiet cached no-color',
	longValue: 'after-context before-context context max-depth threads max-count', maybe: 'color',
});
const GIT_LS = unix({ bool: 'cdmstvz', long: 'cached deleted modified stage full-name' });
// find's tests and its actions that only print; the rest run commands, write files, follow links or read names from a file.
const FIND_VALUE = set('-name -iname -path -ipath -wholename -iwholename -regex -iregex -regextype -type -maxdepth -mindepth -size -mtime -mmin -ctime -cmin -atime -amin -perm -user -group -printf');
const FIND_BARE = set('-print -print0 -ls -prune -not -a -and -o -or -empty -readable -writable -executable -true -false -xdev -mount -daystart -noleaf ! ( ) ,');

const unknownFlag = (name, flag) => `Enhance guard: ${name} ${flag} is not available here; ${PLAIN.slice('Enhance guard: '.length)}`;

// A command's arguments read against its rule → { paths, positionals, after (those behind `--`), pattern, hasPattern, globs,
// flags }, or a refusal string.
function readFlags(name, args, rule, { win, powershell }) {
	const out = { paths: [], positionals: [], after: [], globs: [], flags: [], pattern: undefined, hasPattern: false };
	const spec = powershell ? rule.ps : rule;
	const take = (key, value) => {
		out.flags.push([key, value]);
		if (value === undefined) return;
		if (spec.path.has(key)) out.paths.push(value);
		if (spec.pattern.has(key)) { out.hasPattern = true; if (!spec.path.has(key)) out.pattern ??= value; }
		if (spec.glob?.has(key)) out.globs.push(value);
	};
	let ended = false;
	for (let k = 0; k < args.length; k++) {
		const a = args[k];
		if (ended) { out.after.push(a); continue; }
		if (win && !powershell && rule.slash && (rule.slash.test(a) || /^\/[a-z]{1,8}(:|$)/i.test(a))) {
			if (!rule.slash.test(a)) return unknownFlag(name, a);
			if (/^.c:/i.test(a)) { out.hasPattern = true; out.pattern ??= a.slice(3); }
			continue;
		}
		if (!a.startsWith('-') || a === '-') { out.positionals.push(a); continue; }
		if (a === '--') { ended = true; continue; }
		if (powershell) {
			const m = a.match(/^-([a-z]+)(?::(.*))?$/is), key = m?.[1].toLowerCase();
			if (m && spec.switches.has(key)) { take(key); continue; }
			if (!m || !spec.value.has(key) && !spec.path.has(key)) return unknownFlag(name, a);
			const value = m[2] || args[++k];
			if (value === undefined) return PLAIN;
			take(key, value);
		} else if (a.startsWith('--')) {
			const eq = a.indexOf('='), key = a.slice(2, eq < 0 ? undefined : eq), inline = eq < 0 ? undefined : a.slice(eq + 1);
			if (spec.longValue.has(key)) {
				const value = inline ?? args[++k];
				if (value === undefined) return PLAIN;
				take(key, value);
			} else if (spec.maybe.has(key) || spec.long.has(key) && inline === undefined) take(key);
			else return /^(no-ignore|unrestricted)/.test(key) ? IGNORED : unknownFlag(name, a);
		} else if (spec.num && /^-\d+$/.test(a)) take('num', a.slice(1));
		else {
			for (let i = 1; i < a.length; i++) {
				if (spec.bool.includes(a[i])) { take(a[i]); continue; }
				if (!spec.value.includes(a[i])) return /^(rg|fd|fdfind)$/.test(name) && /[uI]/.test(a[i]) ? IGNORED : unknownFlag(name, `-${a[i]}`);
				const value = a.slice(i + 1) || args[++k];
				if (value === undefined) return PLAIN;
				take(a[i], value);
				break;
			}
		}
	}
	return out;
}

// PowerShell joins `a, b` into one array argument; reading it as two would take the second for a pattern.
function joinArrays(args) {
	const out = [];
	for (const a of args) out.length && (out.at(-1).endsWith(',') || a.startsWith(',')) ? out.push(out.pop() + a) : out.push(a);
	return out;
}

// Whether grep's --include and --exclude keep a recursive search out of .env files: grep takes the last one that matches a
// name, and reads an unmatched file unless the first of them is an --include. It knows no braces, so those exclude nothing.
function grepSkipsEnv(flags) {
	const names = flags.filter(([k, v]) => k === 'include' || k === 'exclude' && !v.includes('{'));
	return names.length > 0 && !reachesEnv(names.map(([k, v]) => k === 'include' ? v : `!${v}`), { open: names[0][0] === 'exclude' });
}

// One simple command → { kind, paths, pattern } (paths as written), or a refusal string.
function readSegment(words) {
	const { win = false, piped = false } = words, name = command(words[0]), rule = Object.hasOwn(RULES, name) ? RULES[name] : null;
	if (!rule) return `Enhance guard: ${name} is not available here; ${PLAIN.slice('Enhance guard: '.length)}`;
	const args = words.slice(1);
	if (rule.pos === 'any') return { kind: rule.kind, paths: [], names: true };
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
		const paths = [];
		let k = 0, pattern;
		for (; k < args.length && !/^[-(!]/.test(args[k]); k++) paths.push(args[k]);
		for (; k < args.length; k++) {
			if (FIND_BARE.has(args[k])) continue;
			if (!FIND_VALUE.has(args[k]) || k + 1 >= args.length) return unknownFlag('find', args[k]);
			if (/^-i?name$/.test(args[k++])) pattern ??= args[k];
		}
		return { kind: 'list', paths, pattern };
	}
	if (rule.pos === 'git') {
		let k = 0, dir;
		for (; k < args.length && args[k].startsWith('-'); k++) {
			if (args[k] === '-C' && dir === undefined && args[k + 1]) dir = args[++k];
			else if (args[k] !== '--no-pager') return PLAIN;
		}
		const sub = args[k];
		if (sub !== 'grep' && sub !== 'ls-files') return 'Enhance guard: only `git grep` and `git ls-files` run here.';
		const rest = args.slice(k + 1);
		if (rest.some(a => sub === 'grep' ? /^--(untracked|no-index|no-exclude-standard)$/.test(a) : /^(-o|--others|-i|--ignored)$/.test(a))) return 'Enhance guard: ignored and untracked files are not searched.';
		const r = readFlags(`git ${sub}`, rest, sub === 'grep' ? GIT_GREP : GIT_LS, { win: false });
		if (typeof r === 'string') return r;
		if (sub === 'ls-files') return { kind: 'list', dir, paths: [], names: true, specs: [...r.positionals, ...r.after] };
		const before = r.hasPattern ? r.positionals : r.positionals.slice(1);
		if (before.length && rest.includes('--')) return 'Enhance guard: git grep searches the working tree only, not another revision.';
		return { kind: 'search', dir, paths: [], names: true, specs: [...before, ...r.after], named: before, tracked: true, pattern: r.hasPattern ? r.pattern : r.positionals[0] };
	}
	// These names are PowerShell aliases as well as programs: on Windows either reading of the flags will do.
	const both = /^(cat|type|ls|dir|sort|cd|pushd)$/.test(name);
	let r = rule.ps && (win ? !args.some(a => rule.slash?.test(a)) : !both) ? readFlags(name, joinArrays(args), rule, { win, powershell: true }) : '';
	if (typeof r === 'string' && (!rule.ps || both)) r = readFlags(name, args, rule, { win });
	if (typeof r === 'string') return r;
	const has = (...keys) => r.flags.some(([k]) => keys.includes(k)), rest = [...r.positionals, ...r.after];
	if (rule.pos === 'nopaths' && rest.length || rule.max !== undefined && rest.length > rule.max) return PLAIN;
	const out = { kind: rule.kind, paths: r.paths, pattern: r.pattern, powershell: win && !!rule.ps && piped };
	if (rule.pos === 'paths' || r.hasPattern || name === 'rg' && has('files', 'type-list')) out.paths.push(...rest);
	else { out.pattern = rest[0]; out.paths.push(...rest.slice(1)); }
	if (name === 'rg' && !has('files')) {
		if (r.globs.some(namesEnv)) return ENV_FILE;
		if (reachesEnv(r.globs, { open: has('hidden', '.') && r.globs.every(g => g.startsWith('!')) })) return HIDDEN;
	}
	if (rule === GREP && (has('R', 'dereference-recursive') || has('r', 'recursive') && !grepSkipsEnv(r.flags))) return RECURSIVE;
	if (rule.kind === 'cd' && (out.paths.length !== 1 || out.paths[0] === '-' || /[*?[]/.test(out.paths[0]))) return 'Enhance guard: cd takes one folder of this repository.';
	return out;
}

// The files a glob opens, read from the disk as the shell would; null when there are too many to check or a segment
// can't be read. bash leaves dotfiles out unless the segment starts with a dot, PowerShell doesn't.
function globFiles(glob, base, { win, names }) {
	const parts = glob.split(win ? /[\\/]+/ : /\/+/);
	let level = [path.isAbsolute(glob) ? path.parse(path.resolve(glob)).root : base];
	if (path.isAbsolute(glob)) parts.shift();
	for (const part of parts) {
		if (!part || part === '.') continue;
		if (!/[*?[]/.test(part)) { level = level.map(d => path.join(d, part)); continue; }
		if (part.includes('**') && !names) return null;
		const re = segmentRegExp(part);
		if (!re) return null;
		if (part.startsWith('.') && re.test('..')) return null; // `.*/x` and `.?/x` climb out
		const next = [];
		for (const d of level) {
			let entries = [];
			try { entries = fs.readdirSync(d); } catch {}
			for (const e of entries) if (re.test(e) && (win || part.startsWith('.') || !e.startsWith('.'))) next.push(path.join(d, e));
			next.push(path.join(d, part)); // no match leaves the glob as it is
			if (next.length > 5000) return null;
		}
		level = next;
	}
	return level;
}

// Why a path a shell command names may not be looked up from `base`, or ''. `names` when the command only lists names,
// `expand` when a shell or cmdlet turns a glob in it into files.
function refuseShellPath(t, base, root, { win, names = false, expand = false }) {
	if (t.startsWith('=') || win && t.includes('::')) return OUTSIDE; // zsh's =cmd, PowerShell's provider paths
	const why = refusePath(t, base, root);
	if (why) return why;
	if (win && t.includes('\\')) { // the same word if bash runs the line
		const bash = t.replace(/\\(.)/g, '$1');
		if (bash.split('/').includes('..')) return OUTSIDE;
		if (secretName(bash)) return ENV_FILE;
	}
	if (!expand || !/[*?[]/.test(t)) return '';
	const files = globFiles(t, base, { win, names });
	if (!files) return BROAD;
	for (const f of files) {
		if (path.relative(base, f).startsWith('-')) return BROAD; // a file name that would be read as a flag
		const bad = refusePath(f, base, root);
		if (bad && !(names && bad === ENV_FILE)) return bad;
	}
	return '';
}

// Why `git grep` or `git ls-files` with these pathspecs is refused, or ''. git grep reads tracked files only, so .env is a
// matter of whether the pathspecs cover a tracked one; git answers that itself.
function refuseGit(r, base, root, win) {
	const dir = r.dir ? path.resolve(base, r.dir) : base;
	for (const s of r.specs) {
		if (/^:([!^]|\(exclude\))/.test(s)) continue;
		if (s.startsWith(':')) return OUTSIDE;
		const why = refuseShellPath(s, dir, root, { win });
		if (why) return why;
	}
	if (!r.tracked) return '';
	if (r.named.some(s => !/^:|[*?[]/.test(s) && !fs.existsSync(path.resolve(dir, s)))) return 'Enhance guard: git grep searches files of the working tree only; that path does not exist here (put paths after --).';
	const ls = spawnSync('git', ['-C', dir, 'ls-files', '-z', '--', ...r.specs], { encoding: 'utf8', timeout: 10_000, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
	if (ls.error && ls.error.code !== 'ENOENT') return `Enhance guard: ${ls.error.message}`;
	return String(ls.stdout ?? '').split('\0').some(f => f && secretName(f)) ? "Enhance guard: this repository tracks an .env file; leave it out with -- ':!*.env*'." : '';
}

// The program folders a command may be named by; any other path could be a program the repository brings along.
const TRUSTED = /^\/(usr\/(local\/)?)?bin\/[\w.-]+$|^\/opt\/homebrew\/bin\/[\w.-]+$/;

// Why a Codex tool call is refused, or '' when it may run. `root` is the repository's real path, `base` the directory a
// relative path is read from, `win` whether PowerShell reads the line.
export function refuse(tool, input, root, base = root, { win = WINDOWS } = {}) {
	const name = String(tool || '').toLowerCase();
	const a = input && typeof input === 'object' ? input : {};
	if (name === 'view_image') return refusePath(a.path ?? '', base, root) || (a.path ? '' : 'Enhance guard: view_image needs a path.');
	if (!SHELL_TOOLS.has(name)) return `Enhance guard: ${tool || 'unknown'} is not available here.`;
	const segments = Array.isArray(a.command) ? a.command.length ? unwrap([Object.assign(a.command.map(String), { win, piped: false, open: [] })], 0) : null
		: typeof a.command === 'string' ? commandSegments(a.command, { win }) : null;
	if (!segments?.length) return PLAIN;
	const dirs = [base]; // every directory the line may be in: a cd can fail
	let listed = false;
	for (const words of segments) {
		if (/[\\/=]/.test(words[0]) && !(TRUSTED.test(words[0]) && !words.win)) return PLAIN;
		const r = readSegment(words);
		if (typeof r === 'string') return r;
		if (!words.piped) listed = false;
		// PowerShell hands file objects down a pipe, and these read the files behind them.
		if (r.powershell && !r.paths.length && (r.kind === 'read' || r.kind === 'search' && listed)) return 'Enhance guard: name the files with -Path; files from a pipe are not read.';
		listed ||= r.kind === 'list';
		for (const dir of dirs) {
			const all = [...r.paths, ...(r.dir ? [r.dir] : [])].flatMap(p => words.win && p.includes(',') ? [p, ...p.split(',')] : [p]);
			// An open glob counts wherever it stands: as a flag's value, bash still turns it into more words.
			for (const p of new Set([...all, ...words.open])) {
				const why = refuseShellPath(p, dir, root, { win: words.win, names: r.names || r.kind === 'list', expand: words.win && all.includes(p) || words.open.includes(p) });
				if (why) return why;
			}
			const why = r.specs ? refuseGit(r, dir, root, words.win) : '';
			if (why) return why;
		}
		if (r.kind === 'cd') {
			if (dirs.length > 8) return PLAIN;
			dirs.push(...dirs.map(d => path.resolve(d, r.paths[0])));
		}
	}
	return '';
}

const PIN = '# enhance guard';
// `line` made to run in `dir`, whatever `workdir` the call asked for: the hook can't see that one.
export function pinCommand(line, dir, { win = WINDOWS } = {}) {
	if (win) return `Set-Location -LiteralPath '${dir.replace(/'/g, "''")}' -ErrorAction Stop ${PIN}\n${line}`;
	const q = `'${dir.replace(/'/g, `'\\''`)}'`;
	return `[ . -ef ${q} ] || echo 'Enhance guard: this ran in the repository root, not in workdir; write paths from there.' >&2; cd -- ${q} || exit 1 ${PIN}\n${line}`;
}

// The first lookup in a command line as { tool, args } in omp's terms (read / grep / glob), for progress labels; null when
// the line isn't one. Codex reports the command it ran: a shell and its quoted script, with the line pinCommand put first.
export function describeCommand(line) {
	const unpin = s => s.replace(new RegExp(`^[^\\n]*${PIN}\\r?\\n`), '');
	const outer = parseCommand(line, { win: false }), shell = outer?.length === 1 ? shellScript(outer[0]) : null;
	const segments = shell ? commandSegments(unpin(shell.script), { win: shell.win }) : commandSegments(unpin(String(line)));
	for (const words of segments || []) {
		const r = readSegment(words);
		if (typeof r === 'string' || r.kind === 'filter' || r.kind === 'say' || r.kind === 'cd') continue;
		if (r.kind === 'read') return { tool: 'read', args: { path: r.paths[0] } };
		if (r.kind === 'search' && r.pattern !== undefined) return { tool: 'grep', args: { pattern: r.pattern } };
		return { tool: 'glob', args: { pattern: r.pattern ?? r.paths[0] ?? r.specs?.[0] ?? '.' } };
	}
	return null;
}

const deny = why => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } });

// Counts the call in `counter` (one byte per lookup) and returns the denial, the command to run instead, or null to let the
// lookup run as it is.
export function decide(hookInput, counter, limit = 9, root) {
	let why, base;
	const input = hookInput?.tool_input;
	try {
		fs.appendFileSync(counter, '.');
		const top = real(path.resolve(root || hookInput?.cwd || process.cwd()));
		base = real(path.resolve(top, hookInput?.cwd || '.'));
		why = fs.statSync(counter).size > limit ? LIMIT_USED
			: !inside(top, base) ? OUTSIDE
				: refuse(hookInput?.tool_name, input, top, base);
	} catch (e) {
		why = `Enhance guard: ${e.message}`;
	}
	if (why) return deny(why);
	if (typeof input?.command !== 'string') return null;
	return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', updatedInput: { ...input, command: pinCommand(input.command, base) } } };
}

if (isEntry(import.meta.url)) {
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
