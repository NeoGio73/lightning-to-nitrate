// The pre-game page (prelab/index.html) in headless Chromium: on a desktop, on a phone 375 px wide and with
// reduced motion, in each of the four modes. Every explorer is driven to each of its known answers
// (data/prelab.json), the self-check is answered wrong and right, the course chips show only when the link
// names no mode, and the page must fetch nothing,
// leave no brace or asterisk in its text, and send no error to the console. The lightning on the cover
// is held to the flash limit in data/config.json, to its switch, and to the device's reduced-motion setting.
//
//   node tools/build-prelab.mjs && node test/prelab.mjs        (SHOTS=<folder> also saves screenshots)
//
// Needs the playwright package. Set CHROME to a browser's path if playwright has none of its own.

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pre = JSON.parse(readFileSync(join(ROOT, 'data', 'prelab.json'), 'utf8'));
const config = JSON.parse(readFileSync(join(ROOT, 'data', 'config.json'), 'utf8'));
const MODES = Object.keys(config.modes);
const PAGE = pathToFileURL(join(ROOT, 'prelab', 'index.html')).href;
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };
const near = (a, b) => Math.abs(a - b) <= 0.006 || Math.abs(a - b) <= 0.01 * Math.max(Math.abs(a), Math.abs(b));
const num = s => Number(String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/)[0]);

let browser;
try { browser = await chromium.launch(); } catch (e) {
	browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
}

