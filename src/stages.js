// The six stages and the summary: for each, the 3D scene, the instruments under the view (controls and live
// readings), the Plot tab, and the controls that tasks watch. Every sentence comes from data/tool.json or
// data/stages.json, and every value from data/ or from the model.

import { buildStorm } from './scenes/storm.js';
import { buildParcel } from './scenes/channel.js';
import { buildFate, STATE_COLORS, STATE_SHAPES } from './scenes/fate.js';
import { buildRain } from './scenes/rain.js';
import { text, plainText, reviewNote, reviewing } from './text.js';
import { esc, plain, percent, duration, quantity, number } from './format.js';
import { linePlot, legend, bars, band, table, PATTERNS } from './plot.js';
import { trajMap, positionAt, duration as pathHours, latText, lonText } from './trajmap.js';

const SPECIES = ['N2', 'O2', 'NO', 'N', 'O'];

function el(tag, attrs = {}, html) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
	if (html != null) e.innerHTML = html;
	return e;
}

function control(initial) {                   // a value that tasks can watch
	let value = initial;
	const subs = new Set();
	return {
		get value() { return value; },
		set(v) { value = v; subs.forEach(f => f(v)); },
		subscribe(f) { subs.add(f); return () => subs.delete(f); }
	};
}

const kelvin = T => plain(Math.round(T)) + ' K';
const hours = h => plain(h, 1) + ' h';

