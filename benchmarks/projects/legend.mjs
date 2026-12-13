import path from 'node:path';
export async function chartTests(p, folder, name) {
	await p.setViewportSize({ width: 1000, height: 700 });
	await p.evaluate(() => {
		document.body.style = 'margin:0;background:white;font:16px sans-serif';
		const charts = [];
		window.charts = charts;
		window.clicks = [];
		window.make = ({ limit = 2, custom = false, ring = false, vertical = false, ordered = false } = {}) => {
			const labels = ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo'];
			const canvas = document.createElement('canvas');
			canvas.width = vertical ? 360 : 480;
			canvas.height = vertical ? 540 : 290;
			canvas.style = 'display:inline-block;vertical-align:top';
			document.body.append(canvas);
			// A disclosure row need not be a dataset or part of legendItems. Observe the paint and click it.
			const ctx = canvas.getContext('2d'),
				draw = ctx.fillText,
				clear = ctx.clearRect;
			canvas.painted = [];
			ctx.clearRect = function (...args) {
				canvas.painted.length = 0;
				return clear.apply(this, args);
			};
			ctx.fillText = function (...args) {
				const [text, x, y] = args;
				const result = draw.apply(this, args);
				if (labels.includes(text) || /^(?:\+\s*\d+|show\s*less)/i.test(text)) {
					const w = this.measureText(text).width;
					const offset = ['right', 'end'].includes(this.textAlign)
						? -w / 2
						: this.textAlign === 'center'
							? 0
							: w / 2;
					const pt = new DOMPoint(x + offset, y).matrixTransform(this.getTransform());
					canvas.painted.push({ text: text.trim(), x: pt.x, y: pt.y });
				}
				return result;
			};
			const legend = { position: vertical ? 'right' : 'top', labels: {}, reverse: ordered };
			if (limit !== null) legend.labels.maxItems = limit;
			if (ordered) {
				legend.labels.filter = (i) => i.text !== 'Echo';
				legend.labels.sort = (a, b) => a.text.localeCompare(b.text);
			}
			if (custom) legend.onClick = (_e, item) => clicks.push(item.text);
			const data = ring
				? { labels, datasets: [{ data: [5, 3, 2, 4, 6] }] }
				: {
						labels: ['Jan', 'Feb', 'Mar'],
						datasets: labels.map((label, i) => ({ label, data: [i + 1, i * 2 + 1, 8 - i] })),
					};
			const chart = new Chart(canvas, {
				type: ring ? 'doughnut' : 'bar',
				data,
				options: { animation: false, responsive: false, devicePixelRatio: 1, plugins: { legend } },
			});
			charts.push(chart);
			return charts.length - 1;
		};
		window.info = (i) => {
			const ch = charts[i];
			return {
				labels: ch.canvas.painted.map((x) => x.text),
				visible: ch.data.datasets.map((_, i) => ch.isDatasetVisible(i)),
				slices: ch.data.labels.map((_, i) => ch.getDataVisibility(i)),
			};
		};
		window.reset = () => {
			for (const ch of charts) {
				const c = ch.canvas;
				ch.destroy();
				c.remove();
			}
			charts.length = 0;
		};
	});
	const make = (opts) => p.evaluate((opts) => make(opts), opts),
		get = (i) => p.evaluate((i) => info(i), i),
		clear = () => p.evaluate(() => reset());
	const normalize = (s) => s.replace(/\s/g, '').toLowerCase();
	const eq = (ls, ...items) => {
		if (ls.length !== items.length) return false;
		const plain = (words) => words.map(normalize).filter((x) => x !== 'showless');
		// "Show less" must be present and usable; its position relative to the series is unconstrained.
		const actual = plain(ls),
			expected = plain(items);
		return actual.length === expected.length && actual.every((x, j) => x === expected[j]);
	};
	const collapsed = (s) => eq(s.labels, 'Alfa', 'Bravo', '+3');
	const expanded = (s) => eq(s.labels, 'Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Show less');
	async function click(i, word) {
		const pt = await p.evaluate(
			({ i, word }) => {
				const cv = charts[i].canvas;
				const item = cv.painted.find(
					(x) => x.text.toLowerCase().replace(/\s/g, '') === word.toLowerCase().replace(/\s/g, ''),
				);
				if (!item) return null;
				const rect = cv.getBoundingClientRect();
				return [rect.x + item.x, rect.y + item.y];
			},
			{ i, word },
		);
		if (!pt || !pt.every(Number.isFinite)) return false;
		await p.mouse.click(...pt);
		await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
		return true;
	}
	const first = await make(),
		other = await make({ ordered: true });
	const compact = await get(first),
		sorted = await get(other);
	const opened = await click(first, '+3');
	const big = await get(first);
	const independent = (await get(other)).labels.join() == sorted.labels.join();
	await p.screenshot({
		path: path.join(folder, name + '-wide.png'),
		clip: { x: 0, y: 0, width: 962, height: 292 },
	});
	const closed = await click(first, 'Show less');
	const small = await get(first);
	const toggled = await click(first, 'Bravo');
	const visible = await get(first);
	await p.evaluate(() => {
		charts[0].data.datasets.pop();
		charts[0].update('none');
	});
	const changed = await get(first);
	await click(first, '+2');
	const reopened = await get(first);
	await clear();
	const unlim = await get(await make({ limit: null })),
		over = await get(await make({ limit: 10 }));
	await clear();
	const ring = await make({ ring: true });
	const cd = await get(ring);
	await click(ring, '+3');
	const ed = await get(ring);
	await click(ring, 'Show less');
	const rd = await get(ring);
	await clear();
	const custom = await make({ custom: true });
	const ca = await click(custom, '+3');
	const cb = expanded(await get(custom));
	await click(custom, 'Alfa');
	const actions = await p.evaluate(() => clicks);
	const exact = await get(await make({ limit: 5 }));
	await clear();
	await p.setViewportSize({ width: 360, height: 600 });
	const side = await make({ vertical: true });
	const vert = await get(side);
	await click(side, '+3');
	const wide = await get(side);
	await p.screenshot({ path: path.join(folder, name + '-narrow.png') });
	await click(side, 'Show less');
	const shrunk = await get(side);
	const all = (s) => eq(s.labels, 'Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo');
	return {
		values: [
			collapsed(compact),
			eq(sorted.labels, 'Delta', 'Charlie', '+2'),
			opened && expanded(big) && big.visible.every(Boolean),
			closed && collapsed(small),
			toggled && visible.visible.join() === 'true,false,true,true,true',
			all(unlim) && all(over),
			collapsed(cd) && expanded(ed) && collapsed(rd) && ed.slices.every(Boolean) && rd.slices.every(Boolean),
			eq(changed.labels, 'Alfa', 'Bravo', '+2') &&
				eq(reopened.labels, 'Alfa', 'Bravo', 'Charlie', 'Delta', 'Show less'),
			opened && expanded(big) && independent && eq(sorted.labels, 'Delta', 'Charlie', '+2'),
		],
		extras: [
			ca && cb && actions.join() === 'Alfa',
			collapsed(vert) && expanded(wide) && collapsed(shrunk),
			all(exact),
		],
		obs: { compact, sorted, big, small, visible, changed, reopened, cd, ed, rd, actions, vert, wide },
	};
}
