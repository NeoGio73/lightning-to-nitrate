// The tool, started by src/main.js once WebGL is known to work: start screen with the graphics check, top bar, 3D view, instruments, panel (Stage, Task, Plot),
// progress strip, About box, "About this value" popovers and the completion code. See HANDOFF.md.
//
// URL parameters: ?mode=nonmajors|intro|genchem1|genchem2, ?stage=1..6, ?tier=high|medium|low.
// This build finishes the nonmajors mode (level P1 of HANDOFF.md, section 11); the other modes come next.

import { createModel } from './model.js';
import { constants, config, cooling, fate, stages, summaryStage, thermo, kinetics, tool, reference, rain, trajectories, hasAll, MODES } from './data.js';
import { createEngine, TIERS, TIER_NAMES } from './engine.js';
import { createFlashGate } from './flash.js';
import { BUILDERS } from './stages.js';
import { renderTask } from './tasks.js';
import { text, plainText, setReview } from './text.js';
import { esc, quantity, peakRange, typeset } from './format.js';
import { certCode } from './code.js';
import { createSound } from './sound.js';
import { buildStorm } from './scenes/storm.js';
import { crossesLightning } from './trajmap.js';

const READY = MODES;                          // modes finished in this build (all four since level P2)
const STORE_KEY = 'lightning-to-nitrate';
const SUMMARY = { id: 'summary', number: 7, title: summaryStage.title, say: summaryStage.say, tasks: Object.fromEntries(MODES.map(m => [m, [summaryStage.task]])) };
const ALL = [...stages, SUMMARY];
const STATUS_WORDS = {
	sourced: 'Taken from the source named here.',
	calculated: 'Worked out from other values in the tool. A checking program repeats the calculation whenever the tool changes.',
	'to-verify': 'Not yet checked against a source. The owner is checking it.',
	draft: 'A placeholder, to be replaced.'
};

// ------------------------------------------------------------------ settings and progress (this browser only)
function loadStore() {
	try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
}
const store = Object.assign({ prefs: {}, done: {} }, loadStore());
function saveStore() {
	try { localStorage.setItem(STORE_KEY, JSON.stringify({ prefs: store.prefs, done: store.done })); } catch (e) { /* storage not allowed: keep going */ }
}

const params = new URLSearchParams(location.search);
if (params.get('review') === '1') { setReview(true); document.body.classList.add('review'); }
let mode = MODES.includes(params.get('mode')) ? params.get('mode') : null;
const reducedMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
let reduceFlashes = typeof store.prefs.reduceFlashes === 'boolean' ? store.prefs.reduceFlashes : reducedMotion;
const gate = createFlashGate(config.flash_safety.max_flashes_per_second);
window.__flashes = gate.log;                // flash start times, read by test/flash.mjs; nothing is stored or sent

const $ = id => document.getElementById(id);
function el(tag, attrs = {}, html) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
	if (html != null) e.innerHTML = html;
	return e;
}
const prelabHref = m => 'prelab/?mode=' + (m || MODES[0]);
const doneSet = () => new Set(store.done[mode] || []);

document.title = config.title;
document.documentElement.lang = 'en';

