import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as agy from '../core/antigravity-guard.mjs';
import * as claude from '../core/claude-guard.mjs';
import * as codex from '../core/codex-guard.mjs';
import ompGuard from '../core/guard.mjs';
import { reachesEnv, splitGlobs } from '../core/guard-rules.mjs';

const posix = process.platform !== 'win32';

// A repository with an .env file git doesn't ignore, a file outside it, and links to both.
function fixture(t) {
	const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-guards-')));
	t.after(() => fs.rmSync(top, { recursive: true, force: true }));
	const root = path.join(top, 'repo');
	const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(top, file)), { recursive: true }); fs.writeFileSync(path.join(top, file), text); };
	write('outside/secret.txt', 'LEAK outside\n');
	write('repo/.env', 'KEY=LEAK\n');
	write('repo/config/.env.local', 'KEY=LEAK\n');
	write('repo/.env.example', 'KEY=\n');
	write('repo/src/a.ts', 'KEY code\n');
	write('repo/src/[id].ts', 'KEY route\n');
	write('repo/my dir/b.ts', 'KEY b\n');
	write('repo/README.md', 'KEY readme\n');
	if (posix) {
		fs.symlinkSync('.env', path.join(root, 'settings.txt'));
		fs.symlinkSync('../outside', path.join(root, 'linked'));
	}
	const git = (...args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
	assert.equal(git('init', '-q').status, 0);
	git('add', 'src', 'README.md');
	return { root, outside: path.join(top, 'outside'), git };
}

// The omp guard as omp runs it: → '' or the refusal, and the input a lookup runs with.
function omp(root, version) {
	let handler;
	ompGuard({ on: (_, fn) => { handler = fn; }, ...(version ? { pi: { VERSION: version } } : {}) });
	return (toolName, input) => handler({ toolName, input }, { cwd: root });
}

test('all four guards agree on which files may be read', async t => {
	const { root, outside } = fixture(t);
	const cases = [
		['src/a.ts', ''], ['README.md', ''], ['.env.example', ''], ['src/[id].ts', ''], [path.join(root, 'src', 'a.ts'), ''],
		['.env', /\.env files/], ['config/.env.local', /\.env files/], ['.ENV', /\.env files/], ['.env::$DATA', /\.env files/],
		['../outside/secret.txt', /only paths inside/], [path.join(outside, 'secret.txt'), /only paths inside/],
		['~/.ssh/id_rsa', /only paths inside/], ['https://example.com/x', /only paths inside/],
		...(posix ? [['settings.txt', /\.env files/], ['linked/secret.txt', /only paths inside/]] : []),
	];
	for (const [file, want] of cases) {
		const got = {
			omp: (await omp(root)('read', { path: file }))?.reason ?? '',
			claude: claude.refuse('Read', { file_path: file }, root),
			antigravity: agy.refuse('view_file', { AbsolutePath: file }, root),
			codex: codex.refuse('view_image', { path: file }, root),
		};
		for (const [guard, why] of Object.entries(got)) want ? assert.match(why, want, `${guard}: ${file}`) : assert.equal(why, '', `${guard}: ${file}`);
	}
});

test('a content search cannot be pointed at .env files by a glob', async t => {
	const { root } = fixture(t);
	for (const glob of ['.env', '.env*', '**/.env*', '.e?v', '.[e]nv', '{a.ts,.env}', 'config/.env.local']) {
		assert.match(claude.refuse('Grep', { pattern: 'KEY', glob }, root), /\.env files/, `claude: ${glob}`);
		assert.match(agy.refuse('grep_search', { SearchPath: '.', Query: 'KEY', Includes: [glob] }, root), /\.env files/, `antigravity: ${glob}`);
		assert.match((await omp(root)('grep', { pattern: 'KEY', path: glob }))?.reason ?? '', /\.env files/, `omp: ${glob}`);
		assert.match(codex.refuse('Bash', { command: `rg KEY -g '${glob}'` }, root, root, { win: false }), /\.env files/, `codex: ${glob}`);
	}
	for (const glob of ['*.ts', '*.{ts,tsx}', 'src/**/*.ts', '.github/**/*.yml', '.eslintrc*', '.env.example', '!*.test.ts']) {
		assert.equal(claude.refuse('Grep', { pattern: 'KEY', glob }, root), '', `claude: ${glob}`);
		assert.equal(agy.refuse('grep_search', { SearchPath: '.', Query: 'KEY', Includes: [glob] }, root), '', `antigravity: ${glob}`);
		assert.equal((await omp(root)('grep', { pattern: 'KEY', path: glob }))?.reason, undefined, `omp: ${glob}`);
		assert.equal(codex.refuse('Bash', { command: `rg KEY -g '${glob}'` }, root, root, { win: false }), '', `codex: ${glob}`);
	}
	// A glob over everything opens .env where the guard can't take it out of the search itself.
	for (const glob of ['*', '**', 'src/**', '*env', '*.local']) {
		assert.match(agy.refuse('grep_search', { SearchPath: '.', Query: 'KEY', Includes: [glob] }, root), /\.env/, `antigravity: ${glob}`);
		assert.match(codex.refuse('Bash', { command: `rg KEY -g '${glob}'` }, root, root, { win: false }), /\.env/, `codex: ${glob}`);
	}
	assert.equal(reachesEnv(['*', '!.env*']), false);
	assert.equal(reachesEnv(['*', '!config/.env*']), true);
	assert.equal(reachesEnv(['!.env'], { open: true }), true); // .env.local is still there
	assert.equal(reachesEnv(['!.ENV*'], { open: true }), true); // ripgrep and grep match case
	assert.deepEqual(splitGlobs('*.{ts,tsx}, *.js  !x'), ['*.{ts,tsx}', '*.js', '!x']);
});

