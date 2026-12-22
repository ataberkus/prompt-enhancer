// The path rules claude-guard.mjs, antigravity-guard.mjs and codex-guard.mjs share: every path stays inside the repository
// and no .env file is read or searched. guard.mjs (omp) carries its own copy, because omp-companion ships that file alone;
// test/guards.test.mjs runs one table over all four so they can't drift apart.
import fs from 'node:fs';
import path from 'node:path';

export const OUTSIDE = 'Enhance guard: only paths inside this repository can be looked up; keep the reference as the user wrote it.';
export const ENV_FILE = 'Enhance guard: .env files are not looked up.';
export const IGNORED = 'Enhance guard: ignored files are not searched.';
export const LIMIT_USED = 'Enhance guard: the lookup limit is used up; write the prompt with what you found.';
const SECRET = /^\.env(?:\.(?!example$|sample$|template$|dist$)[^\\/]*)?$/i;
// The names a glob is tried against: a pattern can't be compared with every possible `.env.<name>`.
const SECRET_NAMES = ['.env', '.env.local', '.env.development', '.env.production', '.env.staging', '.env.test', '.env.dev', '.env.prod', '.env.development.local', '.env.production.local', '.env.test.local'];
// Globs that take .env files back out of a search; a later glob wins in ripgrep, so they go last.
export const EXCLUDE_ENV = ['!.[eE][nN][vV]', '!.[eE][nN][vV].*'];

export function real(p) {
	let cur = p; const rest = [];
	for (;;) { try { return path.join(fs.realpathSync.native(cur), ...rest); } catch { const up = path.dirname(cur); if (up === cur) return p; rest.unshift(path.basename(cur)); cur = up; } }
}
export function inside(root, p) { const rel = path.relative(root, p); return rel === '' || rel.split(/[\\/]/)[0] !== '..' && !path.isAbsolute(rel); }

// Windows opens `.env` for `.env::$DATA`, `.env.` and `.env ` too.
export function secretName(p) {
	const name = String(p).split(/[\\/]/).filter(Boolean).at(-1) ?? '';
	return SECRET.test(name) || SECRET.test(name.replace(/:.*$/, '').replace(/[ .]+$/, ''));
}

// Why `t` (a path or glob as written) may not be looked up from `base`, or ''. `root` is the repository's real path.
export function refusePath(t, base, root) {
	t = String(t).trim();
	if (!t) return '';
	if (/^[a-z][a-z0-9+.-]+:/i.test(t) || t.startsWith('~')) return OUTSIDE;
	if (t.split(/[\\/]/).includes('..')) return OUTSIDE;
	if (secretName(t)) return ENV_FILE;
	const whole = path.resolve(base, t);
	const file = real(fs.existsSync(whole) ? whole : path.resolve(base, t.replace(/[*?[{].*$/, '') || '.')); // `[id].tsx` is a name, not a glob
	if (!inside(root, file)) return OUTSIDE;
	// A link with a harmless name can still lead to an .env file.
	return secretName(file) && !isDirectory(file) ? ENV_FILE : '';
}
function isDirectory(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }

// `a{b,c}` → ['ab', 'ac'], nested too; null when the braces don't pair up.
function expandBraces(glob) {
	let depth = 0, start = -1, parts = [], from = 0;
	for (let i = 0; i < glob.length; i++) {
		const c = glob[i];
		if (c === '\\') i++;
		else if (c === '{') { if (depth++ === 0) { start = i; from = i + 1; parts = []; } }
		else if (c === ',' && depth === 1) { parts.push(glob.slice(from, i)); from = i + 1; }
		else if (c === '}') {
			if (depth === 0) return null;
			if (--depth) continue;
			parts.push(glob.slice(from, i));
			if (parts.length > 64) return null;
			const out = [];
			for (const part of parts) {
				const rest = expandBraces(glob.slice(0, start) + part + glob.slice(i + 1));
				if (!rest || out.length + rest.length > 256) return null;
				out.push(...rest);
			}
			return out;
		}
	}
	return depth ? null : [glob];
}

// One path segment of a glob → a RegExp for a whole name, or null when it can't be read.
export function segmentRegExp(segment, flags = 'is') {
	let out = '';
	for (let i = 0; i < segment.length; i++) {
		const c = segment[i];
		if (c === '*') out += '.*';
		else if (c === '?') out += '.';
		else if (c === '[') {
			const m = segment.slice(i).match(/^\[([!^]?)(\]?(?:\[:\w+:\]|\\.|[^\]\\])*)\]/);
			if (!m || m[2].includes('[:')) return null;
			out += `[${m[1] ? '^' : ''}${m[2].replace(/\\(.)/g, '$1').replace(/[\\\]^[]/g, '\\$&')}]`;
			i += m[0].length - 1;
		} else out += (c === '\\' && i + 1 < segment.length ? segment[++i] : c).replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
	}
	try { return new RegExp(`^${out}$`, flags); } catch { return null; }
}

// The names at the end of a glob's paths, one per brace alternative; null when the braces don't pair up. A backslash is an
// escape in ripgrep, but a separator on Windows: both readings count.
function lastSegments(glob) {
	const all = expandBraces(glob);
	const both = all && glob.includes('\\') ? [...all, ...expandBraces(glob.replace(/\\/g, '/')) ?? ['**']] : all;
	return both && both.map(g => g.split('/').at(-1));
}
const hits = (segment, name) => segment === '**' || (segmentRegExp(segment)?.test(name) ?? true);

// Whether a glob asks for .env files by name (`.env*`, `**/.e?v`, `{a.ts,.env}`), not merely as part of everything (`*`).
export function namesEnv(glob) {
	if (glob.startsWith('!')) return false;
	const last = lastSegments(glob);
	return !last || last.some(s => !/[*?[\\]/.test(s) ? secretName(s) : /^\.env(?=[.*?[\\])/i.test(s) || /^[.[\\]/.test(s) && SECRET_NAMES.some(n => hits(s, n)));
}

// Whether a content search narrowed by these globs can open an .env file, read the way ripgrep does: the last glob that
// matches a name decides, and a positive one brings back hidden and ignored files. `open`: whether a file no glob matches
// is searched too.
export function reachesEnv(globs, { open = false } = {}) {
	if (globs.some(namesEnv)) return true;
	return SECRET_NAMES.some(name => globs.reduce((hit, g) => {
		const out = g.startsWith('!'), pattern = out ? g.slice(1) : g;
		// An exclusion tied to one folder (`!config/.env`) leaves the .env files elsewhere.
		if (out && /[\\/]/.test(pattern.replace(/^(\*\*\/)+/, ''))) return hit;
		const last = lastSegments(pattern);
		if (!last) return !out || hit;
		return last.some(s => s !== '' && (out ? s === '**' || segmentRegExp(s, 's')?.test(name) : hits(s, name))) ? !out : hit;
	}, open));
}

// Glob filters as one string, split at spaces and at commas outside braces (Claude's Grep `glob`).
export function splitGlobs(text) {
	const out = [];
	let depth = 0, cur = '';
	for (const c of String(text)) {
		if (c === '{') depth++;
		else if (c === '}') depth--;
		if (/\s/.test(c) || c === ',' && depth <= 0) { if (cur) out.push(cur); cur = ''; } else cur += c;
	}
	if (cur) out.push(cur);
	return out;
}
