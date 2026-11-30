#!/usr/bin/env node
// Builds prelab/index.html, the pre-game page, from prelab/template.html and the files in data/.
// No dependencies. Nothing scientific is typed here: every value, range and sentence comes from data/.
//
//   node tools/build-prelab.mjs             writes prelab/index.html
//   node tools/build-prelab.mjs --preview   the same page with its start buttons switched off,
//                                           for showing the page before the tool exists
//
// Layout after the owner's Daughter and Triplet pre-game pages. See section 7 of HANDOFF.md.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, plain, quantity, typeset } from '../src/format.js';
import { used, token, text, cls, block } from './prelab-blocks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const constants = load('constants.json').constants;
const config = load('config.json'), cooling = load('cooling.json'), ref = load('reference.json');
const fate = load('fate.json'), kinetics = load('kinetics.json'), thermo = load('thermo.json'), pre = load('prelab.json');
const MODES = Object.keys(config.modes);
const PREVIEW = process.argv.includes('--preview');
const TOOL_HREF = '../';

// Numbers and units are printed by src/format.js, which the tool shares, so that both print values alike.

// Text, tables, figures and reading blocks are rendered by tools/prelab-blocks.mjs, shared with the paper copy.

// ---------- the page ----------
const page = pre.page, books = pre.textbooks;
const withBook = MODES.filter(m => books[m]);
const startButton = label => PREVIEW
	? `<span class="go off" role="note">${text(label)} → (the tool is not built yet)</span>`
	: `<a class="go" href="${TOOL_HREF}" data-href="${TOOL_HREF}">${text(label)} <span aria-hidden="true">→</span></a>`;
const bookRef = sec => MODES.filter(m => sec.textbook && sec.textbook[m]).map(m => `<span class="only m-${m}">${esc(sec.textbook[m])}</span>`).join('');

// The storm on the cover is drawn by the two functions in the template's "bolt-lib" script. Run them here once,
// with a fixed seed, for the picture that is shown when JavaScript is off.
const template = readFileSync(join(ROOT, 'prelab', 'template.html'), 'utf8');
const boltLib = /<script id="bolt-lib">([\s\S]*?)<\/script>/.exec(template);
if (!boltLib) throw new Error('prelab/template.html has no "bolt-lib" script');
const skySVG = new Function(boltLib[1] + '; return skySVG;')();
const STILL_SKY = skySVG(440, 300, 20261130, true);

let h = '';
h += `<header class="masthead">
<div class="txt">
<p class="eyebrow">${page.cover.strip.map(s => `<span>${text(s)}</span>`).join('')}</p>
<h1>${text(page.cover.heading)}</h1>
<p class="dek">${text(page.cover.blurb)}</p>
<p class="mast-actions">${startButton(page.cover.start_button)}<span class="mast-note">${text(page.cover.start_note)}</span></p>
</div>
<div class="sky" id="sky"><div class="scene" id="scene" aria-hidden="true">${STILL_SKY}</div><button type="button" class="skybtn js-only" id="sky-toggle" aria-pressed="false">Lightning: off</button></div>
</header>
<div class="modes js-only" role="group" aria-label="Course"><span class="lbl">Course</span>${MODES.map(m => `<button type="button" data-mode="${m}" aria-pressed="false">${esc(config.modes[m].for)}</button>`).join('')}</div>
<main>
<p class="notice nojs-only"><b>${text(page.notice.label)}</b> ${text(page.notice.text)}</p>
<section class="first" id="briefing">
<h2>${text(page.briefing.heading)}</h2>
<div class="memo"><span class="tag">${text(page.briefing.box_label)}</span>${page.briefing.paragraphs.map(p => `<p>${text(p)}</p>`).join('')}</div>
<p class="oos"><b>${text(page.briefing.real_note.label)}:</b> ${text(page.briefing.real_note.text)}${withBook.map(m => ` <span class="only m-${m}">${text(page.briefing.real_note.textbook_line, { chapter: books[m].chapter, book: books[m].book })}</span>`).join('')}</p>
<h3>${text(page.briefing.map_heading)}</h3>
<ol class="route" aria-label="The six stages">${pre.sections.map(s => `<li><a href="#s${s.stage}"><span class="rn">${s.stage}</span><span><b>${text(s.place)}</b><small>${text(s.chemistry)}</small><small>${bookRef(s)}</small></span></a></li>`).join('')}</ol>
</section>
`;