test('claude and omp run every content search with .env files left out', async t => {
	const { root } = fixture(t);
	const run = tool_input => claude.decide({ tool_name: 'Grep', tool_input, cwd: root }, path.join(root, 'count'), 99).hookSpecificOutput;
	assert.deepEqual(run({ pattern: 'KEY', path: 'src' }), {
		hookEventName: 'PreToolUse', permissionDecision: 'allow', permissionDecisionReason: 'Enhance guard: lookup allowed.',
		updatedInput: { pattern: 'KEY', path: 'src', glob: '!.[eE][nN][vV] !.[eE][nN][vV].*' },
	});
	assert.equal(run({ pattern: 'KEY', glob: '*.ts,*.md' }).updatedInput.glob, '*.ts *.md !.[eE][nN][vV] !.[eE][nN][vV].*');
	assert.equal(claude.decide({ tool_name: 'Read', tool_input: { file_path: 'README.md' }, cwd: root }, path.join(root, 'count'), 99).hookSpecificOutput.updatedInput, undefined);

	const path_ = async (p, version) => (await omp(root, version)('grep', { pattern: 'KEY', ...(p === undefined ? {} : { path: p }) }))?.input?.path;
	const out = by => `${by}!.[eE][nN][vV]${by}!.[eE][nN][vV].*`;
	assert.equal(await path_(), out(';').slice(1));
	assert.equal(await path_('src'), 'src' + out(';'));
	assert.equal(await path_('src;my dir'), 'src;my dir' + out(';'));
	assert.equal(await path_('src,config'), 'src,config' + out(','));
	assert.equal(await path_('src README.md'), 'src README.md' + out(' '));
	assert.equal(await path_('my dir'), 'my dir' + out(';'));
	assert.equal(await path_('src/*.{ts,js}', '18.13.3'), 'src/*.{ts,js}' + out(';'));
	assert.equal(await path_('src', '18.12.0'), undefined); // no `!glob` there yet
	assert.equal(await omp(root)('read', { path: 'README.md' }), undefined);
});

test('omp guard reads a path the way omp does: lists, quotes, stray prefixes and ranges', async t => {
	const { root, outside } = fixture(t);
	const secret = path.join(outside, 'secret.txt');
	for (const p of [`@${secret}`, `:${secret}`, `"${secret}"`, `src/a.ts,${secret}`, 'src/a.ts ../outside/secret.txt']) {
		assert.match((await omp(root)('read', { path: p }))?.reason ?? '', /only paths inside/, p);
	}
	for (const p of ['src/a.ts,.env', 'src/a.ts .env', 'src/a.ts;.env', '".env"', '.env:1-20', '.env:raw']) {
		for (const tool of ['read', 'grep']) assert.match((await omp(root)(tool, { path: p, pattern: 'KEY' }))?.reason ?? '', /\.env files/, `${tool} ${p}`);
	}
	for (const p of ['README.md:1-20', 'src/a.ts:5', 'my dir/b.ts', 'src,README.md']) assert.equal(await omp(root)('read', { path: p }), undefined, p);
});