// ------------------------------------------------------------------ the page
const app = $('app');
app.innerHTML = `
<a class="skip" href="#panel">Skip to the panel</a>
<header class="top">
	<span class="brand">${esc(config.title)}</span>
	<span class="modename" id="mode-name"></span>
	<label class="pick">Stage <select id="stage-pick"></select></label>
	<label class="pick">Graphics <select id="tier-pick">${TIER_NAMES.map(t => `<option value="${t}">${TIERS[t].label}</option>`).join('')}</select></label>
	<button type="button" id="sound" class="toggle" aria-pressed="false">Sound: off</button>
	<button type="button" id="reduce" class="toggle" aria-pressed="false">Reduce flashes</button>
	<button type="button" id="about-open">About</button>
</header>
<nav class="progress" aria-label="Progress through the stages"><ol id="progress"></ol></nav>
<main class="work">
	<div class="stagecol">
		<div class="view" id="view" role="img" aria-label="">
			<p class="tag nts" id="nts">${esc(tool.view.not_to_scale)}</p>
			<p class="tag prov" id="badge" hidden></p>
			<p class="tag illus" id="illus" hidden></p>
		</div>
		<div class="instruments" id="instruments"></div>
	</div>
	<aside class="panel" id="panel" tabindex="-1" aria-label="Panel">
		<div class="tabs" role="tablist" aria-label="Panel">
			<button type="button" role="tab" id="tab-stage" aria-controls="pane-stage" aria-selected="true">Stage</button>
			<button type="button" role="tab" id="tab-task" aria-controls="pane-task" aria-selected="false" tabindex="-1">Task</button>
			<button type="button" role="tab" id="tab-plot" aria-controls="pane-plot" aria-selected="false" tabindex="-1">Plot</button>
			<button type="button" role="tab" id="tab-numbers" aria-controls="pane-numbers" aria-selected="false" tabindex="-1" hidden>Numbers</button>
		</div>
		<section class="pane" role="tabpanel" id="pane-stage" aria-labelledby="tab-stage" tabindex="0"></section>
		<section class="pane" role="tabpanel" id="pane-task" aria-labelledby="tab-task" tabindex="0" hidden></section>
		<section class="pane" role="tabpanel" id="pane-plot" aria-labelledby="tab-plot" tabindex="0" hidden></section>
		<section class="pane" role="tabpanel" id="pane-numbers" aria-labelledby="tab-numbers" tabindex="0" hidden></section>
	</aside>
</main>
<p class="sr" id="announce" aria-live="polite"></p>
<div class="start" id="start" role="dialog" aria-modal="true" aria-labelledby="start-h"></div>
<dialog id="about" aria-labelledby="about-h"></dialog>
<div class="pop" id="pop" role="dialog" aria-labelledby="pop-h" hidden></div>`;

const view = $('view');
const engine = createEngine(view);
const model = createModel({ thermo, kinetics, cooling });
const announce = msg => { const a = $('announce'); a.textContent = ''; setTimeout(() => { a.textContent = msg; }, 30); };

// ------------------------------------------------------------------ the model's worker: freezeOut runs off the page
const coolCache = new Map(), coolWaiting = new Map(), coolQueue = [];
let worker = null, busy = null;
try {
	worker = new Worker(URL.createObjectURL(new Blob([__WORKER_SOURCE__], { type: 'text/javascript' })));
	worker.postMessage({ type: 'init', data: { thermo, kinetics, cooling } });
	worker.onmessage = e => {
		const m = e.data;
		busy = null;
		const w = coolWaiting.get(m.scale);
		coolWaiting.delete(m.scale);
		if (m.type === 'freezeOut') { coolCache.set(m.scale, m.result); if (w) w.forEach(f => f(m.result)); }
		else if (w) w.forEach(f => f(null));
		pump();
	};
} catch (e) { worker = null; }
function sampleTimes(scale) {
	const n = tool.cooldown.samples, t0 = cooling.nodes[0].t.value * scale, t1 = cooling.nodes[cooling.nodes.length - 1].t.value * scale;
	const out = [];
	for (let i = 0; i < n; i++) out.push(i === 0 ? t0 : i === n - 1 ? t1 : Math.exp(Math.log(t0) + i / (n - 1) * (Math.log(t1) - Math.log(t0))));
	return out;
}
function pump() {
	if (busy != null || !coolQueue.length) return;
	const scale = coolQueue.shift();
	if (coolCache.has(scale)) { pump(); return; }
	busy = scale;
	if (worker) worker.postMessage({ type: 'freezeOut', id: scale, scale, sampleTimes: sampleTimes(scale) });
	else setTimeout(() => {                  // no worker: one run at a time, between frames
		const r = model.freezeOut(scale, sampleTimes(scale));
		worker = null; busy = null; coolCache.set(scale, r);
		(coolWaiting.get(scale) || []).forEach(f => f(r)); coolWaiting.delete(scale);
		pump();
	}, 30);
}
function freezeOut(scale) {
	if (coolCache.has(scale)) return Promise.resolve(coolCache.get(scale));
	return new Promise(resolve => {
		if (!coolWaiting.has(scale)) coolWaiting.set(scale, []);
		coolWaiting.get(scale).push(resolve);
		const i = coolQueue.indexOf(scale);
		if (i >= 0) coolQueue.splice(i, 1);
		if (busy !== scale) coolQueue.unshift(scale);
		pump();
	});
}
function prefetch() {
	for (const s of cooling.scale_choices.values) if (!coolCache.has(s) && !coolQueue.includes(s) && busy !== s) coolQueue.push(s);
	pump();
}

