// Replay recorded answers without invoking a model or replacing the published results.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import ts from 'typescript';
import { runtime, entries, typeCases, extraTypes } from './probes.mjs';
import { chartTests } from './legend.mjs';
import { addProbes, todoTests } from './unseen.mjs';
import { addFresh } from './fresh.mjs';
addProbes(entries, runtime, typeCases);
addFresh(entries, runtime, typeCases);
const base = import.meta.dirname,
	here = (...a) => path.resolve(base, ...a),
	out = here('replay');
if (!fs.existsSync(here('fixtures'))) throw Error('Run prepare.py in the unpacked projects directory first.');
fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(here(f), 'utf8'));
const sets = {
	cases: ['raw', 'prior', 'published', 'v1', 'v2', 'v3', 'v4'],
	unseen: ['raw', 'v3', 'v4'],
	fresh: ['raw', 'v4'],
};
const cases = Object.entries(sets).flatMap(([set, arms]) =>
	read(`${set}.json`)
		.filter((c) => !c.control)
		.map((c) => ({ ...c, arms })),
);
const requested = process.argv.slice(2);
for (const id of requested) {
	if (!cases.some((c) => c.id === id)) throw Error(`Unknown task: ${id}`);
}

function overlay(repo, answer) {
	const files = new Map();
	if (!answer) return files;
	const changes = JSON.parse(answer.text);
	if (!changes.edits?.length) throw Error('No edits returned');
	for (const e of changes.edits) {
		if (!e || typeof e.file !== 'string' || typeof e.old !== 'string' || typeof e.new !== 'string')
			throw Error('bad document');
		const f = path.resolve(repo, e.file),
			rel = path.relative(repo, f).replaceAll('\\', '/');
		if (rel.startsWith('..') || path.isAbsolute(rel) || !/^(?:src|packages|docs|test)\//.test(rel))
			throw Error('Out of scope: ' + rel);
		if (/(?:^test\/|\.spec\.|\.test\.|\/__tests__\/)/.test(rel) && !fs.existsSync(f))
			throw Error('New test file: ' + rel);
		const exists = files.has(f) || fs.existsSync(f);
		if (!e.old) {
			if (exists) throw Error('new file exists ' + rel);
			files.set(f, e.new);
			continue;
		}
		if (!exists) throw Error('missing file ' + rel);
		const source = files.get(f) ?? fs.readFileSync(f, 'utf8').replaceAll('\r\n', '\n');
		const find = e.old.replaceAll('\r\n', '\n');
		const at = source.indexOf(find);
		if (at < 0 || source.lastIndexOf(find) !== at)
			throw Error((at < 0 ? 'Not found: ' : 'Ambiguous: ') + rel + ' ' + JSON.stringify(e.old.slice(0, 115)));
		files.set(f, source.slice(0, at) + e.new + source.slice(at + find.length));
	}
	return files;
}
const cached = new Map();
function typeCheck(repo, patch, source, details = false) {
	const probe = path.join(repo, '__accept__.ts');
	const opts = {
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		module: ts.ModuleKind.ESNext,
		target: ts.ScriptTarget.ES2022,
		noEmit: true,
		skipLibCheck: true,
		strict: true,
		allowJs: true,
		checkJs: false,
		types: ['node'],
		typeRoots: [here('node_modules', '@types')],
		baseUrl: repo,
		paths: { '@tanstack/query-core': ['packages/query-core/src/index.ts'] },
	};
	const host = ts.createCompilerHost(opts);
	const fileExists = host.fileExists,
		readFile = host.readFile;
	const resolve = (file) => path.resolve(file);
	host.fileExists = (f) => resolve(f) === probe || patch.has(resolve(f)) || fileExists(f);
	host.readFile = (f) => {
		const name = resolve(f);
		if (name === probe) return source;
		if (patch.has(name)) return patch.get(name);
		if (cached.has(name)) return cached.get(name);
		const s = readFile(f);
		if (s !== undefined) cached.set(name, s);
		return s;
	};
	const dirExists = host.directoryExists;
	host.directoryExists = (dir) =>
		dirExists(dir) || [...patch.keys()].some((f) => f.startsWith(path.resolve(dir) + path.sep));
	const program = ts.createProgram([probe], opts, host);
	const diagnostics = ts
		.getPreEmitDiagnostics(program)
		.filter(
			(d) =>
				!d.file || resolve(d.file.fileName) === probe || (!details && patch.has(resolve(d.file.fileName))),
		);
	return diagnostics
		.map(
			(d) =>
				(d.file ? path.relative(repo, d.file.fileName) : 'global') +
				':' +
				d.code +
				' ' +
				ts.flattenDiagnosticMessageText(d.messageText, ' ').slice(0, 200),
		)
		.slice(0, 8);
}
async function bundle(repo, id, files) {
	const options = {
		absWorkingDir: repo,
		stdin: { contents: entries[id], resolveDir: repo, loader: 'ts' },
		format: 'iife',
		bundle: true,
		platform: 'browser',
		write: false,
		logLevel: 'silent',
		define: {
			'process.env.NODE_ENV': '"production"',
			__VUE_PROD_DEVTOOLS__: 'false',
			__VUE_OPTIONS_API__: 'true',
			__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
		},
		alias: { '@tanstack/query-core': path.join(repo, 'packages/query-core/src/index.ts') },
		plugins: [
			{
				name: 'patch-view',
				setup(b) {
					b.onResolve({ filter: /^\./ }, (args) => {
						const p = path.resolve(args.resolveDir, args.path);
						for (const f of [p, p.replace(/\.js$/, '.ts'), p + '.ts', p + '.js', path.join(p, 'index.ts')])
							if (files.has(f)) return { path: f };
					});
					b.onLoad({ filter: /\.(?:[cm]?[tj]sx?|css)$/ }, (args) => {
						const f = path.resolve(args.path);
						if (files.has(f))
							return { contents: files.get(f), loader: f.split('.').pop(), resolveDir: path.dirname(f) };
					});
				},
			},
		],
	};
	if (id === 'search' || id === 'undo') {
		options.define['module.hot'] = 'false';
		options.outdir = 'out';
		const outputs = (await build(options)).outputFiles;
		const page = path.join(repo, 'src/index.html');
		return {
			html: files.get(page) ?? fs.readFileSync(page, 'utf8'),
			js: outputs.find((f) => f.path.endsWith('.js')).text,
			css: outputs.find((f) => f.path.endsWith('.css'))?.text ?? '',
		};
	}
	return (await build(options)).outputFiles[0].text;
}
function documented(id, files) {
	const docs = [...files].filter(([f, _]) => f.endsWith('.md')).map(([f, x]) => x);
	if (id === 'legend') return docs.some((s) => s.includes('maxItems') && /legend/i.test(s));
	if (id === 'filters') return docs.some((s) => /meta/i.test(s) && /mutation/i.test(s) && /query/i.test(s));
}
const browser = await chromium.launch({
	executablePath: process.env.CHROME_EXE,
	headless: true,
	chromiumSandbox: true,
});
let checked = 0;
const json = (name, v) => fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(v, null, 2));
async function assess(c, name, answer) {
	const repo = here('fixtures', c.repo),
		id = c.id;
	const errors = [];
	let values = [],
		extras = [],
		observations = {},
		names = [],
		types = [],
		optTypes = [],
		phase = 'apply',
		exactPatch = false;
	try {
		const patch = overlay(repo, answer);
		exactPatch = true;
		names = [...patch.keys()].map((f) => path.relative(repo, f).replaceAll('\\', '/'));
		phase = 'build';
		const src = await bundle(repo, id, patch);
		const ui = c.repo === 'todomvc';
		phase = 'types';
		if (!ui) types = typeCheck(repo, patch, typeCases[id]);
		if (extraTypes[id]) optTypes = typeCheck(repo, patch, extraTypes[id], true);
		phase = 'runtime';
		const page = await browser.newPage({ timezoneId: 'UTC', serviceWorkers: 'block', locale: 'en-US' });
		page.setDefaultTimeout(5000);
		try {
			page.on('pageerror', (e) => errors.push('page: ' + e.message.slice(0, 140)));
			await page.route('**/*', (r) => r.abort());
			if (!ui) await page.addScriptTag({ content: src });
			const data = ui
				? await todoTests(page, src, out, name, id)
				: id === 'legend'
					? await chartTests(page, out, name)
					: await page.evaluate(runtime[id]);
			values = data.values;
			extras = data.extras;
			observations = data.obs;
			if (!ui) values.push(types.length === 0);
			if (id === 'fractions')
				observations.basicOffsetProbe = await page.evaluate(() =>
					[{}, { fractionDigits: 2 }].map((o) =>
						api.formatISO(new Date('2025-01-02T03:04:05.987Z'), {
							format: 'basic',
							in: api.tz('Europe/Athens'),
							...o,
						}),
					),
				);
			if (id === 'filters' || id === 'legend') values.push(documented(id, patch));
			if (extraTypes[id]) extras.push(optTypes.length === 0);
			if (values.length !== c.required.length || extras.length !== c.extra.length)
				throw Error('scoring schema');
		} finally {
			await page.close();
		}
	} catch (e) {
		errors.push(phase + ': ' + e.message.replaceAll(base, '').slice(0, 430));
	}
	const paired = (labels, ok) => Object.fromEntries(labels.map((l, i) => [l, ok[i] === true]));
	const ok = values.filter(Boolean).length,
		extra = extras.filter(Boolean).length;
	const row = {
		case: c.id,
		name,
		files: names,
		exactPatch,
		errors,
		types,
		optTypes,
		passed: ok === c.required.length && !errors.length,
		ok,
		total: c.required.length,
		extra,
		optional: c.extra.length,
		required: paired(c.required, values),
		extras: paired(c.extra, extras),
		observations,
	};
	json(name, row);
	// Check every label, including failed cases. Compiler paths and error text vary by OS.
	const verdict = (r) => [r.exactPatch, r.passed, r.required, r.extras, r.errors.map((s) => s.split(':')[0])];
	assert.deepEqual(verdict(row), verdict(read(`results/${name}.json`)), `Replay differs for ${name}`);
	checked++;
	console.log(
		name,
		`${ok}/${c.required.length}`,
		`+${extra}`,
		names.length,
		'files',
		errors.length ? errors[0] : '',
		types[0] ?? '',
	);
	return row;
}
try {
	for (const c of cases) {
		if (requested.length && !requested.includes(c.id)) continue;
		const untouched = await assess(c, c.id + '-upstream');
		if (untouched.errors.length || untouched.passed) throw Error(c.id + ' upstream control invalid');

		for (const v of c.arms) {
			for (const i of [1, 2]) {
				const name = `${c.id}-${v}-${i}`;
				await assess(c, name, read(`answers/${name}-product.json`));
			}
		}

		// Historical diagnostics, deliberately separate from the strict comparison.
		if (c.id === 'hydrate') {
			const ref = {
				edits: [
					{
						file: 'packages/query-core/src/hydration.ts',
						old: '        query.setState({\n          ...serializedState,',
						new: '        if (meta !== undefined) query.setOptions({ ...query.options, meta })\n        query.setState({\n          ...serializedState,',
					},
				],
			};
			await assess(c, 'hydrate-ordering-control', { text: JSON.stringify(ref) });
		}
		if (c.id === 'filters') {
			const { text } = read('answers/filters-prior-1-product.json');
			await assess(c, 'filters-prior-1-json-only', {
				text: text.slice(text.search(/\{\s*"edits"\s*:/), text.lastIndexOf('}') + 1),
			});
		}
	}
	console.log(`${checked} recorded verdicts reproduced (including controls and diagnostics)`);
} finally {
	await browser.close();
}