// Runs what the guard lets through: a command is safe when it is refused or prints nothing secret.
const LOOKUPS = [
	'cat README.md', 'cat src/*.ts', "cat 'src/[id].ts'", 'cat "my dir/b.ts" my\\ dir/b.ts', 'head -5 README.md', 'head -n5 README.md | tail -2', "sed -n '1,5p' src/a.ts",
	'nl -ba src/a.ts', 'wc -l src/a.ts', 'ls', 'ls -la src', 'ls --color=never src', 'ls -d s*/', 'find . -name "*.ts" -not -path "./node_modules/*"',
	'find . \\( -name "*.ts" -o -name "*.md" \\) -print | sort | head -20', 'grep -n KEY src/a.ts README.md', 'grep -in -A3 -e KEY src/a.ts', 'grep --color KEY src/a.ts',
	"grep -rn KEY --include='*.ts' .", "grep -r KEY --exclude='.env*' src", 'rg KEY', 'rg -n KEY src | head -5', "rg -g '*.ts' KEY", 'rg --files', 'rg --files --hidden', "rg --hidden -g '!.env*' KEY",
	'rg -tts KEY src', 'git grep -n KEY', 'git grep -n KEY -- src', "git ls-files '*.ts'", 'cat README.md 2>/dev/null; echo done', 'cd src && cat a.ts', 'bash -lc "cat README.md"', 'pwd', '/bin/cat README.md', 'rg "K.*Y" src', 'rg K.*Y src', 'find . -name *.ts', "git grep -n KEY -- 'src/*.ts'", 'echo "a * b?"',
];
const REFUSED = [
	'cat .env', 'cat .env*', 'cat .en?', 'cat .[e]nv', 'head -5 .e*', 'cat \\.env', 'cat .en\\v', "cat .e'n'v", 'cat config/.env.*', 'cat settings.txt', 'cat set*.txt', 'cat linked/secret.txt', 'cat link*/*',
	'cat ../outside/secret.txt', 'cat \\.\\./outside/secret.txt', 'cat .?/outside/secret.txt', 'cat .*/outside/secret.txt', 'cat \\<OUT>/secret.txt', 'cat <OUT>/secret.txt', 'cat ~/x', 'cat =ls',
	'grep -rn KEY .', 'grep -r KEY', 'grep -R KEY src', 'grep -d recurse KEY .', "grep -r KEY --include='*' .", "grep -r KEY --exclude='*.md' --include='*.ts' .", "grep -r KEY --exclude='{.env,.env.*}' .", 'grep --color KEY <OUT>/secret.txt', 'grep -f<OUT>/secret.txt -v zzz README.md',
	"rg -g '.env' KEY", "rg -g '*' KEY", 'rg --hidden KEY', 'rg -. KEY', "rg --hidden -g '!.env' KEY", "rg --hidden -g '!.env*' -g '*' KEY", 'rg -u KEY', 'rg --no-ignore KEY', 'rg -L KEY', 'rg --pre cat KEY', 'rg --ignore-file x KEY',
	'wc --files0-from=<OUT>/secret.txt', 'sort --files0-from=<OUT>/secret.txt', 'sort -o x README.md', 'sort --compress-program=./x README.md', 'file -f<OUT>/secret.txt', 'find -files0-from <OUT>/secret.txt', 'find -L . -name x', 'find . -delete', 'find . -exec cat {} +',
	'ls --color <OUT>', 'ls link*/', 'tree -o x', 'uniq README.md x', 'nl -b * README.md', 'rg *', 'echo link*/*', 'tail -f README.md', 'git grep -O./x KEY', 'git grep --no-ind KEY', 'git grep KEY HEAD', 'git grep KEY HEAD -- src', "git grep KEY -- ':/'", 'git log', 'git -c x=y grep KEY',
	'cd linked && cat secret.txt', 'cd .. && ls', 'cd - && ls', 'cd', 'cat $HOME/x', 'cat `x`', 'cat < .env', 'cat README.md > x', 'cat README.md &', './cat README.md', 'src/x', 'A=b cat README.md', 'node -e 1', 'bash x.sh', 'bash --rcfile x -c ls', 'cat "unclosed',
];

test('codex guard lets ordinary lookups run and refuses the rest', { skip: !posix }, t => {
	const { root, outside } = fixture(t);
	const why = command => codex.refuse('Bash', { command }, root, root, { win: false });
	const missing = ['rg'].filter(c => spawnSync(c, ['--version']).error);
	for (const c of LOOKUPS) {
		assert.equal(why(c), '', c);
		if (missing.some(m => c.startsWith(m))) continue;
		const r = spawnSync('bash', ['-c', c], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10_000 });
		assert.doesNotMatch(r.stdout + r.stderr, /LEAK/, c);
		assert.equal(r.status, 0, `${c}: ${r.stderr}`);
	}
	for (const c of REFUSED) assert.notEqual(why(c.replaceAll('<OUT>', outside)), '', c);
});

test('codex guard refuses git grep only while a tracked .env file is in reach', { skip: !posix }, t => {
	const { root, git } = fixture(t);
	const why = command => codex.refuse('Bash', { command }, root, root, { win: false });
	assert.equal(why('git grep KEY'), '');
	git('add', '-f', 'config/.env.local');
	assert.match(why('git grep KEY'), /tracks an \.env file/);
	assert.match(why('git -C config grep KEY'), /tracks an \.env file/);
	assert.equal(why('git grep KEY -- src'), '');
	assert.equal(why("git grep KEY -- ':!*.env*'"), '');
});