// A slider with its label and value, and Page Up / Page Down for bigger steps
function slider(id, s, value, unitText) {
	const wrap = el('div', { class: 'slider' });
	const lab = el('label', { for: id }, text(s.label, {}, false));
	const input = el('input', { type: 'range', id, min: s.min, max: s.max, step: s.step, value });
	const out = el('output', { for: id, id: id + '-out' }, unitText(value));
	const valueText = v => { const d = document.createElement('span'); d.innerHTML = unitText(v); return d.textContent; };
	input.addEventListener('keydown', e => {
		if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
		e.preventDefault();
		const v = Math.max(s.min, Math.min(s.max, Number(input.value) + (e.key === 'PageUp' ? 1 : -1) * (s.page_step || s.step * 10)));
		input.value = v;
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
	input.addEventListener('input', () => { out.innerHTML = unitText(Number(input.value)); input.setAttribute('aria-valuetext', valueText(Number(input.value))); });
	input.setAttribute('aria-valuetext', valueText(value));
	wrap.append(lab, input, out);
	return { wrap, input, out };
}

// ------------------------------------------------------------------ stage 1
function storm(ctx) {
	const w = ctx.tool.storm;
	const s3d = buildStorm(ctx, 'storm');
	const ins = el('div', { class: 'ins storm' });
	const row = el('div', { class: 'row' });
	const cg = el('button', { type: 'button', id: 'flash-cg', class: 'act' }, esc(w.cg_button));
	const ic = el('button', { type: 'button', id: 'flash-ic', class: 'act' }, esc(w.ic_button));
	row.append(cg, ic);
	const thermo = el('div', { class: 'thermo', id: 'thermometer' });
	const thermoText = el('p', { class: 'reading', 'aria-live': 'polite' }, esc(w.thermometer_waiting));
	thermo.append(el('span', { class: 'tlabel' }, esc(w.thermometer)), el('span', { class: 'tube', 'aria-hidden': 'true' }, '<span class="fill"></span>'), thermoText);
	ins.append(row, thermo);
	const fire = isIC => {
		const r = s3d.strike(isIC);
		if (r === 'flash' || r === 'glow') {
			thermo.classList.add('hot');
			thermoText.innerHTML = text(w.thermometer_after);
			ctx.announce(plainText(r === 'glow' ? w.glow_said : isIC ? w.ic_said : w.flash_said));
			ctx.flashed(isIC);
		}
	};
	cg.addEventListener('click', () => fire(false));
	ic.addEventListener('click', () => fire(true));
	const sync = () => { cg.disabled = ic.disabled = !s3d.ready; };
	sync();
	const update = s3d.update;
	s3d.update = (dt, t, now) => { update(dt, t, now); sync(); };
	return { s3d, ins, plot: null, described: w.described, scale: 'none', controls: {} };
}

// ------------------------------------------------------------------ stage 2
function channel(ctx) {
	const w = ctx.tool.channel;
	const s3d = buildParcel(ctx);
	const temperature = control(w.slider.start);
	const ins = el('div', { class: 'ins channel' });
	const sl = slider('temperature', w.slider, w.slider.start, kelvin);
	const readout = el('p', { class: 'reading', id: 'channel-readout' });
	const barsBox = el('div', { class: 'barsbox', id: 'channel-bars' });
	const scaleNote = el('p', { class: 'scalenote', id: 'scale-note' });
	ins.append(sl.wrap, readout, barsBox, scaleNote);
	if (ctx.reducedMotion) ins.appendChild(el('p', { class: 'muted', id: 'still-note' }, text(w.still)));

	const plotBox = el('div', { class: 'plotbox' });
	const visited = new Map();
	const draw = () => {
		const T = temperature.value;
		const x = ctx.model.equilibrium(T);
		visited.set(T, x.NO);
		s3d.setTemperature(T);
		s3d.box.setMix(x);
		readout.innerHTML = text(w.readout, { T: kelvin(T), x: percent(100 * x.NO) });
		const rows = SPECIES.map(s => ({ label: text(w.species[s], {}, false), value: 100 * x[s], pattern: s, text: percent(100 * x[s]) }));
		rows.splice(3, 0, { label: esc(w.magnified), value: 100 * x.NO * w.magnify, pattern: 'NOx10', text: percent(100 * x.NO) });
		barsBox.innerHTML = `<p class="cap">${text(w.bars_title)}</p>` + bars(rows, 100, { title: plainText(w.bars_title), labelWidth: 200 });
		scaleNote.innerHTML = text(w.scale, { L: plain(s3d.barNm) + ' nm', box: plain(Number(s3d.side.toPrecision(2))) + ' nm', n: String(s3d.box.count), T: kelvin(T) });
		drawPlot();
	};
	const drawPlot = () => {
		const pts = [...visited.entries()].sort((a, b) => a[0] - b[0]).map(([T, x]) => [T, 100 * x]);
		const best = pts.reduce((a, b) => (b[1] > a[1] ? b : a), pts[0]);
		const series = [{ points: pts, color: PATTERNS.NO.color, dotsOnly: true, label: 'NO' }];
		const ymax = Math.max(1, Math.ceil(Math.max(...pts.map(p => p[1])) + 0.5));
		plotBox.innerHTML = `<h3>${text(w.plot_title)}</h3>` +
			linePlot({ title: plainText(w.plot_title), x: { min: w.slider.min, max: w.slider.max, label: w.plot_x }, yL: { min: 0, max: ymax, label: w.plot_y }, series, height: 260 }) +
			`<p class="said" aria-live="polite">${pts.length < 2 ? text(w.plot_empty) : text(w.plot_said, { n: String(pts.length), lo: kelvin(pts[0][0]), hi: kelvin(pts[pts.length - 1][0]), peak_T: kelvin(best[0]), peak_x: percent(best[1]) })}</p>` +
			`<details><summary>Values as text</summary>${table(esc(w.plot_title), [esc(w.plot_x), esc(w.plot_y)], pts.map(([T, y]) => [kelvin(T), percent(y)]))}</details>`;
	};
	sl.input.addEventListener('input', () => { temperature.set(Number(sl.input.value)); draw(); });
	draw();
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'bar', controls: { temperature } };
}

// ------------------------------------------------------------------ stage 3
function cooldown(ctx) {
	const w = ctx.tool.cooldown;
	const s3d = buildParcel(ctx);
	const ins = el('div', { class: 'ins cooldown' });
	const lab = el('label', { for: 'cooling-rate' }, esc(w.rate_label));
	const select = el('select', { id: 'cooling-rate' });
	w.rates.forEach(r => select.appendChild(el('option', { value: String(r.scale) }, esc(r.label))));
	select.value = String(ctx.cooling.scale_choices.default);
	const run = el('button', { type: 'button', id: 'cool-run', class: 'act' }, esc(w.run_button));
	const now = el('p', { class: 'reading', id: 'cool-now' });
	const result = el('p', { class: 'result', id: 'cool-result', 'aria-live': 'polite' });
	const row = el('div', { class: 'row' });
	row.append(lab, select, run);
	ins.append(row, now, result);
	if (ctx.reducedMotion) ins.appendChild(el('p', { class: 'muted', id: 'still-note' }, text(ctx.tool.channel.still)));
	if (reviewing()) {
		const tail = ctx.cooling.nodes.filter(n => n.status === 'to-verify' || n.status === 'draft');
		ins.insertAdjacentHTML('beforeend', `<p class="revline">${esc(w.rate_label)}:${reviewNote(ctx.cooling.scale_choices)}<br>${esc(w.nodes_to_verify)} ${tail.map(n => `${kelvin(n.T.value)} at ${duration(n.t.value)}${reviewNote(n)}`).join('; ')}</p>`);
	}
	const plotBox = el('div', { class: 'plotbox' }, `<h3>${text(w.plot_title)}</h3><p class="said">${text(w.plot_empty)}</p>`);
	const scale = control(Number(select.value));
	const nodes = ctx.cooling.nodes;
	let anim = null;                             // { data, start, rate }
	const T0 = nodes[0].T.value;
	s3d.setTemperature(T0);
	s3d.box.setMix(ctx.model.equilibrium(T0));          // the parcel starts at equilibrium at the first node
	const series = (data, upto) => {
		const shown = data.samples.filter(p => p.t <= upto);
		return [
			{ points: shown.map(p => [p.t, 100 * p.x_NO_equilibrium]), color: '#b9770e', dash: '7 5', label: w.line_eq },
			{ points: shown.map(p => [p.t, 100 * p.x_NO]), color: PATTERNS.NO.color, width: 3.2, label: w.line_actual, marker: true },
			{ points: shown.map(p => [p.t, p.T]), axis: 'R', color: '#474d57', dash: '2 4', width: 1.8, label: w.line_T }
		];
	};
	const rateLabel = () => w.rates.find(r => r.scale === scale.value).label;
	const drawPlot = (data, upto, final) => {
		const s = data.samples, t0 = s[0].t, t1 = s[s.length - 1].t;
		const ymax = Math.ceil(Math.max(...s.map(p => 100 * Math.max(p.x_NO, p.x_NO_equilibrium))) + 0.5);
		const ser = series(data, upto);
		let html = `<h3>${text(w.plot_title)}</h3>` + linePlot({ title: plainText(w.plot_title), x: { min: t0, max: t1, log: true, label: w.plot_x }, yL: { min: 0, max: ymax, label: w.plot_y_left }, yR: { min: 0, max: T0, label: w.plot_y_right }, series: ser, height: 300 }) + legend(ser);
		if (final) {
			const a = s[0], b = s[s.length - 1];
			html += `<p class="said">${text(w.plot_said, { rate: esc(rateLabel()), span: duration(t1 - t0), T0: kelvin(a.T), T1: kelvin(b.T), eq0: percent(100 * a.x_NO_equilibrium), eq1: percent(100 * b.x_NO_equilibrium), x0: percent(100 * a.x_NO), x1: percent(100 * b.x_NO) })}</p>` +
				`<details><summary>Values as text</summary>${table(esc(w.plot_title), [esc(w.table_t), esc(w.plot_y_right), esc(w.line_eq) + ' (% of the air)', esc(w.line_actual) + ' (% of the air)'], s.map(p => [duration(p.t), kelvin(p.T), percent(100 * p.x_NO_equilibrium), percent(100 * p.x_NO)]))}</details>`;
		}
		plotBox.innerHTML = html;
	};
	const showAt = (data, p) => {
		const s = data.samples;
		let i = s.findIndex(q => q.t >= p);
		if (i < 0) i = s.length - 1;
		const q = s[i];
		s3d.setTemperature(q.T);
		const x = q.x_NO;
		if (data.mix) s3d.box.setMix(data.mix[i]);
		now.innerHTML = text(w.now, { t: duration(q.t), T: kelvin(q.T), eq: percent(100 * q.x_NO_equilibrium), x: percent(100 * x) });
	};
	const finish = data => {
		const s = data.samples, b = s[s.length - 1];
		showAt(data, Infinity);
		drawPlot(data, Infinity, true);
		result.innerHTML = text(w.result, { T: kelvin(b.T), x: percent(100 * data.x_NO_frozen), eq: percent(100 * b.x_NO_equilibrium) });
		if (w.same_T.modes.includes(ctx.mode)) {
			// the temperature below the peak at which equilibrium gives the NO that is left (bisection on the model)
			let lo = s[s.length - 1].T, hi = ctx.constants.peak_T.value;
			for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (ctx.model.equilibrium(mid).NO < data.x_NO_frozen) lo = mid; else hi = mid; }
			result.innerHTML += ' <span id="cool-same-T">' + text(w.same_T, { T: plain(Math.round((lo + hi) / 20) * 10) + ' K' }) + '</span>';
		}
		run.disabled = false; select.disabled = false;
		ctx.cooled(scale.value, data);
	};
	run.addEventListener('click', async () => {
		run.disabled = true; select.disabled = true;
		result.textContent = '';
		now.innerHTML = esc(w.working);
		const data = await ctx.freezeOut(scale.value);
		if (!data) { run.disabled = false; select.disabled = false; return; }
		if (ctx.reducedMotion) { finish(data); return; }
		anim = { data, start: performance.now() };
	});
	select.addEventListener('change', () => { scale.set(Number(select.value)); });
	const update = s3d.update;
	s3d.update = (dt, t, nowMs) => {
		update(dt, t);
		if (!anim) return;
		const s = anim.data.samples, t0 = s[0].t, t1 = s[s.length - 1].t;
		const f = Math.min(1, (nowMs - anim.start) / 1000 / w.run_seconds);
		const tt = Math.exp(Math.log(t0) + f * (Math.log(t1) - Math.log(t0)));
		showAt(anim.data, tt);
		if (!anim.lastDraw || nowMs - anim.lastDraw > 120 || f >= 1) { drawPlot(anim.data, tt, false); anim.lastDraw = nowMs; }
		if (f >= 1) { const d = anim.data; anim = null; finish(d); }
	};
	ctx.prefetch();
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'bar', controls: { cooling_scale: scale } };
}

