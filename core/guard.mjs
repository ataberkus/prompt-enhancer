import * as fs from 'node:fs';
import * as path from 'node:path';
const LIMIT = Number(process.env.PROMPT_ENHANCER_LOOKUP_LIMIT) || 9, ALLOWED = new Set(['read', 'grep', 'glob']);
const OUTSIDE = 'Enhance guard: only paths inside this repository can be looked up; keep the reference as the user wrote it.';
const ENV_FILE = 'Enhance guard: .env files are not looked up.';
const SECRET = /^\.env(?:\.(?!example$|sample$|template$|dist$)[^\\/]*)?$/i;
const EXCLUDE_ENV = ['!.[eE][nN][vV]', '!.[eE][nN][vV].*'];
function real(p) {
 let cur = p; const rest = [];
 for (;;) { try { return path.join(fs.realpathSync.native(cur), ...rest); } catch { const up = path.dirname(cur); if (up === cur) return p; rest.unshift(path.basename(cur)); cur = up; } }
}
function inside(root, p) { const rel = path.relative(root, p); return rel === '' || rel.split(/[\\/]/)[0] !== '..' && !path.isAbsolute(rel); }
function secret(p) { const name = p.split(/[\\/]/).filter(Boolean).at(-1) ?? ''; return SECRET.test(name) || SECRET.test(name.replace(/:.*$/, '').replace(/[ .]+$/, '')); }
function isDirectory(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
function refusePath(t, root) {
 if (/^[a-z][a-z0-9+.-]+:/i.test(t) || t.startsWith('~')) return OUTSIDE;
 if (t.split(/[\\/]/).includes('..')) return OUTSIDE;
 if (secret(t)) return ENV_FILE;
 const whole = path.resolve(root, t), file = real(fs.existsSync(whole) ? whole : path.resolve(root, t.replace(/[*?[{].*$/, '') || '.'));
 if (!inside(root, file)) return OUTSIDE;
 return secret(file) && !isDirectory(file) ? ENV_FILE : ''; // a link with a harmless name
}
// A grep path such as `.env*` or `src/{a.ts,.env}`.
function namesEnv(t) {
 return [...t.matchAll(/([^\\/{},]+)(?=$|[{},])/g)].some(([, p]) => {
  if (!/^[.[]/.test(p)) return false;
  try { const re = new RegExp('^' + p.replace(/[.+^$()|]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); return ['.env', '.env.local'].some(n => re.test(n)); } catch { return true; }
 });
}
// omp splits a path at `;`, `,` and spaces, drops quotes and a stray `@` or `:` in front, and reads `:10-20` and `:raw` at
// the end as a range: each spelling is checked.
function refuse(tool, input, root) {
 if (!ALLOWED.has(tool)) return 'Enhance guard: ' + tool + ' is not available here.';
 if (tool === 'grep' && input.gitignore === false) return 'Enhance guard: ignored files are not searched.';
 const raw = [input.path, input.paths].flat().filter(p => typeof p === 'string');
 const spelled = raw.flatMap(p => [p, ...p.split(';'), ...p.split(/[;,\s]+/)]).flatMap(p => [p, p.replace(/^["'@:\s]+|["'\s]+$/g, '')]);
 for (let t of new Set(spelled.map(p => p.trim().replace(/(?::(?:raw|img|conflicts|-?\d[\d,+-]*))+$/, '')))) {
  if (!t || tool === 'grep' && t.startsWith('!')) continue;
  const why = refusePath(t, root) || (tool === 'grep' && namesEnv(t) ? ENV_FILE : '');
  if (why) return why;
 }
 return '';
}
// omp's grep searches hidden files, so a repository's .env is read unless git ignores it: every grep leaves .env files out,
// with a list separator that keeps the list the model wrote.
function withoutEnv(p, root) {
 if (Array.isArray(p)) return [...p, ...EXCLUDE_ENV];
 const t = String(p ?? '').trim().replace(/^"(.*)"$/, '$1');
 const by = t.includes(';') || fs.existsSync(path.resolve(root, t)) ? ';' : /,(?![^{]*\})/.test(t) ? ',' : /\s/.test(t) ? ' ' : ';';
 return [...(t ? [t] : []), ...EXCLUDE_ENV].join(by);
}
export default function (pi) {
 let calls = 0;
 const version = /^(\d+)\.(\d+)/.exec(pi.pi?.VERSION ?? ''), excludes = !version || +version[1] > 18 || +version[1] === 18 && +version[2] >= 13; // `!glob` came with omp 18.13
 pi.on('tool_call', async (event, ctx) => {
  if (++calls > LIMIT) return { block: true, reason: 'Enhance guard: the lookup limit is used up; write the prompt with what you found.' };
  const root = real(ctx?.cwd || process.cwd()), input = event.input || {}, why = refuse(event.toolName, input, root);
  if (why) return { block: true, reason: why };
  return event.toolName === 'grep' && excludes ? { input: { ...input, path: withoutEnv(input.path, root) } } : undefined;
 });
}
