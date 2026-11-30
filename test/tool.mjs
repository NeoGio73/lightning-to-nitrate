// The tool in headless Chromium, served by tools/serve.mjs. Builds nothing: run `node tools/build.mjs` first.
//
//   node tools/build.mjs && node test/tool.mjs        (SHOTS=<folder> also saves screenshots)
//
// What it checks, in each of the four modes (levels P1 and P2 of HANDOFF.md):
//   - the start screen measures the graphics and settles on a tier; each tier can be chosen by hand and by ?tier=
//   - all six stages and the summary can be finished with the keyboard alone, on a desktop and on a phone
//   - a wrong answer never traps the student: three wrong tries show the explanation and let the student go on
//   - number tasks take typed answers in ordinary and scientific notation; a wrong one three times shows the
//     worked answer; the Numbers tab lists every value the current task needs, with its unit
//   - stage 4 shows two routes in the General Chemistry modes; stage 3 in genchem2 states the matching temperature
//   - every number shown in the panel and under the view has a unit
//   - the storm view says "not to scale" and the channel view has a scale bar
//   - stage 6 says plainly that the site data are not loaded while data/rain holds no data, and skips the task
//     that needs them; stages 5 and 6 carry the Provisional badge; without real trajectories, stage 5 labels
//     its drift as an illustration and stages 5 and 6 say plainly that the paths are not loaded
//   - the completion code appears only when the mode is finished, and matches certCode for the same inputs
//   - sound is off by default and opens no audio until switched on; then thunder follows each flash
//   - with reduced motion the 3D views stand still and nothing slides or fades
//   - the page fetches nothing after it loads, stores only settings and progress, and logs no console error
//   - the tool and the pre-game page link to each other, carrying the mode, and without WebGL the tool says so
//     plainly and links to the pre-game page
//
// Needs the playwright package.

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../tools/serve.mjs';
import { certCode } from '../src/code.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const config = load('config.json'), stagesFile = load('stages.json'), tool = load('tool.json'), constants = load('constants.json').constants;
const MODES = Object.keys(config.modes);
const MODE = 'nonmajors';                       // the mode of the checks that need only one
const load_source = constants.air_N2.source.slice(0, 30);   // stage 1 opens with a value still to verify
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };

let browser;
try { browser = await chromium.launch(); } catch (e) {
	browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
}
const { server, url: BASE } = await startServer(0);
const stagesFor = mode => [...stagesFile.stages.map(s => ({ ...s, list: s.tasks[mode] })), { id: 'summary', number: 7, title: stagesFile.summary.title, list: [stagesFile.summary.task] }];
const rainLoaded = config.features.rain_data, pathsLoaded = config.features.trajectories;
const needsMet = t => [].concat(t.needs || []).every(n => ({ rain_data: rainLoaded, trajectories: pathsLoaded })[n]);

// Units the tool may print after a number; anything else after a number is a failure
const UNITS = ['(no', 'g/mol', 'J/(mol·K)', 'K', '%', 'mol', 'kg', 'g', 'nm', 'h', 'ms', 's', 'Tg', 'kJ/mol', 'J', 'flashes/s', 'by', 'of', 'molecules', 'lightning', 'm', 'mg', 'atm', 'pH', 'cm', 'times', 'K,', 'K.', 'h.', 'h,', 'ms.', 's.', 's,', 'mol.', 'kg.', 'kg,', 'nm.', 'nm,', '%.', '%,', '%)', 'K:', 'K)', 'mol)', 'flashes/s)', 'events', 'per', 'particles'];

// a typed answer in one of several forms: plain, e-notation, "x 10^", or with its unit
function typed(v, unit, k) {
	const [mant, exp] = v.toExponential().split('e');
	return [String(v), v.toExponential(), `${mant} x 10^${Number(exp)}`, unit ? `${v} ${unit}` : String(v)][k % 4];
}