const RUNS = [
	{ name: 'desktop', opt: { viewport: { width: 1280, height: 900 } } },
	{ name: 'phone', opt: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
	{ name: 'reduced motion', opt: { viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' } }
];

for (const run of RUNS) {
	for (const mode of MODES) {
		const tag = s => `${run.name}, ${mode}: ${s}`;
		const ctx = await browser.newContext({ deviceScaleFactor: 1, ...run.opt });
		const page = await ctx.newPage();
		const errors = [], fetched = [];
		page.on('pageerror', e => errors.push(e.message));
		page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
		page.on('request', r => { if (!r.url().startsWith('data:')) fetched.push(r.url()); });
		await page.goto(PAGE + '?mode=' + mode, { waitUntil: 'load' });

		const setRange = (id, v) => page.$eval('#' + id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
		const out = id => page.$eval('#' + id, e => e.textContent.replace(/\s+/g, ' ').trim());
		const big = id => page.$eval('#' + id + ' .big', e => e.textContent.replace(/\s+/g, ' ').trim());
		const shown = sel => page.$$eval(sel, els => els.filter(e => e.offsetParent !== null || e.getClientRects().length).length);

		ok(await page.getAttribute('body', 'data-mode') === mode, tag('the page did not take the mode from the address'));
		const bodyText = await page.$eval('main', e => e.innerText);
		ok(!/\{[A-Za-z0-9_]+\}/.test(bodyText) && !bodyText.includes('**'), tag('a brace or an asterisk is left in the text'));
		ok(await shown('.modes') === 0 && await shown('.modes button') === 0, tag('the course chips should be hidden when the link names a mode'));

		// the storm on the cover
		const still = run.opt.reducedMotion === 'reduce';
		ok((await page.$eval('#scene path.core', e => e.getAttribute('d'))).split('L').length > 40, tag('the cover has no generated bolt'));
		if (still) {
			await page.waitForTimeout(1100);
			ok(await page.getAttribute('#sky', 'data-auto') === 'off' && await page.getAttribute('#sky', 'data-strikes') === '0', tag('lightning struck by itself although the device asks for reduced motion'));
			ok(await page.getAttribute('#sky-toggle', 'aria-pressed') === 'false', tag('the lightning switch should start off with reduced motion'));
		} else {
			await page.waitForFunction(() => Number(document.getElementById('sky').getAttribute('data-strikes')) >= 1, null, { timeout: 4000 }).catch(() => {});
			ok(Number(await page.getAttribute('#sky', 'data-strikes')) >= 1 && await page.getAttribute('#sky', 'data-auto') === 'on', tag('the first strike did not come'));
			await page.click('#sky-toggle');
			ok(await page.getAttribute('#sky', 'data-auto') === 'off' && await page.getAttribute('#sky-toggle', 'aria-pressed') === 'false', tag('the lightning switch did not turn the storm off'));
		}
		if (mode === MODES[0]) {                // ask for strikes as fast as possible; the limit must hold
			const limit = config.flash_safety.max_flashes_per_second;
			for (let i = 0; i < 60; i++) { await page.$eval('#scene', e => e.click()); await page.waitForTimeout(40); }
			const times = await page.$eval('#sky', e => e.__times);
			const most = Math.max(...times.map(t => times.filter(u => u >= t && u < t + 1000).length));
			ok(times.length >= 3, tag(`asking for strikes gave only ${times.length}`));
			ok(most <= limit, tag(`${most} strikes in one second; the limit is ${limit}`));
			ok(await page.$eval('#sky', e => e.classList.contains('strike')) && await page.$$eval('#scene svg', els => els.length) === 1, tag('a strike should leave one picture in the sky'));
		}

		// the six sections
		for (const s of pre.sections) {
			const sec = '#s' + s.stage;
			ok(await page.$(sec) !== null, tag(`section ${s.stage} is missing`));
			ok(await shown(sec + ' .explorer') === 1, tag(`section ${s.stage} should show one explorer`));
			const line = await page.$eval(sec + ' .intool', e => e.innerText.replace(/\s+/g, ' '));
			ok(line.includes('In Stage ' + s.stage), tag(`section ${s.stage} has no "In the tool" line`));
			ok((line.match(/In Stage/g) || []).length === 1, tag(`section ${s.stage} shows more than one "In the tool" line`));
			ok(await shown(sec + ' .badge') === (s.provisional ? 1 : 0), tag(`section ${s.stage}: wrong Provisional badge`));
			const want = s.reading.filter(b => b.example && b.example.modes.includes(mode)).length;
			ok(await shown(sec + ' .worked') === want, tag(`section ${s.stage} should show ${want} worked example(s)`));
			const paras = s.reading.filter(b => b.p && (!b.modes || b.modes.includes(mode))).length;
			ok(await shown(sec + ' > p:not(.intool):not(.aside):not(.eq):not(.revnote):not(.print-only)') === paras, tag(`section ${s.stage} should show ${paras} paragraphs`));
		}
		ok(await shown('.route li') === 6, tag('the stage map should hold six entries'));
		const hasBook = pre.textbooks[mode] !== null;
		ok((await shown('h2 .sec .only') > 0) === hasBook, tag('textbook sections shown or hidden wrongly'));

		// the explorers and their known answers
		const X = Object.fromEntries(pre.sections.map(s => [s.explorer.id, s.explorer]));
		for (const k of X.break_and_make.known_answers) {
			for (const [step, on] of Object.entries(k.at)) {
				const pressed = await page.getAttribute(`#x-break_and_make [data-step="${step}"]`, 'aria-pressed') === 'true';
				if (pressed !== Boolean(on)) await page.click(`#x-break_and_make [data-step="${step}"]`);
			}
			ok(near(num(await big('x-break_and_make-out')), k.expect.value), tag(`explorer 1, ${k.id}: ${await big('x-break_and_make-out')}`));
		}
		for (const k of X.balance_slider.known_answers) {
			await setRange('x-balance_slider-T', k.at.T_K);
			const s = await big('x-balance_slider-out');
			ok(near(num(s.split(' K, ')[1]), k.expect.value), tag(`explorer 2, ${k.id}: ${s}`));
		}
		await setRange('x-balance_slider-T', 3500); await page.click('#x-balance_slider-check');
		ok(await shown('#x-balance_slider-out .ok') === 1, tag('explorer 2: the peak was not recognized at 3,500 K'));
		await setRange('x-balance_slider-T', 1000); await page.click('#x-balance_slider-check');
		ok(await shown('#x-balance_slider-out .no') === 1, tag('explorer 2: 1,000 K was taken for the peak'));
		for (const k of X.cooling_race.known_answers) {
			await page.click(`#x-cooling_race [data-scale="${k.at.scale}"]`);
			const s = await big('x-cooling_race-out');
			ok(near(num(s.split(': ')[1]), k.expect.value), tag(`explorer 3, ${k.id}: ${s}`));
		}
		for (const k of X.scale_up.known_answers) {
			await setRange('x-scale_up-n', k.at.no_mol);
			const s = await big('x-scale_up-out');
			ok(near(num(s.split('adds up to ')[1]), k.expect.value), tag(`explorer 4, ${k.id}: ${s}`));
		}
		for (const k of X.acid_drop.known_answers) {
			await setRange('x-acid_drop-n', k.at.nitric_umol_per_L);
			const s = await big('x-acid_drop-out');
			ok(near(num(s.split('rain is pH ')[1]), k.expect.value), tag(`explorer 5, ${k.id}: ${s}`));
		}
		const calc = config.modes[mode].calculations;
		for (const k of X.deposition.known_answers) {
			await setRange('x-deposition-c', k.at.nitrate_mg_per_L); await setRange('x-deposition-r', k.at.rain_mm);
			const rows = await page.$$eval('#x-deposition .outs li b', els => els.map(e => e.textContent));
			ok(rows.length === (calc ? 3 : 2), tag('explorer 6 shows the wrong number of results for this mode'));
			const i = { x6_mg: 0, x6_kg: 1, x6_n: 2 }[k.id];
			if (i < rows.length) ok(near(num(rows[i]), k.expect.value), tag(`explorer 6, ${k.id}: ${rows[i]}`));
		}
		for (const id of Object.keys(X)) ok(/\d/.test(await out('x-' + id + '-out')), tag(`explorer ${id} has no result sentence`));

		// the self-check
		const qs = pre.questions.filter(q => q.modes.includes(mode));
		ok(await shown('#quiz > li') === qs.length, tag(`the self-check should hold ${qs.length} questions`));
		const first = `#quiz > li[data-q="${qs[0].id}"]`;
		await page.click(first + ' .options button[data-right="0"]');
		ok((await page.$eval(first + ' .feedback', e => e.textContent)).includes('Try another'), tag('a wrong answer was not marked'));
		for (const q of qs) await page.click(`#quiz > li[data-q="${q.id}"] .options button[data-right="1"]`);
		ok((await page.$eval(first + ' .feedback', e => e.textContent)).startsWith('Right'), tag('a right answer was not marked'));
		ok((await out('quiz-score')).startsWith(qs.length + ' of ' + qs.length), tag('the count of right answers is wrong: ' + await out('quiz-score')));

		// start buttons, width, network, console
		const links = await page.$$eval('a.go', els => els.map(e => e.getAttribute('href')));
		const off = await shown('.go.off');
		ok((links.length === 2 && links.every(h => h.endsWith('?mode=' + mode))) || off === 2, tag('the two start buttons do not carry the mode'));
		const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		ok(wide <= 0, tag(`the page scrolls sideways by ${wide} px`));
		ok(fetched.length === 1, tag('the page fetched something besides itself: ' + fetched.slice(1).join(', ')));
		ok(errors.length === 0, tag('console errors: ' + errors.join(' | ')));
		if (SHOTS) await page.screenshot({ path: join(SHOTS, `${run.name.replace(' ', '-')}-${mode}.png`), fullPage: true });
		await ctx.close();
	}
}

// with no mode in the link the course chips are shown, the page opens in the first mode, and a chip changes the
// course (and the start buttons) without hiding the chips
for (const run of RUNS) {
	const tag = s => `${run.name}, no mode in the link: ${s}`;
	const ctx = await browser.newContext({ deviceScaleFactor: 1, ...run.opt });
	const page = await ctx.newPage();
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
	await page.goto(PAGE, { waitUntil: 'load' });
	const shown = sel => page.$$eval(sel, els => els.filter(e => e.offsetParent !== null || e.getClientRects().length).length);
	const hrefs = () => page.$$eval('a.go', els => els.map(e => e.getAttribute('href')));
	ok(await page.getAttribute('body', 'data-mode') === MODES[0], tag(`the page should open in ${MODES[0]}`));
	ok(await shown('.modes') === 1 && await shown('.modes button') === MODES.length, tag('the course chips should be shown'));
	ok(await shown('.modes button[aria-pressed="true"]') === 1 && await page.getAttribute(`.modes button[data-mode="${MODES[0]}"]`, 'aria-pressed') === 'true', tag(`the ${MODES[0]} chip should be the one pressed`));
	ok((await hrefs()).every(h => h.endsWith('?mode=' + MODES[0])), tag('the start buttons do not carry the first mode'));
	for (const m of MODES.slice(1).concat(MODES[0])) {
		await page.click(`.modes button[data-mode="${m}"]`);
		ok(await page.getAttribute('body', 'data-mode') === m, tag(`the ${m} chip did not change the course`));
		ok(await shown('.modes button[aria-pressed="true"]') === 1 && await page.getAttribute(`.modes button[data-mode="${m}"]`, 'aria-pressed') === 'true', tag(`the ${m} chip is not shown as pressed`));
		ok(await shown('.modes') === 1, tag(`the chips disappeared after choosing ${m}`));
		ok((await hrefs()).every(h => h.endsWith('?mode=' + m)), tag(`the start buttons do not carry ${m}`));
	}
	ok(errors.length === 0, tag('console errors: ' + errors.join(' | ')));
	await ctx.close();
}

// without JavaScript the readings can still be read, and the notice takes the place of the explorers
{
	const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1024, height: 768 } });
	const page = await ctx.newPage();
	await page.goto(PAGE, { waitUntil: 'load' });
	const t = await page.$eval('main', e => e.innerText);
	ok(pre.sections.every(s => t.includes(s.title)), 'without JavaScript: a section heading is missing');
	ok(t.includes(pre.page.notice.text), 'without JavaScript: the notice is not shown');
	ok(await page.$$eval('#quiz li', els => els.length) === 0, 'without JavaScript: the self-check should be empty');
	ok(await page.$$eval('#scene path.core', els => els.length) === 1, 'without JavaScript: the cover should show its still bolt');
	ok(await page.$eval('#sky-toggle', e => getComputedStyle(e).display) === 'none', 'without JavaScript: the lightning switch should be hidden');
	await ctx.close();
}

await browser.close();
console.log(`${passed} checks passed, ${failed.length} failed`);
failed.slice(0, 40).forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