// ------------------------------------------------------------------ context handed to the stages
function ctx() {
	return {
		tool, constants, cooling, fate, config, mode, model, gate, reducedMotion, settings: engine.settings, rainData: rain, trajectories,
		reduceFlashes: () => reduceFlashes, announce, freezeOut, prefetch,
		flashed(ic) { sound.thunder(ic); }, cooled() {}, rained() {}
	};
}

// ------------------------------------------------------------------ top bar
function syncTopBar() {
	$('mode-name').textContent = mode ? config.modes[mode].label : '';
	$('tier-pick').value = engine.tier;
	$('sound').setAttribute('aria-pressed', String(sound.on));
	$('sound').textContent = 'Sound: ' + (sound.on ? 'on' : 'off');
	$('reduce').setAttribute('aria-pressed', String(reduceFlashes));
	$('reduce').textContent = 'Reduce flashes: ' + (reduceFlashes ? 'on' : 'off');
	const pick = $('stage-pick');
	pick.innerHTML = ALL.map(s => `<option value="${s.id}">${s.id === 'summary' ? esc(s.title) : s.number + ' · ' + esc(s.title)}</option>`).join('');
	if (current) pick.value = current.stage.id;
}
$('stage-pick').addEventListener('change', e => showStage(e.target.value));
$('tier-pick').addEventListener('change', e => {
	store.prefs.tier = e.target.value; saveStore();
	engine.setTier(e.target.value);
	if (current) showStage(current.stage.id, true);
});
// Sound: off at every visit until the student turns it on (not remembered, so it is always off by default)
const sound = createSound(tool.sound);
window.__thunder = sound.log;               // thunder started, read by the tests; nothing is stored or sent
window.__renders = () => engine.renders;   // frames drawn, read by tools/bench-tiers.mjs and the tests
$('sound').addEventListener('click', () => {
	if (!sound.available) { announce(tool.sound.unavailable); return; }
	sound.setOn(!sound.on);
	syncTopBar();
	announce(sound.on ? tool.sound.on_said : tool.sound.off_said);
});
$('reduce').addEventListener('click', () => {
	reduceFlashes = !reduceFlashes;
	store.prefs.reduceFlashes = reduceFlashes; saveStore();
	syncTopBar();
	announce('Reduce flashes is ' + (reduceFlashes ? 'on' : 'off') + '.');
});