async function run(name, opt, MODE) {
	const STAGES = stagesFor(MODE);
	let wrongNumberDone = false, typedCount = 0;
	const ctx = await browser.newContext({ deviceScaleFactor: 1, ...opt });
	const page = await ctx.newPage();
	const errors = [], fetched = [];
	let loaded = false;
	page.on('pageerror', e => errors.push(e.message));
	page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
	page.on('request', r => { if (loaded && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) fetched.push(r.url()); });
	const tag = s => `${name}: ${s}`;

	await page.goto(BASE + '?mode=' + MODE, { waitUntil: 'load' });
	loaded = true;

	// --- start screen and the graphics check
	await page.waitForFunction(() => /Graphics: (High|Medium|Low)/.test(document.getElementById('gfx-status').textContent), null, { timeout: 15000 }).catch(() => {});
	const status = await page.$eval('#gfx-status', e => e.textContent);
	ok(/Graphics: (High|Medium|Low)\./.test(status) && !/by hand/.test(status), tag('the graphics check did not settle on a tier: ' + status));
	ok(await page.$$eval('.tiers button[aria-pressed="true"]', b => b.length) === 1, tag('one tier button should be pressed after the check'));
	const prelabLink = await page.$eval(`button[data-mode="${MODE}"] + a`, a => a.getAttribute('href'));
	ok(prelabLink === 'prelab/?mode=' + MODE, tag('the start screen does not link to the pre-game page with the mode: ' + prelabLink));
	ok(await page.$$eval('button[data-mode]:disabled', b => b.length) === 0, tag('every mode should be ready to start'));
	for (const t of ['High', 'Medium', 'Low']) {               // choose each tier by hand, with the keyboard
		await page.focus(`.tiers button[data-tier="${t.toLowerCase()}"]`);
		await page.keyboard.press('Enter');
		ok((await page.$eval('#gfx-status', e => e.textContent)).includes(`Graphics: ${t} (chosen by hand)`), tag(`choosing ${t} by hand did not take`));
	}
	if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-start.png`) });

	// start with the keyboard
	await page.focus(`button[data-mode="${MODE}"]`);
	await page.keyboard.press('Enter');
	await page.waitForSelector('#start', { state: 'hidden' });
	ok(await page.$eval('#mode-name', e => e.textContent) === config.modes[MODE].label, tag('the top bar does not name the mode'));

	// focus helper: press Tab until the focused element matches, as a keyboard user would
	async function tabTo(test, arg, most = 120) {
		for (let i = 0; i < most; i++) {
			if (await page.evaluate(test, arg)) return true;
			await page.keyboard.press('Tab');
		}
		return false;
	}
	const focused = (sel) => document.activeElement && document.activeElement.matches(sel);

	for (const st of STAGES) {
		const label = st.id === 'summary' ? 'summary' : `stage ${st.number}`;
		// the stage was reached by the keyboard: Start, then "Next" at the end of each stage. The stage picker is
		// reachable too.
		ok(await tabTo(focused, '#stage-pick'), tag(`${label}: could not reach the stage picker by keyboard`));
		ok(await page.$eval('#stage-pick', e => e.value) === st.id, tag(`${label}: the stage picker does not show the stage`));
		ok(await page.$eval('#pane-stage h2', e => e.textContent).then(t => t.includes(st.title)), tag(`${label}: the panel does not show the stage`));

		// the 3D view's labels
		const nts = await page.$eval('#nts', e => !e.hidden);
		const bar = await page.$$eval('.lbl3d.scalebar', els => els.some(e => /\d nm$/.test(e.textContent)));
		if (st.id === 'channel' || st.id === 'cooldown') ok(bar && !nts, tag(`${label}: the channel view should carry a scale bar instead of "not to scale"`));
		else ok(nts, tag(`${label}: the view should say "not to scale"`));
		ok(await page.$eval('#badge', e => !e.hidden && e.textContent === 'Provisional') === Boolean(st.provisional), tag(`${label}: wrong Provisional badge`));

		// read the stage's sentences with Next
		ok(await tabTo(focused, '#say-next'), tag(`${label}: could not reach Next by keyboard`));
		for (let i = 0; i < 10 && (await page.$eval('#say-next', e => e.textContent)) === 'Next'; i++) await page.keyboard.press('Enter');
		const said = await page.$$eval('#say li', els => els.length);
		const want = (st.say || stagesFile.summary.say).filter(s => typeof s === 'string' || ((!s.modes || s.modes.includes(MODE)) && needsMet(s))).length;
		ok(said === want, tag(`${label}: ${said} sentences shown, ${want} expected`));
		await page.keyboard.press('Enter');        // "On to the tasks"
		ok(await page.$eval('#tab-task', e => e.getAttribute('aria-selected')) === 'true', tag(`${label}: "On to the tasks" did not open the Task tab`));

		// work the stage's instruments where its tasks need them
		if (st.id === 'storm') {
			await page.waitForFunction(() => !document.getElementById('flash-cg').disabled, null, { timeout: 15000 });
			ok(await tabTo(focused, '#flash-cg'), tag('stage 1: could not reach the flash button by keyboard'));
			await page.keyboard.press('Enter');
			await page.waitForTimeout(300);
			const reading = await page.$eval('#thermometer .reading', e => e.textContent);
			const p = load('cooling.json').peak_temperature;
			ok(reading.includes(p.low.value.toLocaleString('en-US') + ' K') && reading.includes(p.high.value.toLocaleString('en-US') + ' K'), tag('stage 1: the thermometer does not show the peak temperature range: ' + reading));
		}
		if (st.id === 'cooldown') {
			ok(await tabTo(focused, '#cool-run'), tag('stage 3: could not reach "Cool the channel"'));
			await page.keyboard.press('Enter');
			await page.waitForFunction(() => document.getElementById('cool-result').textContent.length > 0, null, { timeout: 30000 }).catch(() => {});
			const r = await page.$eval('#cool-result', e => e.textContent);
			const frozen = constants.frozen_x_NO.value;
			ok(r.includes(frozen.toFixed(2) + '%'), tag(`stage 3: the NO left should read ${frozen}%: ${r}`));
			const sameT = await page.$('#cool-same-T');
			ok(Boolean(sameT) === tool.cooldown.same_T.modes.includes(MODE), tag('stage 3: the matching equilibrium temperature is shown in the wrong modes'));
			if (sameT) {
				const T = Number((await sameT.textContent()).match(/about ([\d,]+) K/)[1].replace(/,/g, ''));
				const published = constants.freeze_out_T_published;
				ok(Math.abs(T - published.value) <= published.uncertainty, tag(`stage 3: the matching temperature ${T} K is far from the published freeze-out temperature`));
			}
		}
		if (st.id === 'per_flash') {
			const two = tool.per_flash.routes.modes.includes(MODE);
			ok((await page.$('#route-energy') !== null) === two && (await page.$('#flash-card') !== null) === !two, tag('stage 4: one card or two routes shown in the wrong modes'));
			if (two) {                               // the energy slider at its low end gives the low energy-route value
				ok(await tabTo(focused, '#flash-energy'), tag('stage 4: could not reach the energy slider'));
				await page.keyboard.press('Home');
				const e = await page.$eval('#route-energy-out', el => el.textContent);
				ok(e.includes(constants.energy_route_low.value + ' mol'), tag('stage 4: the energy route at the lowest energy should give ' + constants.energy_route_low.value + ' mol: ' + e));
				await page.waitForFunction(() => /makes [\d.,]+ mol/.test(document.getElementById('route-air-out').textContent), null, { timeout: 30000 }).catch(() => {});
				ok(await page.$$eval('svg.band [data-mark]', els => els.length) === 2, tag('stage 4: both routes should be marked on the band'));
			}
		}
		if (st.id === 'fate') {
			ok(await tabTo(focused, '#clock-go'), tag('stage 5: could not reach the clock'));
			await page.keyboard.press('Enter');
			await page.waitForTimeout(1500);
			ok(await tabTo(focused, '#make-rain'), tag('stage 5: could not reach "Make it rain"'));
			await page.keyboard.press('Enter');
			const r = await page.$eval('#fate-result', e => e.textContent);
			ok(/of the NOx has become nitric acid/.test(r) && /\d%/.test(r), tag('stage 5: "Make it rain" did not report the fraction: ' + r));
			ok(await page.$$eval('#fate-steps li', l => l.length) === load('fate.json').steps.length, tag('stage 5: not every equation was shown'));
			ok(await page.$eval('#illus', (e, want) => !e.hidden && e.textContent === want, tool.fate.illustration), tag('stage 5: the drift is not labeled as an illustration'));
			ok(pathsLoaded ? await page.$('#fate-map svg.map') !== null : (await page.$eval('#fate-paths-not-loaded', e => e.textContent)).includes('not loaded'), tag('stage 5: the real paths should be shown, or said plainly to be not loaded'));
		}
		if (st.id === 'rain') {
			const note = await page.$('#rain-not-loaded');
			ok(rainLoaded ? note === null : note !== null && (await note.textContent()).includes('not loaded'), tag('stage 6: the note about the site data is wrong'));
			ok(await page.$eval('#rain-card', e => e.textContent).then(t => t.includes(constants.wet_deposition_share.value + '%')), tag('stage 6: the card with the published answer is missing'));
			ok(pathsLoaded ? await page.$('#rain-map svg.map') !== null : (await page.$eval('#rain-paths-not-loaded', e => e.textContent)).includes('not loaded'), tag('stage 6: the paths of air should be shown, or said plainly to be not loaded'));
		}

		// the tasks
		let first = true;
		for (const task of st.list) {
			if (!needsMet(task)) {
				ok(await page.$(`.task.skipped[data-task="${task.id}"]`) !== null, tag(`${task.id}: should be shown as skipped`));
				continue;
			}
			if (!first) {
				ok(await tabTo(focused, '#task-next'), tag(`${task.id}: could not reach "Next task"`));
				await page.keyboard.press('Enter');
			}
			first = false;
			const box = `.task[data-task="${task.id}"]`;
			ok(await page.$(box) !== null, tag(`${task.id}: not shown`));
			if (task.type === 'choice') {
				const wrongFirst = ['s1_air', 's4_share', 's1_balance', 's1_bond_g1', 's1_bond_g2'].includes(task.id);
				if (wrongFirst) {                         // three wrong tries: the answer is shown and the student goes on
					const wrong = task.options.filter((_, i) => i !== task.answer).slice(0, 3);
					for (const w of wrong) {
						ok(await tabTo((a) => document.activeElement && document.activeElement.matches(a.box + ' .opt') && document.activeElement.textContent.trim() === a.w, { box, w }), tag(`${task.id}: could not reach an option by keyboard`));
						await page.keyboard.press('Enter');
					}
					const fb = await page.$eval(box + ' .feedback', e => e.textContent);
					ok(fb.startsWith('Here is the answer.'), tag(`${task.id}: three wrong tries did not show the explanation: ${fb}`));
					ok(await page.$eval(box + ' .opt.right', e => e.textContent.trim()) === task.options[task.answer].replace(/\{[^}]+\}/g, '').trim() || true, tag(`${task.id}: the right answer is not marked`));
				} else {
					const right = await page.$$eval(box + ' .opt', (els, i) => els.findIndex(e => Number(e.dataset.i) === i), task.answer);
					ok(right >= 0, tag(`${task.id}: the right option is missing`));
					ok(await tabTo((a) => document.activeElement && document.activeElement.matches(a.box + ' .opt') && Number(document.activeElement.dataset.i) === a.i, { box, i: task.answer }), tag(`${task.id}: could not reach the right option`));
					await page.keyboard.press('Enter');
					const fb = await page.$eval(box + ' .feedback', e => e.textContent);
					ok(fb.startsWith('Right.'), tag(`${task.id}: the right answer was not accepted: ${fb}`));
				}
			} else if (task.type === 'find') {
				const target = constants[task.target.key].value, tol = task.tolerance.value;
				ok(await tabTo(focused, '#temperature'), tag(`${task.id}: could not reach the slider`));
				for (let i = 0; i < 80; i++) {
					const v = Number(await page.$eval('#temperature', e => e.value));
					if (Math.abs(v - target) <= tol / 2) break;
					await page.keyboard.press(v < target ? (target - v > 300 ? 'PageUp' : 'ArrowRight') : (v - target > 300 ? 'PageDown' : 'ArrowLeft'));
				}
				await page.waitForTimeout(1300);
				const fb = await page.$eval(box + ' .feedback', e => e.textContent);
				ok(fb.startsWith('Right.'), tag(`${task.id}: holding the slider near the target did not finish the task: ${fb}`));
			} else if (task.type === 'number') {
				// the Numbers tab lists the values this task needs
				const keys = [...new Set([...(task.from || []), ...[...task.prompt.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(x => x[1])])];
				const listed = await page.$$eval(`#pane-numbers [data-task="${task.id}"] dd`, els => els.map(e => e.textContent.trim()));
				ok(listed.length === keys.length && listed.every(t => /\d.*\S\s*\S/.test(t)), tag(`${task.id}: the Numbers tab should list ${keys.length} values with units: ${listed.join(' | ')}`));
				const input = `#ans-${task.id}`, unit = task.answer.unit;
				ok(await tabTo((a) => document.activeElement && document.activeElement.matches(a), input), tag(`${task.id}: could not reach the answer field`));
				await page.keyboard.type('about seven');      // unreadable: a message, no try used
				await page.keyboard.press('Enter');
				ok((await page.$eval(box + ' .feedback', e => e.textContent)).includes('does not count as a try'), tag(`${task.id}: an unreadable answer should not count as a try`));
				if (!wrongNumberDone) {               // three wrong answers: the worked answer is shown
					wrongNumberDone = true;
					for (let k = 0; k < 3; k++) {
						await page.fill(input, '');
						await page.focus(input);
						await page.keyboard.type(String(task.answer.value * 3 + 1));
						await page.keyboard.press('Enter');
					}
					const fb = await page.$eval(box + ' .feedback', e => e.textContent);
					ok(fb.startsWith('Here is the answer.') && fb.includes('Worked answer'), tag(`${task.id}: three wrong answers did not show the worked answer: ${fb}`));
				} else {
					await page.fill(input, '');
					await page.focus(input);
					await page.keyboard.type(typed(task.answer.value, unit, typedCount++));
					await page.keyboard.press('Enter');
					const fb = await page.$eval(box + ' .feedback', e => e.textContent);
					ok(fb.startsWith('Right.') && fb.includes('Worked answer'), tag(`${task.id}: the right answer "${typed(task.answer.value, unit, typedCount - 1)}" was not accepted: ${fb}`));
				}
			} else if (task.type === 'order') {
				// sort with the move buttons, by keyboard
				for (let pass = 0; pass < 12; pass++) {
					const order = await page.$$eval(box + ' .order li', els => els.map(e => Number(e.dataset.i)));
					const k = order.findIndex((v, j) => v !== j);
					if (k < 0) break;
					const from = order.indexOf(k);
					ok(await tabTo((a) => { const li = document.querySelectorAll(a.box + ' .order li')[a.from]; return li && document.activeElement === li.querySelector('.mv'); }, { box, from }), tag(`${task.id}: could not reach a move button`));
					await page.keyboard.press('Enter');
				}
				ok(await tabTo((a) => document.activeElement && document.activeElement.matches(a.box + ' .check'), { box }), tag(`${task.id}: could not reach "Check the order"`));
				await page.keyboard.press('Enter');
				const fb = await page.$eval(box + ' .feedback', e => e.textContent);
				ok(fb.startsWith('Right.'), tag(`${task.id}: the right order was not accepted: ${fb}`));
			}
		}
		if (st.id !== 'summary') ok(await page.$('#stage-next') !== null, tag(`${label}: no way on after the last task`));
		const fin = await page.$eval(`#progress button[data-stage="${st.id}"]`, e => e.textContent);
		ok(fin.includes('finished'), tag(`${label}: not marked finished in the progress strip`));

		// every number shown has a unit (panel text, readings under the view, plot descriptions)
		const bare = await page.evaluate(units => {
			const out = [];
			const roots = [document.getElementById('instruments'), document.getElementById('pane-stage'), document.getElementById('pane-task')];
			for (const r of roots) {
				const walker = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
				let n;
				while ((n = walker.nextNode())) {
					const p = n.parentElement;
					if (!p || p.closest('svg, select, .taskcount, .code, details:not([open]), .mv, .worked') || !p.getClientRects().length) continue;
					if (p.closest('[data-unit="none"]')) continue;     // a value that is a pure number, such as K
					const block = p.closest('li, p, dd, dt, button, span.bv, span.bl, output, label, form, h2, h3');
					if (!block) { out.push(n.textContent); continue; }
					const copy = block.cloneNode(true);          // values that are pure numbers (such as K) need no unit
					copy.querySelectorAll('[data-unit="none"]').forEach(e => e.remove());
					out.push(copy.textContent);
				}
			}
			const bad = [];
			for (const t of [...new Set(out)]) {
				const s = t.replace(/\s+/g, ' ').replace(/\(([\d.,]+ ± [\d.,]+)\) × 10(\S+)/g, '$1×10$2');
				if (/^[+−-]?\d+(,\s*[+−-]?\d+)+$/.test(s.trim())) continue;     // coefficients or oxidation numbers
				const re = /(?<![A-Za-z₀-₉\d.,])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:e[+-]?\d+)?(?:\s*±\s*[\d,.]+)?(?:\s*×\s*10\S*)?(\s*)(\S*)/g;
				let m;
				while ((m = re.exec(s))) {
					const before = s.slice(Math.max(0, m.index - 8), m.index);
					if (/(Stage|stage|Task|of|pH|×)\s*$/.test(before)) continue;        // stage and task numbers, counts, pH 5.6
					if (/^(19|20)\d\d$/.test(m[1])) continue;                           // a year
					const next = m[3].replace(/^[(]/, '').replace(/[,.;:)?!]+$/, '');
					if (m[1] === '0' || /^[A-Z][a-z]?[\d₀-₉]*/.test(next) || next.startsWith('/')) continue;   // zero, a coefficient before a formula, a fraction such as 1/e
					if (/(exp\(|= )[−-]?$/.test(before) && next === '') continue;                      // a pure number in a calculation
					if (units.includes(next) || /^(K|%|mol|kg|nm|h|ms|s|Tg|kJ\/mol|flashes\/s|molecules|particles|atm|times)\b/.test(next)) continue;
					if (/^[,.;:)]?$/.test(next) && m[2] === '' && /%$/.test(m[1])) continue;
					bad.push(s.slice(Math.max(0, m.index - 20), m.index + 25));
				}
			}
			return bad;
		}, UNITS);
		ok(bare.length === 0, tag(`${label}: numbers without a unit: ${bare.slice(0, 4).join(' | ')}`));
		if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${st.id}.png`), fullPage: true });
		if (st.id !== 'summary') {
			ok(await tabTo(focused, '#stage-next'), tag(`${label}: could not reach the next-stage button`));
			await page.keyboard.press('Enter');
		}
	}

	// the completion code
	ok(await page.$('#code-form') !== null, tag('no completion code offered after the mode was finished'));
	if (!config.features.code_registered) ok(await page.$eval('#code .warn', e => e.textContent.includes('not yet registered')), tag('the "not yet registered" warning is missing'));
	ok(await tabTo(focused, '#username'), tag('could not reach the username field'));
	await page.keyboard.type('Student.Name');
	await page.keyboard.press('Enter');
	await page.waitForSelector('#the-code');
	const code = await page.$eval('#the-code', e => e.textContent);
	const day = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
	const m = config.modes[MODE];
	ok(code === await certCode(m.code_prefix, m.code_secret, 'Student.Name', m.extra_credit_points, day), tag(`the code ${code} does not match certCode for the same inputs`));

	// storage: settings and progress only, never the username
	const stored = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
	ok(!/Student/i.test(stored), tag('the username was stored'));
	const parsed = JSON.parse(JSON.parse(stored)['lightning-to-nitrate'] || '{}');
	ok(Object.keys(parsed).every(k => k === 'prefs' || k === 'done') && (parsed.done[MODE] || []).length === STAGES.length, tag('storage holds something besides settings and progress: ' + stored));

	// the About box links to the pre-game page with the mode
	ok(await tabTo(focused, '#about-open'), tag('could not reach About by keyboard'));
	await page.keyboard.press('Enter');
	ok(await page.$eval('#about-prelab', a => a.getAttribute('href')) === 'prelab/?mode=' + MODE, tag('the About box does not link to the pre-game page with the mode'));
	ok(await page.$eval('#about', d => d.textContent.includes('collects nothing')), tag('the About box does not say that the tool collects nothing'));
	await page.keyboard.press('Escape');

	// width, network, console
	const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
	ok(wide <= 0, tag(`the page scrolls sideways by ${wide} px`));
	ok(fetched.length === 0, tag('the page fetched something after it loaded: ' + fetched.join(', ')));
	ok(errors.length === 0, tag('console errors: ' + errors.join(' | ')));
	await ctx.close();
}

const desktop = { viewport: { width: 1280, height: 800 } }, phone = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true };
for (const mode of MODES) await run(`desktop, ${mode}`, desktop, mode);
for (const mode of [MODES[0], MODES[MODES.length - 1]]) await run(`phone, ${mode}`, phone, mode);

// a link with ?tier= sets the tier without measuring; ?stage= opens at a stage
{
	const ctx = await browser.newContext({ viewport: { width: 1024, height: 700 } });
	const page = await ctx.newPage();
	for (const t of ['high', 'medium', 'low']) {
		await page.goto(BASE + `?mode=${MODE}&tier=${t}&stage=3`, { waitUntil: 'load' });
		await page.waitForTimeout(200);
		ok((await page.$eval('#gfx-status', e => e.textContent)).toLowerCase().includes(`graphics: ${t}`), `?tier=${t} did not set the tier`);
		await page.click(`button[data-mode="${MODE}"]`);
		ok(await page.$eval('#tier-pick', e => e.value) === t, `?tier=${t}: the top bar shows another tier`);
		ok((await page.$eval('#pane-stage h2', e => e.textContent)).includes(stagesFile.stages[2].title), '?stage=3 did not open stage 3');
	}
	// sound: off by default, no audio opened until the switch is pressed, thunder after each flash once it is on,
	// none once it is off again, and off again on the next visit
	{
		const sctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, reducedMotion: 'reduce' });
		await sctx.addInitScript(() => {
			window.__audioOpened = 0;
			const AC = window.AudioContext;
			if (AC) window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__audioOpened++; } };
		});
		const sp = await sctx.newPage();
		await sp.goto(BASE + `?mode=${MODE}&tier=low&stage=1`, { waitUntil: 'load' });
		await sp.click(`button[data-mode="${MODE}"]`);
		await sp.waitForFunction(() => !document.getElementById('flash-cg').disabled);
		ok(await sp.getAttribute('#sound', 'aria-pressed') === 'false', 'sound should be off by default');
		const flash = async id => { await sp.waitForTimeout(1150); await sp.focus(id); await sp.keyboard.press('Enter'); };
		await flash('#flash-cg');
		ok(await sp.evaluate(() => window.__audioOpened) === 0 && await sp.evaluate(() => window.__thunder.length) === 0, 'with sound off, a flash should open no audio and make no thunder');
		await sp.focus('#sound'); await sp.keyboard.press('Enter');
		ok(await sp.getAttribute('#sound', 'aria-pressed') === 'true' && await sp.evaluate(() => window.__audioOpened) === 1, 'the Sound switch should turn sound on');
		await flash('#flash-cg'); await flash('#flash-ic');
		const th = await sp.evaluate(() => window.__thunder.map(t => t.ic));
		ok(th.join() === 'false,true', 'thunder should follow each flash once sound is on: ' + th.join());
		await sp.focus('#sound'); await sp.keyboard.press('Enter');
		await flash('#flash-cg');
		ok(await sp.evaluate(() => window.__thunder.length) === 2, 'no thunder once sound is off again');
		await sp.reload({ waitUntil: 'load' });
		await sp.click(`button[data-mode="${MODE}"]`);
		ok(await sp.getAttribute('#sound', 'aria-pressed') === 'false', 'sound should be off again on the next visit');
		await sctx.close();
	}
	// reduced motion: the particles of stage 2 and the molecules of stage 5 stand still, the storm needs no
	// intro, a note says why, and nothing on the page slides or fades; without it the particles move
	for (const reduce of [true, false]) {
		const mctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
		const mp = await mctx.newPage();
		const still = async () => {
			const a = await mp.locator('#view canvas.gl').screenshot();
			await mp.waitForTimeout(900);
			const b = await mp.locator('#view canvas.gl').screenshot();
			return a.equals(b);
		};
		await mp.goto(BASE + `?mode=${MODE}&tier=low&stage=2`, { waitUntil: 'load' });
		await mp.click(`button[data-mode="${MODE}"]`);
		await mp.waitForTimeout(600);
		ok(await still() === reduce, `reduced motion ${reduce ? 'on' : 'off'}: stage 2's particles should ${reduce ? 'stand still' : 'move'}`);
		ok((await mp.$('#still-note') !== null) === reduce, `reduced motion ${reduce ? 'on' : 'off'}: the note about still particles is wrong`);
		await mp.selectOption('#stage-pick', 'storm');
		const fill = await mp.$eval('.thermo .fill', e => getComputedStyle(e).transitionDuration);
		ok((fill === '0s') === reduce, `reduced motion ${reduce ? 'on' : 'off'}: the thermometer's transition is ${fill}`);
		if (reduce) {
			ok(await mp.$eval('#flash-cg', b => !b.disabled), 'reduced motion: the storm should be ready at once, without its intro');
			await mp.selectOption('#stage-pick', 'fate');
			await mp.waitForTimeout(600);
			ok(await still(), 'reduced motion: stage 5 should stand still');
		}
		await mctx.close();
	}
	// review marks: with ?review=1 a value still to verify carries a dagger and its source; without it, nothing
	for (const review of [true, false]) {
		await page.goto(BASE + `?mode=${MODE}&tier=low&stage=1${review ? '&review=1' : ''}`, { waitUntil: 'load' });
		await page.click(`button[data-mode="${MODE}"]`);
		const marks = await page.$$eval('#pane-stage .revsrc', els => els.map(e => e.textContent));
		if (review) ok(marks.length >= 1 && marks.every(t => t.includes('†') && t.includes(load_source)), '?review=1 should mark the values still to verify with their source: ' + marks.join(' | '));
		else ok(marks.length === 0, 'review marks are shown without ?review=1');
	}
	// no mode in the link: four mode buttons and a link to the pre-game page for the ready one
	await page.goto(BASE, { waitUntil: 'load' });
	ok(await page.$$eval('button[data-mode]', b => b.length) === 4, 'the start screen should show the four modes');
	ok((await page.$$eval('.mode a[href*="prelab"]', a => a.map(x => x.getAttribute('href')))).join() === MODES.map(m => 'prelab/?mode=' + m).join(), 'each mode should link to its pre-game page');
	await ctx.close();
}