// ------------------------------------------------------------------ stage 4
function perFlash(ctx) {
	const w = ctx.tool.per_flash, C = ctx.constants, R = w.routes;
	const s3d = buildStorm(ctx, 'perflash');
	const ins = el('div', { class: 'ins perflash' });
	const two = R.modes.includes(ctx.mode);         // General Chemistry: two routes side by side; otherwise one card
	const world = el('div', { class: 'card world' }, `<h3>${text(w.world_title)}</h3><p>${text(w.world)}</p>`);
	const main = C.no_per_flash, pts = w.band_points.map(p => ({ ...C[p.key], label: p.label, key: p.key }));
	const lo = C.global_lightning_N_low.value, high = C.global_lightning_N_high.value, est = C.global_from_flash_rate;
	const plotBox = el('div', { class: 'plotbox' });
	const marks = { energy: null, air: null };
	const molText = n => plain(Number(n.toPrecision(3))) + ' mol';
	const drawPlot = () => {
		const routeVals = [marks.energy, marks.air].filter(v => v != null);
		const hi = Math.max(main.value + main.uncertainty, ...pts.map(p => p.value + p.uncertainty), ...routeVals);
		const routePts = two ? [[marks.energy, 'diamond'], [marks.air, 'triangle']].filter(([v]) => v != null).map(([v, shape]) => ({ value: v, shape })) : [];
		plotBox.innerHTML = `<h3>${text(w.band_title)}</h3>` +
			band({ title: plainText(w.band_title), min: 0, max: Math.ceil(hi * 1.1 / 100) * 100, lo: main.value - main.uncertainty, hi: main.value + main.uncertainty, mid: main.value, axisLabel: w.band_x,
				points: pts.map(p => ({ lo: p.value - p.uncertainty, hi: p.value + p.uncertainty, mid: p.value })), marks: routePts }) +
			`<ul class="legend"><li><span class="key band" aria-hidden="true"></span>${text(w.band_main)}</li>${pts.map((p, i) => `<li><span class="key ${i ? 'sq' : 'dot'}" aria-hidden="true"></span>${text('{' + p.key + '}')}: ${esc(p.label)}</li>`).join('')}` +
			(two ? `<li><span class="key diamond" aria-hidden="true"></span>${esc(R.mark_energy)}${marks.energy != null ? ': ' + molText(marks.energy) : ''}</li><li><span class="key triangle" aria-hidden="true"></span>${esc(R.mark_air)}${marks.air != null ? ': ' + molText(marks.air) : ''}</li>` : '') + '</ul>' +
			`<p class="said">${text(w.band_said)}${two && marks.energy != null && marks.air != null ? ' ' + text(R.said, { e: molText(marks.energy), a: molText(marks.air) }) : ''}</p>` +
			`<h3>${text(w.world_title)}</h3>` +
			bars([{ label: esc(ctx.tool.summary.bars[0].label), value: est.value, range: [lo, high], pattern: 'a', text: quantity(est) }], high * 1.25, { title: plainText(w.world_title), axisLabel: w.world_x }) +
			`<p class="said">${text(w.world_said)}</p>`;
	};
	if (!two) {
		const card = el('div', { class: 'card', id: 'flash-card' });
		card.innerHTML = `<h3>${text(w.card_title)}</h3><dl>${w.rows.map(r => `<div><dt>${esc(r.label)}</dt><dd>${text('{' + r.key + '}')}</dd></div>`).join('')}</dl>`;
		ins.append(card, world);
	} else {
		const E = R.energy, A = R.air;
		const eS = { label: E.slider.label, min: C.flash_energy_low.value, max: C.flash_energy_high.value, step: E.slider.step, page_step: E.slider.page_step };
		const joules = v => number(v) + ' J';
		const eCard = el('div', { class: 'card route', id: 'route-energy' }, `<h3>${text(E.title)}</h3>`);
		const eSl = slider('flash-energy', eS, eS.min, joules);
		const eOut = el('p', { class: 'reading', id: 'route-energy-out' });
		eCard.append(eSl.wrap, eOut);
		const aCard = el('div', { class: 'card route', id: 'route-air' }, `<h3>${text(A.title)}</h3>`);
		const aSl = slider('heated-air', A.slider, A.slider.start, v => plain(v) + ' mol');
		const aOut = el('p', { class: 'reading', id: 'route-air-out' });
		aCard.append(aSl.wrap, aOut, el('p', { class: 'muted' }, text(A.fraction_note)));
		const routes = el('div', { class: 'routes' });
		routes.append(eCard, aCard);
		ins.append(routes, world);
		let frozen = null;                         // stage 3's model result for lightning's cooling rate
		const drawE = () => {
			const n = C.yield_per_joule.value * Number(eSl.input.value) / C.avogadro.value;
			marks.energy = n;
			eOut.innerHTML = text(E.result, { E: joules(Number(eSl.input.value)), n: molText(n) });
		};
		const drawA = () => {
			if (frozen == null) { aOut.innerHTML = esc(ctx.tool.cooldown.working); return; }
			const air = Number(aSl.input.value), n = frozen * air;
			marks.air = n;
			aOut.innerHTML = text(A.result, { x: percent(100 * frozen), air: plain(air) + ' mol', n: molText(n) });
		};
		eSl.input.addEventListener('input', () => { drawE(); drawPlot(); });
		aSl.input.addEventListener('input', () => { drawA(); drawPlot(); });
		drawE(); drawA();
		ctx.freezeOut(ctx.cooling.scale_choices.default).then(r => { if (r) { frozen = r.x_NO_frozen; drawA(); drawPlot(); } });
	}
	drawPlot();
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'none', controls: {} };
}

