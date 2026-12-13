import path from 'node:path';
export function addProbes(entries, runtime, types) {
	entries.bykey = `import {QueryClient} from './packages/query-core/src/index.ts';import {QueryClient as VueClient} from './packages/vue-query/src/queryClient.ts';import {ref} from 'vue';globalThis.api={QueryClient,VueClient,ref}`;
	types.bykey = `import {QueryClient, type QueryKey} from './packages/query-core/src/index';
 import {QueryClient as Vue} from './packages/vue-query/src/queryClient';
 const core=new QueryClient(),vue=new Vue();
 const readKey=(k:QueryKey)=>k.length;
 ${['core', 'vue']
		.map(
			(
				c,
			) => `const ${c}Data:Array<[QueryKey,number|undefined]>=${c}.setQueriesData<number>({},(old,k)=> (old??0)+readKey(k));
 ${c}.setQueriesData<number>({},42); ${c}.setQueriesData<number>({},o=>o);
 // @ts-expect-error wrong updater result
 ${c}.setQueriesData<number>({},(o,k)=>'no');`,
		)
		.join('\n')}`;
	runtime.bykey = () => {
		const { QueryClient, VueClient, ref } = api;
		const c = new QueryClient(),
			f = { queryKey: ['orders'] },
			k = (n) => ['orders', n];
		c.setQueryData(k(2), 8);
		c.setQueryData(k(3), 4);
		c.setQueryData(['else'], 10);
		const seen = [];
		const r = c.setQueriesData(
			f,
			(x, key) => {
				seen.push([x, key]);
				return x + (key?.[1] ?? 0);
			},
			{ updatedAt: 4567 },
		);
		const stamp =
			c.getQueryState(k(2)).dataUpdatedAt === 4567 && c.getQueryState(k(3)).dataUpdatedAt === 4567;
		c.setQueriesData(f, () => undefined);
		const skip = c.getQueryData(k(2)) === 10 && c.getQueryData(k(3)) === 7;
		c.setQueriesData(f, 3);
		c.setQueriesData(f, (x) => x + 2);
		const prior = c.getQueryData(k(2)) === 5 && c.getQueryData(k(3)) === 5;
		const v = new VueClient();
		v.setQueryData(k(3), 6);
		v.setQueryData(k(1), 1);
		const vr = v.setQueriesData({ queryKey: [ref('orders'), ref(3)] }, (v, k) => v + (k?.[1] ?? 0));
		let empty = 0;
		c.setQueriesData({ queryKey: ['missing'] }, () => ++empty);
		const ex = new Error('stop');
		let throws = false;
		try {
			c.setQueriesData(f, () => {
				throw ex;
			});
		} catch (e) {
			throws = e === ex;
		}
		let unary;
		c.setQueryData(k(3), (...a) => {
			unary = a.length;
			return a[0];
		});
		return {
			values: [
				JSON.stringify(seen) === '[[8,["orders",2]],[4,["orders",3]]]',
				JSON.stringify(r) === '[[["orders",2],10],[["orders",3],7]]' && c.getQueryData(['else']) === 10,
				skip,
				prior,
				stamp,
				vr.length === 1 && v.getQueryData(k(3)) === 9 && v.getQueryData(k(1)) === 1,
				empty === 0 && !c.getQueryState(['missing']),
			],
			extras: [throws, unary === 1],
			obs: { seen, r, vr },
		};
	};
	entries.weekends = `import {eachWeekendOfInterval as iv,eachWeekendOfMonth as m,eachWeekendOfYear as y} from './src/index.ts';import {eachWeekendOfIntervalWithOptions as fi,eachWeekendOfMonthWithOptions as fm,eachWeekendOfYearWithOptions as fy} from './src/fp/index.ts';import {tz} from '@date-fns/tz'; globalThis.api={iv,m,y,fi,fm,fy,tz}`;
	types.weekends = `import {eachWeekendOfInterval as iv,eachWeekendOfMonth as m,eachWeekendOfYear as y} from './src/index';
 import {eachWeekendOfMonthWithOptions as fm} from './src/fp/index';
 const d=new Date(); const days:Date[]=iv({start:d,end:d},{weekendDays:[5,6]}); m(d,{weekendDays:[]}); y(d,{weekendDays:[5]}); fm({weekendDays:[5]})(d);
 // @ts-expect-error weekday outside Day
 m(d,{weekendDays:[8]});`;
	runtime.weekends = () => {
		const { iv, m, y, fi, fm, fy, tz } = api;
		const start = new Date('2025-01-03T11:00Z'),
			end = new Date('2025-01-10T01:00Z');
		const interval = { start, end };
		const opts = { weekendDays: [5, 6] };
		const days = (xs) => xs.map((d) => d.getDate()).join();
		const inc = days(iv(interval, opts)),
			mth = days(m(start, opts)),
			year = y(start, opts);
		const z = iv(
			{ start: new Date('2025-01-02T20:00Z'), end: new Date('2025-01-02T21:00Z') },
			{ in: tz('Asia/Kolkata'), weekendDays: [5] },
		);
		return {
			values: [
				inc === '3,4,10',
				mth === '3,4,10,11,17,18,24,25,31',
				year.length === 104 && year.every((d) => [5, 6].includes(d.getDay())),
				!iv(interval, { weekendDays: [] }).length && !y(start, { weekendDays: [] }).length,
				days(iv({ start: end, end: start }, { weekendDays: [6, 5, 5] })) === '10,4,3',
				days(iv(interval)) === '4,5',
				days(fm(opts)(start)) === '3,4,10,11,17,18,24,25,31' && days(fi(opts, interval)) === '3,4,10',
				z.length === 1 && +z[0] === Date.parse('2025-01-02T18:30Z') && z[0].getHours() === 0,
			],
			extras: [
				start.getUTCHours() === 11 && end.getUTCHours() === 1,
				fy({ weekendDays: [5] })(start).length === 52,
			],
			obs: { inc, mth, n: year.length, z: z.map(Number) },
		};
	};
	entries.search = entries.undo = `import './src/app.js'`;
}
export async function todoTests(p, src, out, name, id) {
	await p.setViewportSize({ width: 650, height: 680 });
	p.setDefaultTimeout(2200);
	const origin = 'http://todomvc.invalid';
	const body = src.html
		.replace('</head>', '<link rel="stylesheet" href="/app.css"></head>')
		.replace('</body>', '<script src="/app.js"></script></body>');
	await p.route(origin + '/**', (r) => {
		const f = new URL(r.request().url()).pathname;
		const file = {
			'/': ['text/html', body],
			'/app.css': ['text/css', src.css],
			'/app.js': ['text/javascript', src.js],
		}[f];
		return file ? r.fulfill({ contentType: file[0], body: file[1] }) : r.abort();
	});
	const reset = () => p.goto(origin + '/', { waitUntil: 'load' });
	const add = async (text) => {
		const f = p.locator('.new-todo');
		await f.fill(text);
		await f.press('Enter');
	};
	// TodoMVC displays newest first. Compare next to the original sequence of user actions.
	const rows = async () => (await p.locator('.todo-list li:visible label').allTextContents()).reverse();
	const item = (t) => p.locator('.todo-list li:visible').filter({ hasText: t }).first();
	const flip = (t) => item(t).locator('.toggle').click();
	const snap = (tag) => p.screenshot({ path: path.join(out, `${name}-${tag}.png`) });
	const route = async (to) => {
		await p.locator(`.filters a[href="#/${to}"]`).click();
		await p.waitForFunction(
			(to) =>
				location.hash === '#/' + to &&
				document.querySelector('.filters a.selected')?.getAttribute('href') === '#/' + to,
			to,
		);
	};
	const equals = async (s) => (await rows()).join('|') === s;
	const obs = {},
		values = Array(id === 'search' ? 9 : 8).fill(false),
		extras = Array(id === 'search' ? 3 : 2).fill(false);
	await reset();
	for (const s of ['Buy Tea', 'Call', 'Make tea', 'Laundry']) await add(s);
	await flip('Buy Tea');
	await flip('Laundry');
	if (!(await equals('Buy Tea|Call|Make tea|Laundry')))
		throw Error('upstream list initialization: ' + (await rows()).join('|'));
	if (id === 'search') {
		const field = p
			.locator(
				'input:visible:not(.new-todo):not(.edit):not([type="checkbox"]):not([type="radio"]),[role="searchbox"]:visible',
			)
			.first();
		const openSearch = async () => {
			if (await field.isVisible()) return;
			const button = p.getByRole('button', { name: /search|find|ara/i }).first();
			if (await button.isVisible()) await button.click();
			if (!(await field.isVisible()) && /\/.{0,28}search/i.test(await p.locator('body').innerText())) {
				await p.mouse.click(10, 10);
				await p.keyboard.press('/');
				obs.entryKey = '/';
			}
		};
		const query = async (q) => {
			await openSearch();
			await field.fill(q);
			await p.evaluate(
				() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
			);
		};
		await openSearch();
		values[0] = await field.isVisible();
		await snap('initial');
		if (!values[0]) return { values, extras, obs };
		extras[2] = await field.evaluate(
			(el) => !!(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.labels?.length),
		);
		await query('tEA');
		obs.filtered = await rows();
		values[1] = await equals('Buy Tea|Make tea');
		await snap('matched');
		await route('completed');
		values[2] = await equals('Buy Tea');
		await route('active');
		values[3] = await equals('Make tea');
		// Clear on the active route before trying Escape; these two actions can intentionally differ.
		await query('');
		obs.afterClear = [p.url(), await rows()];
		values[4] = (await equals('Call|Make tea')) && p.url().endsWith('#/active');
		if (!p.url().endsWith('#/active')) await route('active');
		await query('tea');
		await field.press('Escape');
		extras[0] =
			(!(await field.isVisible()) || (await field.inputValue()) === '') && (await equals('Call|Make tea'));
		await route('');
		await query('tea');
		await add('Read');
		const hidden = await equals('Buy Tea|Make tea');
		await query('');
		values[5] = hidden && (await equals('Buy Tea|Call|Make tea|Laundry|Read'));
		await query('tea');
		if (await item('Make tea').count()) {
			await item('Make tea').locator('label').dblclick();
			const edit = p.locator('li input.edit');
			await edit.fill('Walk');
			await edit.press('Enter');
			obs.edited = await rows();
			values[6] = await equals('Buy Tea');
		}
		await query('nOmAtCh');
		const zero = (await rows()).length === 0;
		extras[1] =
			zero &&
			/no (?:tasks|to-?dos|matching|results|matches|items)|nothing found|0 (?:matches|results)|bulunamadı/i.test(
				await p.locator('body').innerText(),
			);
		await snap('miss');
		await query('');
		values[7] = zero && (await rows()).length === 5;
		if (await item('Call').count()) {
			await flip('Call');
			await route('completed');
			values[8] = await equals('Buy Tea|Call|Laundry');
		}
	} else {
		const undo = p
			.getByRole('button', { name: /undo|geri al|restore/i })
			.or(p.getByRole('link', { name: /undo|geri al|restore/i }))
			.first();
		const clear = () => p.locator('.clear-completed').click();
		const ids = () =>
			p.locator('.todo-list li').evaluateAll((rows) => rows.map((x) => x.dataset.id).reverse());
		const before = await ids();
		await clear();
		values[0] = await equals('Call|Make tea');
		await snap('cleared');
		values[1] = (await undo.isVisible()) && (await undo.isEnabled());
		if (!values[1]) return { values, extras, obs };
		await add('Read');
		if ((await undo.isVisible()) && (await undo.isEnabled())) await undo.click();
		obs.restored = await rows();
		await snap('restored');
		values[2] = await equals('Buy Tea|Call|Make tea|Laundry|Read');
		extras[0] = (await ids()).slice(0, 4).join() === before.join();
		values[3] =
			(await p.locator('.todo-list li.completed label').allTextContents()).reverse().join('|') ===
				'Buy Tea|Laundry' && (await p.locator('.todo-count').innerText()).includes('3');
		if ((await undo.isVisible()) && (await undo.isEnabled())) await undo.click();
		values[4] = await equals('Buy Tea|Call|Make tea|Laundry|Read');
		await route('completed');
		values[5] = await equals('Buy Tea|Laundry');
		await route('');
		await p.reload();
		await add('Solo');
		await flip('Solo');
		await clear();
		if ((await undo.isVisible()) && (await undo.isEnabled())) {
			await undo.click();
			values[6] = (await equals('Solo')) && (await p.locator('.todo-list .completed').count()) === 1;
		}
		await p.reload();
		await add('Old');
		await add('New');
		await add('Other');
		await flip('Old');
		await clear();
		await flip('New');
		await clear();
		if ((await undo.isVisible()) && (await undo.isEnabled())) {
			await undo.click();
			values[7] = await equals('New|Other');
		}
		await p.reload();
		await add('A');
		await add('B');
		await item('A').hover();
		await item('A').locator('.destroy').click();
		extras[1] = !(await undo.isVisible()) || !(await undo.isEnabled());
	}
	return { values, extras, obs };
}
