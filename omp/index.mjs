// omp extension: each mode in core/enhance.mjs registers a composer shortcut and an /enhance-* command.
// Press the shortcut again to restore the draft or cancel a running enhance.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MEDIA, branchMessages, copyToClipboard, modes, runEnhance } from '../core/enhance.mjs';

const STATUS = 'prompt-enhancer';
// omp handles Alt+Shift+V (raw paste) and Alt+Shift+P (plan mode) before extension shortcuts.
const composerKeys = { video: 'alt+shift+f', polish: 'alt+shift+r' };
export const MODES = Object.fromEntries(
	Object.entries(modes).map(([id, { key, command, verb, what }]) =>
		[id, { mode: id, key: composerKeys[id] ?? key, command, verb, what }]),
);
const COMMAND = new RegExp(`^/(${Object.values(MODES).map(M => M.command).join('|')})(?:\\s|$)`);
// The omp binary running this extension, whatever its file name: Tern's managed omp runs as `omp(.exe)` in its own data
// folder and keeps versioned copies (`18.18.0.exe`) and the binary an update replaced (`.omp.exe.old-…`), which sessions
// started before the update still run. `omp` on PATH only when omp runs from source under bun or node.
const OMP = /^(bun|node)(\.exe)?$/i.test(path.basename(process.execPath)) ? 'omp' : process.execPath;

// The composer shows attachments as chips (`<icon> #N`, icon from the theme) that expand to `[Image #N, WxH]` on submit;
// newer omp (and Tern) write them as `<IMG id="N" size="WxH" path="…"/>` / `<VID …/>` tags instead. omp drops every
// attachment whose chip, marker or tag the sent text lacks. The enhancer sees `[Image #N]` markers; the result gets each
// draft token back, and any reference it left out is appended. `[Image #N]` / `[Video #N]` is entry N-1 of the message's
// images (a video is attached as its preview image).
const MARKER = /\[(Image|Video) #([1-9]\d*)(?:,[^\]\n]*)?\]/g;
const TAG = /<(IMG|VID)\s+id="([1-9]\d*)"([^>]*)\/>/g;
const KIND = { IMG: 'Image', VID: 'Video' };
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
const unescape = s => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, e) => ENTITY[e]);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const chipRe = icon => new RegExp(`${esc(icon)} #([1-9]\\d*)(?!\\d)`, 'gu');
export const chipIcons = theme => Object.fromEntries([['Image', 'chip.image'], ['Video', 'chip.video']]
	.map(([kind, key]) => [kind, theme?.symbol?.(key)]).filter(([, icon]) => icon));

// → { text: the draft with chips and tags as markers, refs: Map of `Image #N` → the draft's own token for it,
//     paths: Map of `Image #N` → the image file a tag names }
export function draftAttachments(draft, icons) {
	const refs = new Map(), paths = new Map();
	let text = draft;
	for (const [kind, icon] of Object.entries(icons)) {
		for (const m of draft.matchAll(chipRe(icon))) refs.set(`${kind} #${m[1]}`, m[0]);
		text = text.replace(chipRe(icon), `[${kind} #$1]`);
	}
	for (const m of draft.matchAll(MARKER)) refs.set(`${m[1]} #${m[2]}`, m[0]);
	for (const m of draft.matchAll(TAG)) {
		const key = `${KIND[m[1]]} #${m[2]}`, file = /\spath="([^"]*)"/.exec(m[3])?.[1];
		refs.set(key, m[0]);
		if (file) paths.set(key, unescape(file));
	}
	text = text.replace(TAG, (_, kind, n) => `[${KIND[kind]} #${n}]`);
	return { text, refs, paths };
}