// ------------------------------------------------------------------ stage 5
function fate(ctx) {
	const w = ctx.tool.fate, F = ctx.fate;
	const s3d = buildFate(ctx);
	const T = w.trajectories;
	const forward = ctx.trajectories ? ctx.trajectories.paths.filter(p => p.direction === 'forward') : [];
	const clockMax = forward.length ? pathHours(forward) : w.clock_max.value;   // real paths: the clock runs as long as they do
	const lifeS = { label: w.lifetime_label, min: F.nox_lifetime.low.value, max: F.nox_lifetime.high.value, step: w.lifetime_step, page_step: w.lifetime_step * 6 };
	let t = 0, running = false, rained = false, lastPlot = 0;
	const ins = el('div', { class: 'ins fate' });
	const clock = el('p', { class: 'clock', id: 'fate-clock', role: 'timer' });
	const go = el('button', { type: 'button', id: 'clock-go', class: 'act' }, esc(w.clock_start));
	const reset = el('button', { type: 'button', id: 'clock-reset' }, esc(w.clock_reset));
	const rainB = el('button', { type: 'button', id: 'make-rain', class: 'act' }, esc(w.rain_button));
	const life = slider('lifetime', lifeS, F.nox_lifetime.default.value, hours);
	const legendBox = el('ul', { class: 'legend counts', id: 'fate-counts' });
	const steps = el('ol', { class: 'eqs', id: 'fate-steps', 'aria-live': 'polite' });
	const result = el('p', { class: 'result', id: 'fate-result', 'aria-live': 'polite' });
	const row = el('div', { class: 'row' });
	row.append(go, reset, rainB);
	const mapBox = el('div', { class: 'trajbox', id: 'fate-map' });
	ins.append(clock, row, life.wrap, legendBox, el('p', { class: 'cap' }, esc(w.steps_title)), steps, result, mapBox);
	if (reviewing()) life.wrap.insertAdjacentHTML('beforeend', `<p class="revline">${['low', 'default', 'high'].map(k => `${hours(F.nox_lifetime[k].value)}${reviewNote(F.nox_lifetime[k])}`).join('<br>')}</p>`);
	if (!forward.length) mapBox.innerHTML = `<p class="notloaded" id="fate-paths-not-loaded">${text(T.not_loaded)}</p>`;
	const drawMap = () => {
		if (!forward.length) return;
		const p0 = forward[0];
		const m = trajMap({ paths: forward, age: t, title: plainText(T.map_title), pathLabel: (i, p) => text(T.path_label, { i: String(i + 1), h: plain(p.start_height.value) + ' m' }) });
		const where = forward.map((p, i) => {
			const q = positionAt(p, t);
			return q.inside ? text(T.where, { i: String(i + 1), lat: latText(q.lat), lon: lonText(q.lon), h: plain(Math.round(q.height_m)) + ' m' })
				: text(T.ended, { i: String(i + 1), end: hours(Math.abs(p.points[p.points.length - 1].age_h)) });
		}).join(' ');
		mapBox.innerHTML = `<h3>${text(T.map_title)}</h3>${m.svg}${m.legend}` +
			`<p class="said">${text(T.map_said, { n: String(forward.length), place: esc(p0.start_place), lat: latText(p0.start_lat), lon: lonText(p0.start_lon), time: esc(p0.start_time.replace('T', ' ').replace('Z', '')), t: hours(t), where, left: percent(100 * (1 - share())) })}</p>` +
			`<p class="muted">${text(T.weather, { data: esc([...new Set(p0.weather_data.map(g => g.model))].join(', ')) })}</p>`;
	};
	const tau = () => Number(life.input.value);
	const share = () => 1 - Math.exp(-t / tau());
	const shownSteps = new Set();
	const showStep = i => {
		if (shownSteps.has(i) || !F.steps[i]) return;
		shownSteps.add(i);
		const s = F.steps[i];
		steps.appendChild(el('li', {}, `<span>${text(s.equation, {}, false)}</span><small>${esc(s.timescale.display)}${reviewNote(s.timescale)}</small>`));
	};
	const plotBox = el('div', { class: 'plotbox' });
	const drawPlot = () => {
		const max = clockMax, n = 97;
		const ptsL = [], ptsA = [];
		for (let i = 0; i < n; i++) { const h = max * i / (n - 1), f = 1 - Math.exp(-h / tau()); ptsL.push([h, 100 * (1 - f)]); ptsA.push([h, 100 * f]); }
		const ser = [{ points: ptsL, color: PATTERNS.NO.color, label: w.line_left }, { points: ptsA, color: '#2c6b3a', dash: '8 4', width: 3, label: w.line_acid }];
		const rows = [];
		for (let h = 0; h <= max; h += max / 16) { const f = 1 - Math.exp(-h / tau()); rows.push([hours(h), percent(100 * (1 - f)), percent(100 * f)]); }
		plotBox.innerHTML = `<h3>${text(w.plot_title)}</h3>` + linePlot({ title: plainText(w.plot_title), x: { min: 0, max, label: w.plot_x }, yL: { min: 0, max: 100, label: w.plot_y }, series: ser, vline: t, height: 260 }) + legend(ser) +
			`<p class="said">${text(w.plot_said, { tau: hours(tau()), t: hours(t), left: percent(100 * (1 - share())), f: percent(100 * share()) })}</p>` +
			`<details><summary>Values as text</summary>${table(esc(w.plot_title), [esc(w.plot_x), esc(w.line_left) + ' (%)', esc(w.line_acid) + ' (%)'], rows)}</details>`;
	};
	const refresh = () => {
		clock.innerHTML = `<span>${esc(w.clock_label)}</span> <b>${hours(t)}</b>`;
		s3d.setState(t, share(), rained);
		const c = s3d.counts();
		legendBox.innerHTML = Object.entries(w.species).map(([k, name]) => `<li><span class="glyph" style="color:#${STATE_COLORS[k].toString(16).padStart(6, '0')}" aria-hidden="true">${STATE_SHAPES[k]}</span><span>${text(name, {}, false)}: ${c[k]} of ${Object.values(c).reduce((a, b) => a + b, 0)} molecules</span></li>`).join('');
		if (t > 0) showStep(0);
		if (c.HNO3 + c.NO3 > 0) showStep(1);
		if (rained) showStep(2);
		go.textContent = running ? w.clock_pause : w.clock_start;
		go.disabled = rained || t >= clockMax;
		rainB.disabled = rained;
	};
	go.addEventListener('click', () => { running = !running; refresh(); });
	reset.addEventListener('click', () => { t = 0; running = false; rained = false; result.textContent = ''; steps.innerHTML = ''; shownSteps.clear(); refresh(); drawPlot(); drawMap(); });
	rainB.addEventListener('click', () => {
		running = false; rained = true;
		refresh(); drawPlot(); drawMap();
		result.innerHTML = text(w.result, { t: hours(t), tau: hours(tau()), f: percent(100 * share()), rest: percent(100 * (1 - share())) });
		ctx.rained(share());
	});
	life.input.addEventListener('input', () => { refresh(); drawPlot(); drawMap(); });
	const update = s3d.update;
	s3d.update = (dt, tt, nowMs) => {
		if (running) {
			t = Math.min(clockMax, t + dt * w.hours_per_second);
			if (t >= clockMax) running = false;
			refresh();
			if (nowMs - lastPlot > 250) { drawPlot(); drawMap(); lastPlot = nowMs; }
		}
		update(dt, tt);
	};
	refresh(); drawPlot(); drawMap();
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'none', badge: w.badge, illustration: w.illustration, controls: {} };
}

