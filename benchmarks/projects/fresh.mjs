export function addFresh(entries, runtime, types) {
	entries.holidays = `import {addBusinessDays as add,subBusinessDays as sub} from './src/index.ts';import {addBusinessDaysWithOptions as af,subBusinessDaysWithOptions as sf} from './src/fp/index.ts';import {tz} from '@date-fns/tz';globalThis.api={add,sub,af,sf,tz}`;
	types.holidays = `import {addBusinessDays as add,subBusinessDays as sub} from './src/index';
 const d=new Date();const opts={holidays:[d]};const a: Date=add(d,2,opts);const b: Date=sub(d,3,opts);
 // @ts-expect-error invalid holiday list
 add(d,3,{holidays:[false]});
 // @ts-expect-error invalid holiday list
 sub(d,3,{holidays:[false]});`;
	runtime.holidays = () => {
		const { add, sub, af, sf, tz } = api;
		const day = (d, h = 10) => new Date(Date.UTC(2025, 0, d, h, 30));
		const friday = day(3),
			mon = day(6, 21);
		const one = { holidays: [mon] },
			many = { holidays: [day(4), day(5), day(6, 1), day(6, 13), day(7)] };
		const a = add(friday, 1, one),
			b = add(friday, 5, one),
			neg = add(day(7), -1, one),
			back = sub(day(7), 1, one);
		const zone = tz('Asia/Kolkata');
		const zoned = add(friday, 1, { in: zone, holidays: [new Date('2025-01-05T20:00Z')] });
		const dst = add(new Date('2025-03-07T15:30Z'), 1, {
			in: tz('America/New_York'),
			holidays: [new Date('2025-03-10T18:00Z')],
		});
		return {
			values: [
				+a === +day(7),
				+b === +day(13),
				+add(friday, 1, many) === +day(8),
				+back === +friday && +neg === +friday && +sub(friday, -1, one) === +day(7),
				+add(day(6), 0, one) === +day(6) && +friday === +day(3) && +mon === +day(6, 21),
				+zoned === +day(7) && zoned.getHours() === 16,
				[{}, { holidays: [] }].every(
					(o) => +add(day(4), 5, o) === +day(10) && +sub(day(5), 1, o) === +day(3),
				),
			],
			extras: [
				+af(one)(1)(friday) === +day(7) && +sf(one, 1, day(7)) === +day(3),
				+dst === Date.parse('2025-03-11T14:30Z') && dst.getHours() === 10,
			],
			obs: { a: +a, b: +b, back: +back, zoned: +zoned, dst: +dst },
		};
	};
	entries.paused = entries.bykey;
	types.paused = `import {QueryClient} from './packages/query-core/src/index';import {QueryClient as Vue} from './packages/vue-query/src/queryClient';
 const c=new QueryClient(),v=new Vue();
 const one:number=c.isFetching({includePaused:true});const two:number=v.isFetching({queryKey:['a'],includePaused:false});
 c.isFetching({queryKey:['a']});v.isFetching();
 // @ts-expect-error not a boolean
 c.isFetching({queryKey:['a'],includePaused:'yes'});
 // @ts-expect-error not a boolean
 v.isFetching({queryKey:['a'],includePaused:'yes'});`;
	runtime.paused = () => {
		const { QueryClient, VueClient, ref } = api;
		const init = (c) => {
			let result;
			for (const [queryKey, fetchStatus] of [
				[['a'], 'paused'],
				[['a', 1], 'fetching'],
				[['a', 2], 'idle'],
				[['b'], 'paused'],
			]) {
				const q = c.getQueryCache().build(c, { queryKey });
				q.setState({ fetchStatus });
				if (queryKey.length === 1 && queryKey[0] === 'a') result = q;
			}
			return result;
		};
		const c = new QueryClient(),
			v = new VueClient(),
			qa = init(c);
		init(v);
		const base = { includePaused: true },
			match = { ...base, queryKey: ['a'] },
			original = JSON.stringify(match);
		const seen = [];
		const only = c.isFetching({
			...match,
			predicate: (q) => {
				seen.push(q.queryKey);
				return q.state.fetchStatus === 'paused';
			},
		});
		const all = c.isFetching(base),
			a = c.isFetching(match),
			exact = c.isFetching({ ...match, exact: true, stale: true });
		const def = c.isFetching(),
			no = c.isFetching({ includePaused: false });
		const rv = v.isFetching({ queryKey: [ref('a')], includePaused: ref(true) });
		const same =
			c.getQueryCache().findAll({ queryKey: ['a'] }).length === 3 &&
			c.getQueryCache().findAll({ fetchStatus: 'paused' }).length === 2;
		qa.setState({ fetchStatus: 'idle' });
		return {
			values: [
				all === 3,
				def === 1 && no === 1,
				a === 2,
				exact === 1,
				only === 1 &&
					seen.length === 2 &&
					seen.every((x) => x[1] !== 2) &&
					new Set(seen.map(JSON.stringify)).size === 2,
				rv === 2,
				same,
			],
			extras: [JSON.stringify(match) === original, c.isFetching(match) === 1],
			obs: { all, a, exact, seen, only, def, no, rv },
		};
	};
}