// ------------------------------------------------------------------ tabs
// Stage, Task and Plot in every mode; Numbers too in the three calculating modes (HANDOFF.md, section 5)
const ALL_TABS = ['stage', 'task', 'plot', 'numbers'];
const calculating = () => Boolean(mode && config.modes[mode].calculations);
const TABS = () => (calculating() ? ALL_TABS : ALL_TABS.slice(0, 3));
function selectTab(name, focus = false) {
	$('tab-numbers').hidden = !calculating();
	ALL_TABS.forEach(t => {
		const on = t === name;
		$('tab-' + t).setAttribute('aria-selected', String(on));
		$('tab-' + t).tabIndex = on ? 0 : -1;
		$('pane-' + t).hidden = !on;
	});
	if (focus) $('tab-' + name).focus();
}
ALL_TABS.forEach(t => {
	$('tab-' + t).addEventListener('click', () => selectTab(t));
	$('tab-' + t).addEventListener('keydown', e => {
		const list = TABS(), i = list.indexOf(t);
		const k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: list.length - 1 - i }[e.key];
		if (k == null) return;
		e.preventDefault();
		selectTab(list[(i + k + list.length) % list.length], true);
	});
});

// The Numbers tab: every value the current task needs, each with its unit
function drawNumbers() {
	if (!calculating() || !current) return;
	const w = tool.numbers, pane = $('pane-numbers');
	const live = tasksOf(current.stage).filter(x => !x.skipped).map(x => x.task);
	const mem = stageMemory(current.stage.id);
	const task = live.find(t => !(mem.tasks[t.id] && mem.tasks[t.id].done));
	let body;
	if (!task) body = `<p>${esc(w.done)}</p>`;
	else {
		const keys = [...new Set([...(task.from || []), ...[...task.prompt.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(m => m[1])])].filter(k => constants[k]);
		body = keys.length
			? `<dl class="numbers" data-task="${task.id}">${keys.map(k => `<div><dt>${text(w.labels[k] || k, {}, false)}</dt><dd>${text('{' + k + '}')}</dd></div>`).join('')}</dl>`
			: `<p data-task="${task.id}">${esc(w.none)}</p>`;
	}
	pane.innerHTML = `<h2>${esc(w.title)}</h2><p class="muted">${esc(w.intro)}</p>${body}`;
}

// ------------------------------------------------------------------ progress strip
function syncProgress() {
	const done = doneSet();
	$('progress').innerHTML = ALL.map(s => {
		const fin = done.has(s.id), here = current && current.stage.id === s.id;
		const name = s.id === 'summary' ? esc(s.title) : `<span class="n">${s.number}</span> ${esc(s.title)}`;
		return `<li class="${fin ? 'fin' : ''}${here ? ' here' : ''}"><button type="button" data-stage="${s.id}"${here ? ' aria-current="step"' : ''}>${name}<span class="st">${fin ? '✓ finished' : ''}</span></button></li>`;
	}).join('');
	$('progress').querySelectorAll('button').forEach(b => b.addEventListener('click', () => showStage(b.dataset.stage)));
}

// ------------------------------------------------------------------ stages
const memory = {};                            // per stage, this visit only: say position and task states
let current = null;                           // { stage, ctrl }

// A task that takes its answer from loaded data gets it here (s6_crossed: did a backward path cross lightning?)
function resolve(task) {
	if (task.id === 's6_crossed' && task.answer == null && hasAll(task.needs)) {
		const back = trajectories.paths.filter(p => p.direction === 'backward');
		return { ...task, answer: crossesLightning(back, rain.rain_week.tiles, rain.rain_week.tile_size_deg) ? 0 : 1 };
	}
	return task;
}
function tasksOf(stage) {
	return (stage.tasks[mode] || []).map(t => {
		const task = resolve(t);
		// skipped while its data are missing, or while the tool cannot yet take its options and answer from them
		return { task, skipped: !hasAll(t.needs) || (task.type === 'choice' && (!task.options || task.answer == null)) };
	});
}
function stageMemory(id) {
	if (!memory[id]) memory[id] = { said: 1, tasks: {} };
	return memory[id];
}
function markIfFinished(stage) {
	const mem = stageMemory(stage.id);
	const all = tasksOf(stage).filter(x => !x.skipped).every(x => mem.tasks[x.task.id] && mem.tasks[x.task.id].done);
	if (!all) return false;
	const done = doneSet();
	if (!done.has(stage.id)) {
		done.add(stage.id);
		store.done[mode] = ALL.map(s => s.id).filter(id => done.has(id));
		saveStore();
		announce(`Stage finished: ${stage.title}.`);
	}
	syncProgress();
	return true;
}

function showStage(id, keepTab = false) {
	const stage = ALL.find(s => s.id === id) || ALL[0];
	if (current && current.ctrl.destroy) current.ctrl.destroy();
	if (current && current.taskViews) current.taskViews.forEach(v => v.destroy());
	const ctrl = BUILDERS[stage.id](ctx());
	current = { stage, ctrl, taskViews: [] };
	engine.setScene(ctrl.s3d);
	view.setAttribute('aria-label', plainText(ctrl.described));
	$('nts').hidden = ctrl.scale === 'bar';
	$('badge').hidden = !ctrl.badge;
	$('badge').textContent = ctrl.badge || '';
	$('illus').hidden = !ctrl.illustration;
	$('illus').textContent = ctrl.illustration || '';
	$('instruments').replaceChildren(ctrl.ins);
	drawStagePane();
	drawTaskPane();
	const pp = $('pane-plot');
	pp.replaceChildren();
	if (ctrl.plot) pp.appendChild(ctrl.plot); else pp.innerHTML = '<p class="muted">This stage has no plot.</p>';
	if (!keepTab) selectTab('stage');
	syncTopBar();
	syncProgress();
	try { history.replaceState(null, '', `?mode=${mode}&stage=${stage.id === 'summary' ? 'summary' : stage.number}${params.get('review') === '1' ? '&review=1' : ''}`); } catch (e) { /* not allowed here */ }
}

function drawStagePane() {
	const { stage, ctrl } = current, mem = stageMemory(stage.id);
	const say = stage.say.filter(s => typeof s === 'string' || ((!s.modes || s.modes.includes(mode)) && hasAll(s.needs)));
	mem.said = Math.min(Math.max(1, mem.said), say.length);
	const pane = $('pane-stage');
	const head = stage.id === 'summary' ? esc(stage.title) : `Stage ${stage.number} · ${esc(stage.title)}`;
	pane.innerHTML = `<h2>${head}</h2>` +
		(stage.provisional ? `<p class="provnote">${esc(tool.fate.note)}</p>` : '') +
		`<ol class="say" id="say">${say.slice(0, mem.said).map(s => `<li>${text(s)}</li>`).join('')}</ol>` +
		`<p class="actions"><button type="button" class="next" id="say-next"></button></p>` +
		`<details class="seen"><summary>What the 3D view shows</summary><p>${text(ctrl.described)}</p></details>`;
	const btn = $('say-next');
	const label = () => { btn.textContent = mem.said < say.length ? 'Next' : 'On to the tasks'; };
	label();
	btn.addEventListener('click', () => {
		if (mem.said < say.length) {
			mem.said++;
			const li = el('li', { tabindex: '-1' }, text(say[mem.said - 1]));
			$('say').appendChild(li);
			label();
			if (mem.said === say.length) btn.focus(); else btn.focus();
			announce(li.textContent);
		} else {
			selectTab('task', true);
		}
	});
}

function drawTaskPane() {
	const { stage } = current, mem = stageMemory(stage.id);
	const pane = $('pane-task');
	current.taskViews.forEach(v => v.destroy());
	current.taskViews = [];
	pane.replaceChildren();
	const list = tasksOf(stage);
	const live = list.filter(x => !x.skipped);
	for (const [n, { task, skipped }] of list.entries()) {
		if (skipped) {
			const why = [].concat(task.needs || []).includes('trajectories') ? tool.rain.trajectories.skipped : tool.rain.skipped;
			pane.appendChild(el('div', { class: 'task skipped', 'data-task': task.id }, `<p class="prompt">${text(task.prompt)}</p><p class="note">${text(why)}</p>`));
			continue;
		}
		const state = mem.tasks[task.id] || (mem.tasks[task.id] = { tries: 0, done: false, right: false });
		const k = live.indexOf(list.find(x => x.task === task)) + 1;
		pane.appendChild(el('p', { class: 'taskcount' }, `Task ${k} of ${live.length}`));
		const v = renderTask(task, state, {
			controls: current.ctrl.controls, value: key => constants[key].value, words: tool.channel, answerWords: tool.answer, announce,
			onDone: () => { markIfFinished(stage); drawTaskFooter(); drawNumbers(); }
		});
		current.taskViews.push(v);
		pane.appendChild(v.el);
		if (!state.done && list.slice(n + 1).some(x => !x.skipped)) break;   // one new task at a time
	}
	pane.appendChild(el('div', { class: 'taskfoot', id: 'taskfoot' }));
	drawTaskFooter();
	drawNumbers();
}

function drawTaskFooter() {
	const { stage } = current, mem = stageMemory(stage.id);
	const foot = $('taskfoot');
	if (!foot) return;
	const live = tasksOf(stage).filter(x => !x.skipped);
	const next = live.find(x => !(mem.tasks[x.task.id] && mem.tasks[x.task.id].done));
	foot.innerHTML = '';
	const i = ALL.indexOf(stage);
	if (next) {
		const lastShown = current.taskViews.length;
		const shownDone = live.slice(0, lastShown).every(x => mem.tasks[x.task.id] && mem.tasks[x.task.id].done);
		if (shownDone) {
			const b = el('button', { type: 'button', class: 'next', id: 'task-next' }, 'Next task');
			b.addEventListener('click', () => {
				drawTaskPane();
				const t = $('pane-task').querySelectorAll('.task:not(.skipped)');
				const p = t[t.length - 1].querySelector('.prompt');
				p.tabIndex = -1; p.focus();
			});
			foot.appendChild(b);
		}
		return;
	}
	markIfFinished(stage);
	if (stage.id === 'summary') { drawCodeOffer(foot); return; }
	const target = ALL[i + 1];
	foot.appendChild(el('p', { class: 'stagedone' }, `<b>Stage ${stage.number} finished.</b>`));
	const b = el('button', { type: 'button', class: 'next', id: 'stage-next' }, target.id === 'summary' ? 'On to the summary' : `Next: stage ${target.number}, ${esc(target.title)}`);
	b.addEventListener('click', () => { showStage(target.id); $('tab-stage').focus(); });
	foot.appendChild(b);
}

// ------------------------------------------------------------------ the completion code (HANDOFF.md, section 8)
function drawCodeOffer(foot) {
	if (!config.features.completion_code) return;
	const done = doneSet();
	const missing = ALL.filter(s => !done.has(s.id));
	const w = tool.code;
	const box = el('section', { class: 'code', id: 'code', 'aria-labelledby': 'code-h' });
	box.innerHTML = `<h3 id="code-h">${esc(w.heading)}</h3>`;
	if (missing.length) {
		box.innerHTML += `<p>${esc(w.not_yet)}</p><ul>${missing.map(s => `<li>${s.id === 'summary' ? esc(s.title) : `Stage ${s.number}, ${esc(s.title)}`}</li>`).join('')}</ul>`;
		foot.appendChild(box);
		return;
	}
	const m = config.modes[mode];
	box.innerHTML += (config.features.code_registered ? '' : `<p class="warn" role="note">${esc(w.not_registered)}</p>`) +
		`<p>${text(w.offer, { points: String(m.extra_credit_points) })}</p>` +
		`<form id="code-form" autocomplete="off"><label for="username">${esc(w.username)}</label> <input id="username" name="username" type="text" autocomplete="off" spellcheck="false" required> <button type="submit" class="next">${esc(w.make)}</button></form>` +
		`<div id="code-out" aria-live="polite"></div>`;
	foot.appendChild(box);
	$('code-form').addEventListener('submit', async e => {
		e.preventDefault();
		const name = $('username').value.trim();
		if (!name) { $('username').focus(); return; }
		const d = new Date();
		const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		const code = await certCode(m.code_prefix, m.code_secret, name, m.extra_credit_points, day);
		$('code-out').innerHTML = `<p>${esc(w.result)}:</p><p class="thecode" id="the-code">${esc(code)}</p><p>${esc(w.enter)}</p>`;
	});
}

// ------------------------------------------------------------------ "About this value"
const pop = $('pop');
let popFrom = null;
function closePop() {
	if (pop.hidden) return;
	pop.hidden = true;
	if (popFrom) popFrom.focus();
	popFrom = null;
}
document.addEventListener('click', e => {
	const b = e.target.closest && e.target.closest('button.v[data-key]');
	if (b) {
		e.preventDefault();
		const key = b.dataset.key;
		const c = key === 'peak_temperature' ? { ...cooling.peak_temperature, shown: peakRange(cooling.peak_temperature) } : { ...constants[key], shown: quantity(constants[key]) };
		pop.innerHTML = `<h3 id="pop-h">About this value</h3><p class="val">${c.shown}</p>` +
			`<p><b>Source:</b> ${esc(c.source)}</p><p><b>Status:</b> ${esc(STATUS_WORDS[c.status] || c.status)}</p>` +
			(c.note ? `<p>${esc(c.note)}</p>` : '') + '<p><button type="button" id="pop-close">Close</button></p>';
		pop.hidden = false;
		const r = b.getBoundingClientRect(), pw = Math.min(340, innerWidth - 24);
		pop.style.width = pw + 'px';
		pop.style.left = Math.max(12, Math.min(innerWidth - pw - 12, r.left + scrollX)) + 'px';
		pop.style.top = (r.bottom + scrollY + 6) + 'px';
		popFrom = b;
		$('pop-close').addEventListener('click', closePop);
		$('pop-close').focus();
		return;
	}
	if (!pop.hidden && !pop.contains(e.target)) closePop();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });

// ------------------------------------------------------------------ About box
function sourcesList() {
	const out = [];
	const add = s => { if (s && !/^(Calculated|data\/)/.test(s) && !out.includes(s)) out.push(s); };
	Object.values(constants).forEach(c => add(c.source));
	add(cooling.peak_temperature.source);
	cooling.nodes.forEach(n => add(n.source));
	add(cooling.scale_choices.source);
	add(thermo._about.source);
	add(kinetics._about.source);
	fate.steps.forEach(s => add(s.timescale.source));
	Object.values(fate.nox_lifetime).forEach(v => add(v.source));
	return out.filter(s => !/^Exact/.test(s)).concat(out.filter(s => /^Exact/.test(s)));   // definitions last
}
const linkify = s => esc(s).replace(/https?:\/\/[^\s<>"]+[^\s<>".,;:)]/g, u => `<a href="${u}">${u}</a>`);
function drawAbout() {
	const w = tool.about;
	$('about').innerHTML = `<div class="aboutbox"><h2 id="about-h">${esc(w.heading)}</h2>
<p>${text(w.intro, {}, false)}</p>
<p><a href="${prelabHref(mode)}" id="about-prelab">${esc(w.prelab)}</a></p>
<h3>${esc(w.model_heading)}</h3>
<ul>${w.model_limits.map(l => `<li>${text(l, {}, false)}</li>`).join('')}<li>${esc(reference.about.air.note)}</li></ul>
<h3>${esc(w.reactions_heading)}</h3>
<ul class="eqs">${kinetics.reactions.map(r => `<li>${typeset(r.equation)}</li>`).join('')}</ul>
<h3>${esc(w.privacy_heading)}</h3><p>${esc(w.privacy)}</p>
<h3>${esc(w.sources_heading)}</h3><p>${esc(w.sources_note)}</p><ol class="sources">${sourcesList().map(s => `<li>${linkify(s)}</li>`).join('')}</ol>
${trajectories ? `<h3>${esc(w.trajectories_heading)}</h3><p>${linkify(w.trajectories_ack)}</p><ul>${w.trajectories_cite.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
<p class="muted">${esc(w.licenses)}</p>
<p><button type="button" id="about-close">Close</button></p></div>`;
	$('about-close').addEventListener('click', () => $('about').close());
}
$('about-open').addEventListener('click', () => { drawAbout(); $('about').showModal(); });

// ------------------------------------------------------------------ start screen and graphics check
function drawStart(statusHTML) {
	const w = tool.start;
	const want = mode;
	$('start').innerHTML = `<div class="startcard">
<h1 id="start-h">${esc(config.title)}</h1>
<p class="intro">${esc(w.intro)}</p>
<h2>${esc(w.choose)}</h2>
<div class="modes">${MODES.map(m => {
		const ready = READY.includes(m), c = config.modes[m];
		return `<div class="mode${want === m ? ' chosen' : ''}"><button type="button" class="big" data-mode="${m}"${ready ? '' : ' disabled aria-describedby="nr-' + m + '"'}><b>${esc(c.label)}</b><small>${esc(c.for)}</small></button>` +
			(ready ? `<a href="${prelabHref(m)}">${esc(w.prelab_link)}</a>` : `<span class="nr" id="nr-${m}">${esc(w.not_ready)}</span>`) + '</div>';
	}).join('')}</div>
<div class="gfx"><p id="gfx-status" aria-live="polite">${statusHTML}</p>
<div role="group" aria-label="Graphics" class="tiers">${TIER_NAMES.map(t => `<button type="button" data-tier="${t}" aria-pressed="${engine.tier === t}">${TIERS[t].label}</button>`).join('')}</div></div>
</div>`;
	$('start').querySelectorAll('button[data-mode]').forEach(b => b.addEventListener('click', () => begin(b.dataset.mode)));
	$('start').querySelectorAll('button[data-tier]').forEach(b => b.addEventListener('click', () => {
		store.prefs.tier = b.dataset.tier; saveStore();
		chooseTier(b.dataset.tier, true);
	}));
}
let checked = null, startScene = null;
function chooseTier(t, manual) {
	engine.setTier(t);
	startScene = buildStorm({ ...ctx(), settings: engine.settings }, 'start');
	engine.setScene(startScene);
	const s = $('gfx-status');
	if (s) s.innerHTML = esc(tool.start.graphics_chosen.replace('[[tier]]', TIERS[t].label + (manual ? ' (chosen by hand)' : '')));
	$('start').querySelectorAll('button[data-tier]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tier === t)));
	syncTopBar();
}
function graphicsCheck() {
	const forced = TIERS[params.get('tier')] ? params.get('tier') : null;
	const stored = TIERS[store.prefs.tier] ? store.prefs.tier : null;
	if (forced || stored) {
		chooseTier(forced || stored, true);
		return Promise.resolve();
	}
	return engine.measure().then(r => { chooseTier(r.tier, false); });
}
async function begin(m) {
	if (!READY.includes(m)) return;
	mode = m;
	await checked;
	document.body.classList.remove('starting');
	$('start').hidden = true;
	const q = params.get('stage');
	const first = q === 'summary' ? 'summary' : (stages.find(s => String(s.number) === q) || stages[0]).id;
	showStage(first);
	engine.resize();
	$('tab-stage').focus();
}

document.body.classList.add('starting');
engine.setTier(TIERS[params.get('tier')] ? params.get('tier') : 'medium');
startScene = buildStorm({ ...ctx(), settings: engine.settings }, 'start');
engine.setScene(startScene);
engine.start();
drawStart(esc(tool.start.graphics_checking));
syncTopBar();
checked = graphicsCheck();