const explorers = [];
for (const s of pre.sections) {
	const x = s.explorer, lines = typeof s.in_tool === 'string' ? { default: s.in_tool } : s.in_tool;
	const others = MODES.filter(m => !(m in lines));
	h += `<section id="s${s.stage}">
<h2><span class="num">${s.stage}</span>${text(s.title)}<span class="sec">Stage ${s.stage} · ${text(s.place)}</span>${s.textbook ? `<span class="sec">${bookRef(s)}</span>` : ''}${s.provisional ? '<span class="badge">Provisional</span>' : ''}</h2>
${s.provisional ? '<p class="revnote">Provisional: this section waits for the co-author\'s review.</p>' : ''}
${s.reading.map(block).join('\n')}
<div class="explorer" id="ex-${x.id}">
<header><b>EXPLORER · STAGE ${s.stage} · ${text(x.label)}</b><span>${text(x.sub)}</span></header>
<div class="body js-only" id="x-${x.id}"></div>
<p class="print-only">On screen, this is an explorer you can work with.</p>
<p class="body nojs-only">${text(page.notice.text)}</p>
</div>
<p class="intool"><span class="tag">In the tool</span>${others.length ? `<span${cls('', others.length < MODES.length ? others : null)}>${text(lines.default)}</span>` : ''}${MODES.filter(m => m in lines).map(m => `<span class="only m-${m}">${text(lines[m])}</span>`).join('')}</p>
</section>
`;
	// what the explorer's script needs, taken from the data files
	const says = Object.fromEntries(Object.entries(x.says || {}).map(([k, v]) => [k, text(v)]));
	const d = { id: x.id, controls: x.controls, says };
	(x.uses || []).forEach(k => { if (!used.includes(k)) used.push(k); });
	const V = k => constants[k].value;
	if (x.id === 'break_and_make') {
		d.steps = x.controls.steps.map(st => ({ key: st.key, label: typeset(st.label), sign: st.sign, energy: st.times * V(st.value) }));
	} else if (x.id === 'balance_slider') {
		d.rows = Object.fromEntries(ref.equilibrium.rows.map(r => [r.T, { N2: 100 * r.N2, O2: 100 * r.O2, NO: 100 * r.NO, O: 100 * r.O, N: 100 * r.N }]));
		d.peak_T = V('peak_T');
	} else if (x.id === 'cooling_race') {
		d.choices = x.controls.scales.map(c => ({ scale: c.scale, label: esc(c.label), left: 100 * ref.freeze_out.runs.find(r => r.scale === c.scale).x_NO_frozen }));
		d.peak_x = V('peak_x_NO'); d.peak_x_text = quantity(constants.peak_x_NO);
	} else if (x.id === 'scale_up') {
		Object.assign(d, { M_N: V('molar_mass_N'), rate: V('global_flash_rate'), year_s: V('seconds_per_year'), low: V('global_lightning_N_low'), high: V('global_lightning_N_high') });
		d.range_text = plain(d.low) + ' to ' + quantity(constants.global_lightning_N_high);
	} else if (x.id === 'acid_drop') {
		Object.assign(d, { clean: V('rain_pH_natural'), pure: V('pH_pure_water'), clean_text: quantity(constants.rain_pH_natural), pure_text: quantity(constants.pH_pure_water) });
	} else if (x.id === 'deposition') {
		Object.assign(d, { M_N: V('molar_mass_N'), M_NO3: V('molar_mass_NO3') });
	}
	explorers.push(d);
}

