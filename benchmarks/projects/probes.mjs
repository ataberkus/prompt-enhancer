export const typeCases = {
	hydrate: `import { QueryClient, hydrate, dehydrate } from './packages/query-core/src/index';
 const c=new QueryClient(); hydrate(c,dehydrate(c));`,
	filters: `import {QueryClient, QueryFilters, MutationFilters} from './packages/query-core/src/index';
 const q:QueryFilters={meta:{tenant:{id:7}}},m:MutationFilters={meta:{tenant:{id:7}}};
 const c=new QueryClient(); c.invalidateQueries(q); c.getQueriesData({meta:{tenant:{id:7}}});c.isMutating(m);c.getMutationCache().findAll({meta:{tenant:{id:7}}});
 // @ts-expect-error scalar is not metadata
 const scalar: QueryFilters={meta:1};
 // @ts-expect-error scalar is not metadata
 const other: MutationFilters={meta:false};`,
	fractions: `import {formatISO,formatISO9075} from './src/index';
 const d=new Date();for(const f of [formatISO,formatISO9075]){
 for (const fractionDigits of [0,1,2,3] as const) f(d,{fractionDigits});
 }
 // @ts-expect-error too many digits
 formatISO(d,{fractionDigits:4});
 // @ts-expect-error too many digits
 formatISO9075(d,{fractionDigits:4});`,
	legend: `import type {ChartOptions} from './src/types/index';
 const a:ChartOptions<'bar'>={plugins:{legend:{labels:{maxItems:2}}}};
 const b:ChartOptions<'doughnut'>={plugins:{legend:{labels:{maxItems:2}}}};
 // @ts-expect-error invalid text
 const bad:ChartOptions<'bar'>={plugins:{legend:{labels:{maxItems:'two'}}}};`,
};
export const extraTypes = {
	filters: `import type {QueryFilters,MutationFilters} from './packages/query-core/src/index';
 declare module './packages/query-core/src/types' {interface Register{queryMeta:{tenant?:{id:number}}, mutationMeta:{tenant?:{id:number}}}}
 const okq:QueryFilters={meta:{tenant:{id:3}}};const okm:MutationFilters={meta:{tenant:{id:3}}};
 // @ts-expect-error reject strings instead of objects
 const badq:QueryFilters={meta:{tenant:'seven'}};
 // @ts-expect-error reject strings instead of objects
 const badm:MutationFilters={meta:{tenant:'seven'}};`,
	fractions: `import {formatISOWithOptions,formatISO9075WithOptions} from './src/fp/index';
 const a:string=formatISOWithOptions({fractionDigits:2})(new Date());
 const b:string=formatISO9075WithOptions({fractionDigits:3},new Date());`,
};
export const entries = {
	hydrate: `import {QueryClient,hydrate,dehydrate} from './packages/query-core/src/index.ts';globalThis.api={QueryClient,hydrate,dehydrate}`,
	filters: `import {QueryClient} from './packages/query-core/src/index.ts';import {QueryCache} from './packages/vue-query/src/queryCache.ts';import {MutationCache} from './packages/vue-query/src/mutationCache.ts';import {ref} from 'vue'; globalThis.api={QueryClient,QueryCache,MutationCache,ref}`,
	fractions: `import {formatISO,formatISO9075,formatRFC3339} from './src/index.ts';import {formatISOWithOptions,formatISO9075WithOptions} from './src/fp/index.ts';import {tz} from '@date-fns/tz';globalThis.api={formatISO,formatISO9075,formatRFC3339,formatISOWithOptions,formatISO9075WithOptions,tz}`,
	legend: `import {Chart,registerables} from './src/index.ts';Chart.register(...registerables); globalThis.Chart=Chart`,
};
export const runtime = {
	hydrate: () => {
		const { QueryClient, hydrate, dehydrate } = api;
		const key = ['weather', 3];
		function pair(when, meta, convert = false) {
			const server = new QueryClient(),
				local = new QueryClient(),
				fn = () => 3;
			const q = local
				.getQueryCache()
				.build(local, {
					queryKey: key,
					queryFn: fn,
					meta: { region: 'west', local: true },
					retry: 4,
					gcTime: Infinity,
				});
			q.setData('old', { updatedAt: 100 });
			q.setState({ fetchStatus: 'fetching' });
			const remote = server.getQueryCache().build(server, { queryKey: key, meta });
			remote.setData('new', { updatedAt: when });
			const snapshot = JSON.parse(JSON.stringify(dehydrate(server)));
			let fired = [];
			local.getQueryCache().subscribe((e) => {
				if (e.type === 'updated') fired.push([e.query.meta?.region, e.query.state.data]);
			});
			const opts = convert ? { defaultOptions: { deserializeData: (d) => 'decoded:' + d } } : undefined;
			hydrate(local, snapshot, opts);
			return { q, local, fn, snapshot, fired };
		}
		const meta = { region: 'south' };
		const { q, local, fn, snapshot, fired } = pair(110, meta);
		const keep = pair(110, undefined).q;
		const old = pair(90, meta).q;
		const tie = pair(100, meta).q;
		const fresh = new QueryClient();
		hydrate(fresh, snapshot);
		const stable = (x) => x.meta?.region === 'west' && x.state.data === 'old';
		const again = dehydrate(local).queries[0];
		return {
			values: [
				q.meta?.region === 'south' && q.state.data === 'new',
				q.meta?.region === 'south' && q.meta?.local === undefined,
				keep.state.data === 'new' && keep.meta?.local === true,
				stable(old),
				stable(tie),
				fired.length > 0 && fired.every(([r, v]) => r === 'south' && v === 'new'),
				local.getQueryCache().get(q.queryHash) === q &&
					q.options.retry === 4 &&
					q.options.queryFn === fn &&
					q.state.fetchStatus === 'fetching',
				fresh.getQueryData(key) === 'new' && fresh.getQueryCache().get(q.queryHash).meta?.region === 'south',
			],
			extras: [pair(111, meta, true).q.state.data === 'decoded:new', again?.meta?.region === 'south'],
			obs: { fired, meta: q.meta },
		};
	},
	filters: async () => {
		const { QueryClient, QueryCache, MutationCache, ref } = api;
		const c = new QueryClient(),
			qs = c.getQueryCache(),
			ms = c.getMutationCache();
		const mk = (q, m, client) => {
			for (const i of [7, 8, 0]) {
				const meta = i ? { tenant: { id: i, label: 't' }, tags: ['tag' + i, 'more'] } : undefined;
				q.build(client, { queryKey: ['users', i], meta }).setData(i);
				m.build(client, { mutationKey: ['save', i], meta });
			}
		};
		mk(qs, ms, c);
		const f = { meta: { tenant: { id: 7 } } };
		const one = (xs) => xs.length === 1 && xs[0].meta?.tenant.id === 7;
		const a = qs.findAll(f),
			b = ms.findAll(f);
		let qi = 0,
			mi = 0;
		const pd =
			qs.findAll({
				...f,
				predicate: () => {
					qi++;
					return false;
				},
			}).length === 0 &&
			ms.findAll({
				...f,
				predicate: () => {
					mi++;
					return true;
				},
			}).length === 1;
		const exact =
			one(qs.findAll({ ...f, queryKey: ['users', 7], exact: true })) &&
			!qs.findAll({ ...f, queryKey: ['users', 8], exact: true }).length &&
			one(ms.findAll({ ...f, mutationKey: ['save', 7], exact: true })) &&
			!ms.findAll({ ...f, mutationKey: ['save', 8], exact: true }).length;
		const sel = c.getQueriesData(f);
		await c.invalidateQueries({ ...f, refetchType: 'none' });
		const qc = new QueryCache(),
			mc = new MutationCache(),
			vc = new QueryClient({ queryCache: qc, mutationCache: mc });
		mk(qc, mc, vc);
		const vf = { meta: { tenant: { id: ref(7) } } };
		const nested = { meta: { tags: ['tag7'] } };
		return {
			values: [
				one(a),
				one(b),
				exact,
				pd && qi === 1 && mi === 1,
				one(qs.findAll({ ...f, fetchStatus: 'idle' })) &&
					one(ms.findAll({ ...f, status: 'idle' })) &&
					!qs.findAll({ ...f, fetchStatus: 'fetching' }).length &&
					!ms.findAll({ ...f, status: 'pending' }).length,
				sel.length === 1 && sel[0][1] === 7 && one(qs.getAll().filter((q) => q.state.isInvalidated)),
				qs.findAll({ queryKey: ['users'] }).length === 3 &&
					ms.findAll({ mutationKey: ['save'] }).length === 3,
				one(qc.findAll(vf)),
				one(mc.findAll(vf)),
			],
			extras: [one(qs.findAll(nested)) && one(ms.findAll(nested))],
			obs: { queryMatches: a.length, mutationMatches: b.length, qi, mi },
		};
	},
	fractions: () => {
		const {
			formatISO: a,
			formatISO9075: b,
			formatRFC3339: r,
			formatISOWithOptions: af,
			formatISO9075WithOptions: bf,
			tz,
		} = api;
		const d = new Date('2025-01-02T03:04:05.987Z'),
			t = d.getTime(),
			inZone = tz('Asia/Kolkata');
		const o = { fractionDigits: 2 },
			basic = { ...o, format: 'basic', representation: 'time' },
			dateOnly = { ...o, representation: 'date' };
		const extended = (f) =>
			[1, 2, 3].every(
				(n) =>
					f(d, { fractionDigits: n }) ===
					'2025-01-02' + (f === a ? 'T' : ' ') + '03:04:05.' + '987'.slice(0, n) + (f === a ? 'Z' : ''),
			);
		const pad = new Date(t - 982);
		const invalid = (f) => {
			try {
				f(new Date(NaN), o);
				return false;
			} catch (e) {
				return e instanceof RangeError;
			}
		};
		const out = af(o)(d);
		const sql = bf(o, d);
		return {
			values: [
				extended(a),
				extended(b),
				a(d, basic) === '030405.98Z' && b(d, basic) === '030405.98',
				a(d, dateOnly) === '2025-01-02' && b(d, dateOnly) === '2025-01-02',
				[a, b].every(
					(f) =>
						f(pad, { fractionDigits: 3 }).includes('05.005') &&
						f(pad, { fractionDigits: 2 }).includes('05.00') &&
						f(d, o).includes('05.98'),
				),
				[{}, { fractionDigits: 0 }].every(
					(opts) => a(d, opts) === '2025-01-02T03:04:05Z' && b(d, opts) === '2025-01-02 03:04:05',
				),
				a(d, { ...o, in: inZone }) === '2025-01-02T08:34:05.98+05:30' &&
					b(d, { ...o, in: inZone }) === '2025-01-02 08:34:05.98',
				out === '2025-01-02T03:04:05.98Z' &&
					sql === '2025-01-02 03:04:05.98' &&
					af(o, d) === out &&
					bf(o)(d) === sql,
				invalid(a) && invalid(b) && d.getTime() === t,
			],
			extras: [r(d, o) === '2025-01-02T03:04:05.98Z'],
			obs: { out, sql, zone: a(d, { ...o, in: inZone }) },
		};
	},
};