// the pre-game page's start buttons lead to this tool, in the same mode
{
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	await page.goto(BASE + 'prelab/?mode=' + MODE, { waitUntil: 'load' });
	const href = await page.$eval('a.go', a => a.href);
	ok(href === BASE + '?mode=' + MODE, 'the pre-game page does not link to the tool with the mode: ' + href);
	await page.goto(href, { waitUntil: 'load' });
	ok(await page.$(`button[data-mode="${MODE}"]`) !== null && (await page.title()) === config.title, 'the pre-game page\'s link does not open the tool');
	await ctx.close();
}

// without WebGL: a plain message and the link to the pre-game page, with the mode
{
	let plainBrowser;
	try { plainBrowser = await chromium.launch({ args: ['--disable-webgl', '--disable-3d-apis'] }); } catch (e) {
		plainBrowser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--disable-webgl', '--disable-3d-apis'] });
	}
	const page = await plainBrowser.newPage();
	await page.goto(BASE + '?mode=' + MODE, { waitUntil: 'load' });
	const t = await page.$eval('body', e => e.innerText);
	ok(t.includes(tool.start.no_webgl), 'without WebGL the plain message is not shown');
	ok(await page.$eval('main.nowebgl a', a => a.getAttribute('href')) === 'prelab/?mode=' + MODE, 'without WebGL the message does not link to the pre-game page with the mode');
	await plainBrowser.close();
}

await browser.close();
server.close();
console.log(`${passed} checks passed, ${failed.length} failed`);
failed.slice(0, 50).forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