// before you start
const feature = n => !n || config.features[n];
const item = it => `<li${cls('', it.modes)}>${text(it.text)}</li>`;
h += `<section id="before"><h2>${text(pre.before_you_start.heading)}</h2>
${pre.before_you_start.blocks.map(b => {
	if (b.rows) return `<h3>${text(b.title)}</h3><div class="tablewrap"><table><tbody>${b.rows.map(r => `<tr><td class="n"><kbd>${esc(r[0])}</kbd></td><td>${text(r[1])}</td></tr>`).join('')}</tbody></table></div>`;
	const items = b.items.filter(it => feature(it.needs));
	return items.length ? `<h3>${text(b.title)}</h3><ul class="plain">${items.map(item).join('')}</ul>` : '';
}).join('\n')}
</section>
<section id="check"><h2>${text(pre.check_yourself.heading)}</h2>
<p class="js-only">${text(pre.check_yourself.intro)}</p>
<p class="notice nojs-only">${text(page.notice.text)}</p>
<ol class="quiz js-only" id="quiz"></ol>
<p class="score js-only" id="quiz-score" aria-live="polite"></p>
<div class="next"><p>${text(pre.check_yourself.closing.line)}</p>${startButton(pre.check_yourself.closing.button)}</div>
</section>
`;

// sources
const stageOf = Object.fromEntries(pre.sections.map(s => [s.id, s.stage]));
const questions = pre.questions.map(q => ({ id: q.id, stage: stageOf[q.section], modes: q.modes, prompt: text(q.prompt), options: q.options.map(o => text(o)), answer: q.answer, why: text(q.why) }));
const link = s => esc(s).replace(/https?:\/\/[^\s<>"]+/g, u => {      // keeps brackets that belong to the address
	let tail = '';
	for (;;) {
		const c = u.slice(-1), open = (u.match(/\(/g) || []).length, close = (u.match(/\)/g) || []).length;
		if ('.,;:\'’'.includes(c) || (c === ')' && close > open)) { tail = c + tail; u = u.slice(0, -1); } else break;
	}
	return `<a href="${u}">${u}</a>${tail}`;
});
const srcs = [], add = (s, waits) => { const f = srcs.find(x => x.s === s); if (f) f.waits = f.waits || waits; else srcs.push({ s, waits }); };
const waits = st => st === 'to-verify' || st === 'draft';
let calculated = false;
for (const k of used) {
	const c = constants[k];
	if (c.status === 'calculated' || /^data\//.test(c.source)) calculated = true; else add(c.source, waits(c.status));
}
add(cooling.peak_temperature.source, waits(cooling.peak_temperature.status));
cooling.nodes.filter(n => n.status === 'sourced').forEach(n => add(n.source, false));
add(thermo._about.source, false); add(kinetics._about.source, false);
pre.sources.more.forEach(m => add(m.source, waits(m.status)));
h += `<section class="sources" id="sources"><h2>${text(pre.sources.heading)}</h2>
${pre.sources.notes.map(n => `<p>${text(n)}</p>`).join('')}
<ol>${srcs.map(x => `<li${x.waits ? ' class="v" data-s="to-verify"' : ''}>${link(x.s)}</li>`).join('')}${calculated ? '<li>Values worked out for this tool from the sources above. Each calculation is repeated by a checking program every time the tool is changed.</li>' : ''}</ol>
<p class="reviewer js-only"><label><input type="checkbox" id="review-toggle"> Show review marks: values and sources still to be checked (†), and the answers to the self-check</label></p>
</section>
</main>`;

const left = /\{[A-Za-z0-9_]+\}|\*\*/.exec(h);
if (left) throw new Error('left in the page: ' + left[0]);

const data = { modes: MODES, calc: Object.fromEntries(MODES.map(m => [m, config.modes[m].calculations])), flash: { max_per_second: config.flash_safety.max_flashes_per_second }, explorers, questions };
const out = template
	.replace('@@TITLE@@', () => text(page.document_title).replace(/<[^>]+>/g, ''))
	.replace('@@DEFAULT_MODE@@', () => MODES[0])
	.replace('@@BODY@@', () => h)
	.replace('@@DATA@@', () => JSON.stringify(data).replace(/</g, '\\u003c'));
writeFileSync(join(ROOT, 'prelab', 'index.html'), out);
console.log(`prelab/index.html written${PREVIEW ? ' (preview: start buttons off)' : ''}: ${(out.length / 1024).toFixed(1)} KB, ${pre.sections.length} sections, ${explorers.length} explorers, ${questions.length} questions, ${srcs.length + (calculated ? 1 : 0)} sources`);
