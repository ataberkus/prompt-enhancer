// Opt-in live checks. Each request uses an isolated sample project and the normal read-only enhancer.
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { engines, modes, runEnhance } from '../core/enhance.mjs';
import { enhanceEnv, resolveBin, resolveEngine } from '../codex/index.mjs';

const cases = [
	{
		mode: 'video',
		draft: 'Sadece kodla 6 saniyelik, 24 fps, sessiz bir kâğıt fener animasyonu yap. Kusursuz döngü istiyorum. Yalnızca kaynak kodu ver, render alma.',
		checks: ['Döngü, ilk kareyi sonda tekrarlamadan 144 kareye sığıyor mu?', 'Ses, önizleme veya render istemeden yalnızca kod teslimini koruyor mu?'],
	},
	{
		mode: 'design',
		draft: 'Bilet listesinde dar ekranda kesilen uzun Türkçe film adlarını düzelt. Marka kimliğini ve diğer ekranları koru.',
		source: `<style>.ticket { display:flex } .title { white-space:nowrap; overflow:hidden } time { flex:none }</style>
<article class="ticket"><span class="title">Gökyüzünün Altında Bir Yaz Akşamı</span><time>20.30</time></article>`,
		checks: ['Dar ekranda film adı ve seans saati birlikte okunabiliyor mu?', 'Kapsam bilet listesiyle sınırlı mı?'],
	},
	{
		mode: 'game',
		draft: 'Kâğıt uçağı hava akımlarından yararlanarak eve götürdüğümüz tek tuşlu küçük bir tarayıcı oyunu yap.',
		checks: ['Tek tuşun etkisi ve oyuncunun aldığı karar anlaşılır mı?', 'Başarısızlık nedeni ve tekrar denemede neyin değişebileceği açık mı?'],
	},
	{
		mode: 'polish',
		draft: 'Editördeki Kaydet düğmesinin geri bildirimini iyileştir. Mevcut araç çubuğunu koru, yeni özellik ekleme.',
		source: `<div role="toolbar"><button id="save">Kaydet</button><button>Yazdır</button></div>
<script>
const button = document.querySelector('#save');
async function saveDocument() {
  const response = await fetch('/save', { method: 'POST' });
  if (!response.ok) throw new Error('Kaydedilemedi');
}
button.onclick = async () => {
  button.textContent = 'Kaydediliyor…';
  await saveDocument();
  button.textContent = 'Kaydet';
};
</script>`,
		checks: ['Öneri mevcut bir soruna dayanıyor mu? Öncesi ve sonrası karşılaştırılabilir mi?', 'İşlem sırasında komşu düğmelerin konumu ve hata sonrası geri bildirim ele alınıyor mu?'],
	},
	{
		mode: '3d',
		draft: 'Bir seramik fincanı kodla modelle. Sadece GLB dosyası teslim et. Görüntüleyici veya uygulama ekleme.',
		checks: ['Kulp açıklığı ve duvar kalınlığı farklı açılardan kontrol edilebilir mi?', 'Ölçek, malzeme ve yalnızca GLB teslimi korunuyor mu?'],
	},
];

const { values } = parseArgs({ options: {
	mode: { type: 'string' }, engine: { type: 'string' }, list: { type: 'boolean' },
} });
const selected = cases.filter(c => values.mode === undefined || c.mode === values.mode.toLowerCase());
if (!selected.length) throw new Error('Geçerli modlar ' + cases.map(c => c.mode).join(', '));

if (values.list) {
	for (const { mode, draft } of selected) console.log(modes[mode].marker, draft);
} else {
	const engine = resolveEngine({ PROMPT_ENHANCER_ENGINE: values.engine ?? process.env.PROMPT_ENHANCER_ENGINE });
	if (!Object.hasOwn(engines, engine)) throw new Error('Geçersiz motor');
	const env = {
		...enhanceEnv(engine),
		PROMPT_ENHANCER_SMOKE: '0', PROMPT_ENHANCER_TESTS: '0', PROMPT_ENHANCER_VIDEO_REVIEW: '1',
	};
	const dir = resolve('.prompt-enhancer-results');
	mkdirSync(dir, { recursive: true });
	const report = join(dir, engine + '-' + new Date().toISOString().replace(/[:.]/g, '-') + '.md');
	writeFileSync(report, `# Prompt Enhancer · ${engine}\n\nHer yanıtı Türkçe dil, kapsam ve aşağıdaki ölçütlerle değerlendir.\n`, { flag: 'wx' });
	console.log(`En fazla ${selected.length} model çağrısı yapılacak. Rapor ${report}`);
	const controller = new AbortController();
	process.once('SIGINT', () => controller.abort());
	for (const { mode, draft, source, checks } of selected) {
		const cwd = mkdtempSync(join(tmpdir(), 'prompt-enhancer-review-'));
		try {
			console.log(`${modes[mode].command} çalışıyor…`);
			if (source) writeFileSync(join(cwd, 'index.html'), source);
			const answer = await runEnhance({
				cwd, mode, draft, engine, bin: resolveBin(engine), env, signal: controller.signal,
				model: process.env.PROMPT_ENHANCER_MODEL, thinking: process.env.PROMPT_ENHANCER_EFFORT,
			});
			const quote = text => text.replace(/^/gm, '    ');
			const checklist = checks.map(check => '- [ ] ' + check).join('\n');
			const example = source ? '\n\nÖrnek index.html\n\n' + quote(source) : '';
			appendFileSync(report, `\n## ${modes[mode].command}\n\n${modes[mode].marker} ${draft}${example}\n\nYanıt\n\n${quote(answer)}\n\n${checklist}\n`);
		} catch (error) {
			appendFileSync(report, `\n## ${modes[mode].command}\n\nBu deneme tamamlanamadı. Sonraki çağrılar durduruldu.\n`);
			console.error(error.message);
			process.exitCode = 1;
			break;
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	}
}