// ------------------------------------------------------------------ stage 6
function rain(ctx) {
	const w = ctx.tool.rain;
	const s3d = buildRain(ctx);
	const ins = el('div', { class: 'ins rain' });
	const note = ctx.rainData ? '' : `<p class="notloaded" id="rain-not-loaded"><b>${esc(w.not_loaded_label)}</b> ${text(w.not_loaded)}</p>`;
	const T = w.trajectories;
	const backward = ctx.trajectories ? ctx.trajectories.paths.filter(p => p.direction === 'backward') : [];
	let paths = `<div class="trajbox" id="rain-map">`;
	if (!backward.length) paths += `<p class="notloaded" id="rain-paths-not-loaded"><b>${esc(T.not_loaded_label)}</b> ${text(T.not_loaded)}</p>`;
	else {
		const week = ctx.rainData && ctx.rainData.rain_week;
		const p0 = backward[0];
		const m = trajMap({ paths: backward, tiles: week ? week.tiles : [], tileSize: week ? week.tile_size_deg : 0, site: { lat: p0.start_lat, lon: p0.start_lon, label: p0.start_place.toUpperCase() },
			title: plainText(T.map_title), pathLabel: (i, p) => text(T.path_label, { i: String(i + 1), h: plain(p.start_height.value) + ' m' }) });
		paths += `<h3>${text(T.map_title)}</h3>${m.svg}${m.legend}` +
			(week ? `<p class="said">${text(T.map_said, { n: String(backward.length), site: esc(p0.start_place.toUpperCase()), time: esc(p0.start_time.replace('T', ' ').replace('Z', '')), hours: hours(pathHours(backward)), start: esc(week.start), end: esc(week.end), size: plain(week.tile_size_deg) + '°' })}</p>` : `<p class="said">${text(T.no_lightning)}</p>`) +
			`<p class="caveat"><b>${text(T.caveat)}</b></p>`;
	}
	paths += '</div>';
	ins.innerHTML = note + `<div class="card" id="rain-card"><h3>${text(w.card_title)}</h3><ul>${w.card.map(c => `<li>${text(c)}</li>`).join('')}</ul></div>` + paths;
	const plotBox = el('div', { class: 'plotbox' }, (note || '') + paths);
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'none', badge: w.badge, controls: {} };
}

// ------------------------------------------------------------------ summary
function summary(ctx) {
	const w = ctx.tool.summary, C = ctx.constants;
	const s3d = buildStorm(ctx, 'summary');
	const rows = w.bars.map((b, i) => ({ label: esc(b.label), value: C[b.key].value, pattern: 'abc'[i], text: quantity(C[b.key]), range: b.range ? b.range.map(k => C[k].value) : null }));
	const max = Math.max(...rows.map(r => r.value)) * 1.15;
	const chart = () => `<p class="cap">${text(w.bars_title)}</p>` + bars(rows, max, { title: plainText(w.bars_title), axisLabel: w.bars_x, labelWidth: 230 });
	const ins = el('div', { class: 'ins summary', id: 'summary-bars' }, chart());
	const plotBox = el('div', { class: 'plotbox' }, chart() +
		table(text(w.bars_title), ['Route', esc(w.bars_x)], w.bars.map(b => [esc(b.label), text('{' + b.key + '}') + (b.range ? ` (${text(w.range_said)})` : '')])));
	return { s3d, ins, plot: plotBox, described: w.described, scale: 'none', controls: {} };
}

export const BUILDERS = { storm, channel, cooldown, per_flash: perFlash, fate, rain, summary };