// The enhancer's markers (and `$$IMGN$$` citations) get the draft's tokens back; a draft token the result lacks is appended.
export function keepAttachments(text, refs) {
	const out = text
		.replace(/\[(Image|Video) #([1-9]\d*)\]/g, (m, kind, n) => refs.get(`${kind} #${n}`) ?? m)
		.replace(/\$\$(IMG|VID)([1-9]\d*)\$\$/g, (m, kind, n) => refs.get(`${KIND[kind]} #${n}`) ?? m);
	const missing = [...refs].filter(([key, token]) => !new RegExp(`${esc(token)}(?!\\d)|\\[${key}[,\\]]`, 'u').test(out));
	return missing.length ? `${out}\n\n${missing.map(([, token]) => token).join(' ')}` : out;
}

const EXT = Object.fromEntries(Object.entries(MEDIA).map(([ext, mime]) => [mime, ext]));
// The images the enhancer can see: each `[Image #N]` of `text` in draft order, entry N-1 of `attached` (omp ImageContent,
// `{ data: base64, mimeType }`) written to `dir`, else the png/jpg/gif/webp file its draft tag names (`paths`). Videos stay
// markers. → { images: [{ label, file }], skipped: ['Image #N'] }
export function enhancerImages(text, attached, dir, paths = new Map()) {
	const images = [], skipped = [], seen = new Set();
	for (const m of text.matchAll(/\[Image #([1-9]\d*)[,\]]/g)) {
		if (seen.has(m[1])) continue;
		seen.add(m[1]);
		const label = `[Image #${m[1]}]`, img = attached[m[1] - 1], ext = EXT[img?.mimeType];
		if (ext && img.data) {
			const file = path.join(dir, `image-${m[1]}.${ext}`);
			writeFileSync(file, Buffer.from(img.data, 'base64'));
			images.push({ label, file });
			continue;
		}
		const file = paths.get(`Image #${m[1]}`);
		if (file && MEDIA[path.extname(file).slice(1).toLowerCase()] && existsSync(file)) images.push({ label, file });
		else skipped.push(`Image #${m[1]}`);
	}
	return { images, skipped };
}

// True when `text` references one of `count` images (a marker, tag or citation omp would attach entry N-1 for).
export const refersToImages = (text, count) =>
	[...text.matchAll(MARKER), ...text.matchAll(TAG), ...text.matchAll(/\$\$(IMG|VID)([1-9]\d*)\$\$/g)].some(m => Number(m[2]) <= count);

export default function promptEnhancer(pi) {
	return activateWith(pi, runEnhance);
}

export function activateWith(pi, run, { copy = copyToClipboard } = {}) {
	pi.setLabel('Prompt Enhancer');
	// submitted comes from the input event. Keep those images for the next send or chained enhancement.
	let job = null, last = null, submitted = null, held = null;
	const busy = (ctx, note = '') => ctx.ui.notify(`An enhance is already running. ${MODES[job.mode].key} cancels it.${note}`, 'warning');

	// omp empties the composer when it runs a command, so a draft that gets no result has to come back: to the composer, or
	// to the clipboard when something new was typed there. Returns what to tell the user.
	const giveBack = (ctx, draft, images) => {
		const free = !ctx.ui.getEditorText().trim();
		if (free) ctx.ui.setEditorText(draft);
		if (free || !held) held = images.length ? { text: draft, images } : null;
		const note = held?.text === draft ? ' Its images are attached again when you send it.' : '';
		return (free ? ' Your draft is back in the composer.' : copy(draft) ? ' Your draft is on the clipboard.' : ` Your draft was: ${draft}`) + note;
	};

	// An `enhance` model role in omp's config wins; otherwise the session's model at its thinking level. `vision` is
	// undefined when the model's inputs are unknown.
	const vision = m => (m?.input ? m.input.includes('image') : undefined);
	const pick = ctx => {
		const role = ctx.models?.resolve('@enhance');
		if (role) return { model: '@enhance', thinking: null, label: '@enhance', vision: vision(role) };
		const m = ctx.model;
		return m ? { model: `${m.provider}/${m.id}`, thinking: pi.getThinkingLevel() ?? null, label: m.id, vision: vision(m) } : { model: null, thinking: null, label: 'omp default' };
	};

	// `attached`: the message's images when the draft came with an enhance command; undefined for the composer, whose images
	// omp does not expose to extensions (they stay in the composer, so the enhanced text keeps them). `sent`: the draft came
	// with a command, so the composer no longer has it.
	async function enhance(ctx, draft, id, attached, sent) {
		const M = MODES[id];
		if (!draft.trim()) return ctx.ui.notify(`Write a prompt first, then press ${M.key} (or run /${M.command} <prompt>).`, 'warning');
		const ctl = new AbortController(), p = pick(ctx);
		job = { mode: id, ctl };
		ctx.ui.setStatus(STATUS, `✨ ${M.verb} with ${p.label}… (${M.key} cancels)`);
		let dir;
		try {
			const att = draftAttachments(draft, chipIcons(ctx.ui.theme));
			let images = [];
			if ([...att.refs.keys()].some(k => k.startsWith('Image '))) {
				let warning;
				if (p.vision === false) warning = `${p.label} takes no images, so the enhancer sees only their markers; the images stay attached.`;
				else {
					dir = mkdtempSync(path.join(os.tmpdir(), 'prompt-enhancer-'));
					const r = enhancerImages(att.text, attached ?? [], dir, att.paths);
					images = r.images;
					if (r.skipped.length) warning = attached
						? `The enhancer sees only the marker of ${r.skipped.join(', ')} (no png, jpg, gif or webp image to forward); it stays attached.`
						: `omp does not give extensions the composer's images, so the enhancer sees only the marker of ${r.skipped.join(', ')}; it stays attached. To let it see them, send /${M.command} <prompt> with the images attached.`;
				}
				if (warning) ctx.ui.notify(warning, 'warning');
			}
			const result = await run({
				draft: att.text, messages: branchMessages(ctx.sessionManager.getBranch()), images, cwd: ctx.cwd, bin: OMP, mode: M.mode, model: p.model, thinking: p.thinking,
				signal: ctl.signal, onStep: s => ctx.ui.setStatus(STATUS, `✨ ${M.verb}: ${s}`),
			});
			const text = result === att.text ? draft : keepAttachments(result, att.refs);
			const unchanged = text === draft;
			const kept = 'Your draft is already complete. Kept as written.';
			if (unchanged && !attached) {
				last = null;
				return ctx.ui.notify(kept, 'info');
			}
			// Never drop words typed while the enhancer ran.
			const now = ctx.ui.getEditorText();
			if (now.trim() && now !== draft && !(await ctx.ui.confirm('Replace your prompt?', 'You changed the prompt while it was being enhanced. Replace it with the enhanced version?'))) {
				if (sent) ctx.ui.notify(`Kept your new prompt.${copy(text) ? ' The enhanced one is on the clipboard.' : giveBack(ctx, draft, attached)}`, 'info');
				return;
			}
			if (text !== now) ctx.ui.setEditorText(text);
			last = unchanged ? null : { mode: id, draft, text };
			// The command's submit took its images out of the composer; the next send gets them back.
			held = attached?.length ? { text, images: attached } : null;
			const message = unchanged ? kept : `Prompt enhanced. Press ${M.key} to restore your draft.`;
			ctx.ui.notify(message + (held ? ' Its images are attached again when you send it.' : ''), 'info');
		} catch (e) {
			const cancelled = e.name === 'AbortError', back = sent ? giveBack(ctx, draft, attached) : '';
			ctx.ui.notify((cancelled ? 'Enhance cancelled.' : `Enhance failed: ${e.message.replace(/([^.!?])$/, '$1.')}`) + back, cancelled ? 'info' : 'error');
		} finally {
			if (dir) rmSync(dir, { recursive: true, force: true });
			if (job?.ctl === ctl) job = null;
			ctx.ui.setStatus(STATUS, undefined);
		}
	}
	// Detached on purpose so input stays live; enhance() catches its own errors, the catch covers a throwing UI call.
	const start = (ctx, draft, id, attached) => {
		const sent = attached !== undefined;
		if (!attached?.length && held?.text === draft) attached = held.images;
		void enhance(ctx, draft, id, attached, sent).catch(() => {});
	};

	// Runs on every send, before omp dispatches a command. An enhance command's images are kept for its handler; the first
	// other send takes the held images when it still references them and carries none of its own.
	pi.on('input', event => {
		if (COMMAND.test(event.text.trimStart())) {
			// Held images belong to the draft in the composer, which a command may be typed in front of.
			submitted = event.images?.length ? event.images : held && refersToImages(event.text, held.images.length) ? held.images : null;
			return;
		}
		const images = held?.images;
		held = null;
		if (images && !event.images?.length && refersToImages(event.text, images.length)) return { images };
	});

	for (const [id, M] of Object.entries(MODES)) {
		pi.registerShortcut(M.key, {
			description: `Enhance the prompt in the composer into ${M.what} (again: restore it, or cancel a running enhance)`,
			handler: ctx => {
				if (job) return job.mode === id ? job.ctl.abort() : busy(ctx);
				if (!ctx.hasUI || !ctx.ui.supportsEditor) return ctx.ui.notify(`This omp host has no editable composer; use /${M.command} <prompt>.`, 'warning');
				const text = ctx.ui.getEditorText();
				if (last?.mode === id && text === last.text) {
					ctx.ui.setEditorText(last.draft);
					if (held?.text === text) held.text = last.draft;
					last = null;
					return ctx.ui.notify('Restored your draft.', 'info');
				}
				start(ctx, text, id);
			},
		});

		pi.registerCommand(M.command, {
			description: `Enhance a prompt into ${M.what}: /${M.command} <prompt> (or ${M.key} on the composer)`,
			handler: async (args, ctx) => {
				const attached = submitted ?? undefined;
				submitted = null;
				if (job) return busy(ctx, args.trim() ? giveBack(ctx, args, attached ?? []) : '');
				start(ctx, args.trim() ? args : ctx.ui.getEditorText(), id, args.trim() ? attached ?? [] : undefined);
			},
		});
	}

	// Tern ends an agent block by closing its terminal; omp then quits (exit 129), which need not end the session first, and
	// the hidden `omp -p` child has no terminal to lose on Windows. `exit` covers every way omp ends.
	const cancel = () => job?.ctl.abort();
	process.on('exit', cancel);
	pi.on('session_shutdown', () => {
		process.off('exit', cancel);
		cancel();
	});
}