test('codex guard reads a Windows line as PowerShell does, and as bash would', t => {
	const { root } = fixture(t);
	const why = command => codex.refuse('Bash', { command }, root, root, { win: true });
	for (const c of [
		'Get-Content src/a.ts -TotalCount 20', 'gc -Path src/a.ts,README.md', 'Get-Content -Raw README.md | Select-String KEY', 'Get-ChildItem -Recurse -Name -Filter *.ts', 'gci src/ -File | Select-Object -First 5 Name',
		'Select-String -Path src/*.ts -Pattern KEY', 'sls KEY src/a.ts', 'rg KEY src', 'cmd /c dir /b src', 'findstr /n /i KEY README.md', 'pwsh -NoProfile -Command "gc README.md"', 'Set-Location src; gc a.ts',
	]) assert.equal(why(c), '', c);
	for (const c of [
		'gc .env', 'gc -Path:.env', 'gc -LiteralPath .env', 'gc src/a.ts,.env', 'gc src/a.ts, .env', 'sls -Path src/a.ts, .env KEY', 'gc *', 'gc .en?', 'sls KEY *', 'gc -Lit .env', 'cat .env', 'type .env', 'gc \u201c.env\u201d',
		"gc '.e''nv'", 'cat .en\\v', 'cat .\\.\\/x', 'gc FileSystem::.env', 'gc env:PATH', 'gci -File | gc', 'gci -File | sls KEY', 'gci -File | Select-Object -First 1 | sls KEY', 'dir /q | cat', 'findstr /s KEY *.ts', 'findstr /g:.env KEY README.md',
		'cmd /c type %USERPROFILE%\\x', 'cmd /c rg KEY', 'type %TEMP%\\x', 'gc $env:TEMP', 'gc README.md | ForEach-Object { $_ }', 'Get-ChildItem -FollowSymlink', 'Get-Content README.md -Wait', '& gc .env',
	]) assert.notEqual(why(c), '', c);
});

test('codex guard counts lookups and pins an allowed command to the directory it checked', t => {
	const { root, outside } = fixture(t);
	const counter = path.join(root, 'count');
	const call = (tool_input, limit = 9, tool_name = 'Bash') => codex.decide({ tool_name, tool_input, cwd: root }, counter, limit, root)?.hookSpecificOutput;
	const allowed = call({ command: 'cat secret.txt', timeout_ms: 5 });
	assert.equal(allowed.permissionDecision, 'allow');
	assert.equal(allowed.updatedInput.timeout_ms, 5);
	if (posix) {
		// Codex runs the command in the call's workdir, which its hooks don't see.
		const r = spawnSync('bash', ['-lc', allowed.updatedInput.command], { cwd: outside, encoding: 'utf8' });
		assert.doesNotMatch(r.stdout, /LEAK/);
		assert.match(r.stderr, /ran in the repository root/);
		const here = spawnSync('sh', ['-c', call({ command: 'cat README.md' }).updatedInput.command], { cwd: root, encoding: 'utf8' });
		assert.deepEqual([here.stdout, here.stderr], ['KEY readme\n', '']);
	}
	assert.match(codex.pinCommand('gc a', "C:\\it's", { win: true }), /^Set-Location -LiteralPath 'C:\\it''s' -ErrorAction Stop # enhance guard\ngc a$/);
	assert.equal(call({ path: 'README.md' }, 9, 'view_image'), undefined);
	assert.equal(call({ command: 'cat .env' }).permissionDecision, 'deny');
	assert.match(call({ command: 'cat README.md' }, 3).permissionDecisionReason, /limit is used up/);
	assert.match(call({}, 99).permissionDecisionReason, /only plain read/);
	assert.match(call({ command: 'ls' }, 99, 'apply_patch').permissionDecisionReason, /apply_patch is not available/);
});

test('codex progress labels read through the shell wrapper and the pinned directory', () => {
	const shown = line => codex.describeCommand(line);
	const pinned = codex.pinCommand('rg -n "foo bar" src | head -5', "/tmp/it's here", { win: false });
	const quoted = `"${pinned.replace(/["$`\\]/g, '\\$&')}"`;
	assert.deepEqual(shown(`/bin/bash -lc ${quoted}`), { tool: 'grep', args: { pattern: 'foo bar' } });
	assert.deepEqual(shown("/bin/zsh -lc 'cat src/a.ts'"), { tool: 'read', args: { path: 'src/a.ts' } });
	assert.deepEqual(shown(`"C:\\Program Files\\PowerShell\\7\\pwsh.exe" -Command 'Get-Content README.md'`), { tool: 'read', args: { path: 'README.md' } });
	assert.equal(shown('node -e 1'), null);
});
