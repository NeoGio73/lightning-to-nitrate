#!/usr/bin/env node
// Builds print.html: one long page for the two reviewers to read and mark on paper, in black and white, with wide
// margins and room to write (HANDOFF.md, section 9). Everything comes from the files in data/. Order:
//   1. Stages 5 and 6 first: fate.json in full, the reviewer's questions, the rain site and trajectory data, the
//      stage text and tasks for all four modes, and sections 5 and 6 of the pre-game page with the pH model.
//   2. Stages 1 to 4 and the summary: every value, the stage text, every task with its answer, mode by mode.
//   3. The model: reactions, rate constants, cooling curve, equilibrium NO, frozen NO, limits.
//   4. The pre-game page, sections 1 to 4, with each explorer and its known answers; then the owner's questions.
//
//   node tools/build-print.mjs        writes print.html

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, quantity, typeset, plain, percent, duration } from '../src/format.js';
import { text, block, MODES } from './prelab-blocks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const constants = load('constants.json').constants, config = load('config.json'), cooling = load('cooling.json');
const fate = load('fate.json'), kinetics = load('kinetics.json'), ref = load('reference.json'), stagesFile = load('stages.json');
const pre = load('prelab.json'), tool = load('tool.json');
const stages = stagesFile.stages;
const SUMMARY = { id: 'summary', title: stagesFile.summary.title, say: stagesFile.summary.say, tasks: Object.fromEntries(MODES.map(m => [m, [stagesFile.summary.task]])) };
const modeName = m => `${esc(config.modes[m].label)} (<code>${m}</code>)`;
const waits = st => st === 'to-verify' || st === 'draft';
const status = st => (waits(st) ? `<b>† ${esc(st)}</b>` : esc(st || ''));
const write = (lines = 5) => `<div class="write" style="height:${lines * 2}em" aria-hidden="true"></div>`;
const slots = s => text(s).replace(/\[\[([A-Za-z0-9_]+)\]\]/g, '<span class="slot">[$1]</span>');   // a value the tool fills in

// a short Markdown file (the data folders' READMEs) as HTML: headings, lists, paragraphs, bold and code
function markdown(md) {
	const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
	let out = '', list = false, para = [];
	const flush = () => { if (para.length) { out += `<p>${inline(para.join(' '))}</p>`; para = []; } };
	for (const line of md.split('\n')) {
		const h = /^(#{1,3})\s+(.*)$/.exec(line), li = /^\s*[-*]\s+(.*)$/.exec(line), num = /^\s*\d+\.\s+(.*)$/.exec(line);
		if (h) { flush(); if (list) { out += '</ul>'; list = false; } out += `<h4>${inline(h[2])}</h4>`; }
		else if (li || num) { flush(); if (!list) { out += '<ul>'; list = true; } out += `<li>${inline((li || num)[1])}</li>`; }
		else if (/^\s+\S/.test(line) && list) out = out.replace(/<\/li>$/, ' ' + inline(line.trim()) + '</li>');
		else if (!line.trim()) { flush(); if (list) { out += '</ul>'; list = false; } }
		else para.push(line.trim());
	}
	flush();
	return out + (list ? '</ul>' : '');
}

// the values a piece of data names, in order of first appearance
function tokensIn(obj, out = []) {
	if (typeof obj === 'string') { for (const m of obj.matchAll(/\{([A-Za-z0-9_]+)\}/g)) if (constants[m[1]] && !out.includes(m[1])) out.push(m[1]); }
	else if (Array.isArray(obj)) obj.forEach(v => tokensIn(v, out));
	else if (obj && typeof obj === 'object') Object.entries(obj).forEach(([k, v]) => { if (k === 'from' || k === 'key') [].concat(v).forEach(x => { if (constants[x] && !out.includes(x)) out.push(x); }); else tokensIn(v, out); });
	return out;
}
const valueTable = keys => keys.length ? `<table><thead><tr><th>Value</th><th>Name</th><th>Source</th><th>Status</th></tr></thead><tbody>${keys.map(k => {
	const c = constants[k];
	return `<tr><td class="n">${quantity(c)}</td><td><code>${k}</code>${c.note ? `<br><small>${esc(c.note)}</small>` : ''}</td><td>${esc(c.source)}</td><td>${status(c.status)}</td></tr>`;
}).join('')}</tbody></table>` : '<p>No values.</p>';

function sayList(st) {
	return `<ol class="say">${st.say.map(s => {
		if (typeof s === 'string') return `<li>${text(s)}</li>`;
		const tags = [s.modes ? 'only in ' + s.modes.join(', ') : '', s.needs ? 'needs ' + [].concat(s.needs).join(' and ') : ''].filter(Boolean).join('; ');
		return `<li>${text(s.text)} <span class="tag">${esc(tags)}</span></li>`;
	}).join('')}</ol>`;
}

function taskHTML(t) {
	let h = `<div class="task"><p class="tid"><code>${t.id}</code> · ${esc(t.type)}${t.needs ? ` · needs ${esc([].concat(t.needs).join(' and '))}` : ''}</p><p class="q">${text(t.prompt)}</p>`;
	if (t.type === 'choice' && t.options) h += `<ol class="opts">${t.options.map((o, i) => `<li${i === t.answer ? ' class="right"' : ''}>${text(o)}${i === t.answer ? ' <b>(right)</b>' : ''}</li>`).join('')}</ol>`;
	if (t.answer_from) h += `<p><b>Answer from:</b> ${esc(t.answer_from)}</p>`;
	if (t.options_from) h += `<p><b>Options from:</b> ${esc(t.options_from)}</p>`;
	if (t.type === 'order') h += `<ol class="opts">${t.items.map(i => `<li>${text(i)}</li>`).join('')}</ol><p><small>The order shown is the right one.</small></p>`;
	if (t.type === 'find') h += `<p><b>Target:</b> ${quantity(constants[t.target.key])} (<code>${t.target.key}</code>), within ${plain(t.tolerance.value)} ${esc(t.tolerance.unit)}.</p>`;
	if (t.type === 'number') h += `<p><b>Answer:</b> ${quantity({ value: t.answer.value, unit: t.answer.unit })}${t.answer.unit ? '' : ' (no unit)'}, within ${plain(t.tolerance_percent)}%.</p><p><b>Worked:</b> ${text(t.worked)}</p>`;
	if (t.hint) h += `<p><b>Hint:</b> ${text(t.hint)}</p>`;
	if (t.why) h += `<p><b>Explanation:</b> ${text(t.why)}</p>`;
	return h + write(3) + '</div>';
}
function tasksByMode(st) {
	return MODES.map(m => `<h4>${modeName(m)}</h4>${(st.tasks[m] || []).map(taskHTML).join('')}`).join('');
}

// the tool's own words for a stage (data/tool.json), with the display settings left out
function toolWords(obj, path = '') {
	if (typeof obj === 'string') return `<li><code>${esc(path)}</code>: ${slots(obj)}</li>`;
	if (Array.isArray(obj)) return obj.map((v, i) => toolWords(v, `${path}[${i}]`)).join('');
	if (obj && typeof obj === 'object') {
		if ('text' in obj && typeof obj.text === 'string') return `<li><code>${esc(path)}</code>: ${slots(obj.text)}${obj.modes ? ` <span class="tag">only in ${esc(obj.modes.join(', '))}</span>` : ''}</li>`;
		return Object.entries(obj).filter(([k]) => !['key', 'unit', 'needs', 'modes', 'sign'].includes(k)).map(([k, v]) => toolWords(v, path ? path + '.' + k : k)).join('');
	}
	return '';
}

function stageSection(st, toolKey, withValues) {
	let h = `<section class="stage"><h3>${st.number ? 'Stage ' + st.number + ' · ' : ''}${esc(st.title)}${st.provisional ? ' <span class="badge">Provisional</span>' : ''}</h3>`;
	if (st.scene) h += `<p><b>Scene:</b> ${esc(st.scene)}</p>`;
	if (withValues) h += `<h4>Values</h4>${valueTable(tokensIn([st.say, st.tasks, tool[toolKey]]))}`;
	h += `<h4>What the stage says</h4>${sayList(st)}${write(3)}`;
	h += `<h4>Tasks, mode by mode</h4>${tasksByMode(st)}`;
	h += `<h4>The tool's own words in this stage <small>(data/tool.json)</small></h4><ul class="words">${toolWords(tool[toolKey])}</ul>${write(3)}`;
	return h + '</section>';
}

function prelabSection(sec) {
	const x = sec.explorer;
	let h = `<section class="stage"><h3>Pre-game section ${sec.stage} · ${text(sec.title)}${sec.provisional ? ' <span class="badge">Provisional</span>' : ''}</h3>`;
	h += `<p><b>Stage:</b> ${esc(sec.place)}. <b>Chemistry:</b> ${text(sec.chemistry)}</p>`;
	h += sec.reading.map(b => {
		const modes = (b.example && b.example.modes) || b.modes;
		const html = block(b).replace(/ class="([^"]*)\bonly\b[^"]*"/g, ' class="$1"');
		return (modes && modes.length < MODES.length ? `<p class="tag">Only in ${esc(modes.join(', '))}:</p>` : '') + html;
	}).join('\n');
	h += `<div class="explorer"><h4>Explorer · ${text(x.label)}</h4><p>${text(x.sub)}</p><p><b>What it does:</b> ${text(x.what)}</p>`;
	if (x.model) h += `<p><b>Model:</b> ${typeof x.model === 'string' ? text(x.model) : esc(JSON.stringify(x.model))}</p>`;
	if (x.says) h += `<p><b>Sentences it shows:</b></p><ul>${Object.entries(x.says).map(([k, v]) => `<li><code>${esc(k)}</code>: ${text(v)}</li>`).join('')}</ul>`;
	h += `<p><b>Known answers:</b></p><ul>${x.known_answers.map(k => `<li>${text(k.set)}: ${plain(k.expect.value)} ${esc(k.expect.unit)}</li>`).join('')}</ul></div>`;
	const line = typeof sec.in_tool === 'string' ? { default: sec.in_tool } : sec.in_tool;
	h += `<p><b>In the tool:</b> ${Object.entries(line).map(([m, v]) => `${m === 'default' ? '' : `<span class="tag">${esc(m)}:</span> `}${text(v)}`).join('<br>')}</p>`;
	const qs = pre.questions.filter(q => q.section === sec.id);
	h += `<h4>Self-check questions</h4>${qs.map(q => `<div class="task"><p class="tid"><code>${q.id}</code> · modes: ${esc(q.modes.join(', '))}</p><p class="q">${text(q.prompt)}</p><ol class="opts">${q.options.map((o, i) => `<li>${text(o)}${i === q.answer ? ' <b>(right)</b>' : ''}</li>`).join('')}</ol><p><b>Why:</b> ${text(q.why)}</p>${write(2)}</div>`).join('')}`;
	return h + write(4) + '</section>';
}
const questions = list => `<ol class="qs">${list.map(q => `<li>${text(q)}${write(6)}</li>`).join('')}</ol>`;

// ---------- part 1: stages 5 and 6 ----------
const byId = Object.fromEntries(stages.map(s => [s.id, s]));
let h = `<header><h1>${esc(config.title)}: paper copy for review</h1>
<p>Built from the data files by tools/build-print.mjs. Values marked <b>†</b> are <i>to-verify</i> or <i>draft</i>. A name in square brackets, such as <span class="slot">[T]</span>, is filled in by the tool while it runs. Write in the boxes and the margins.</p>
<ol class="toc"><li>Stages 5 and 6 (for the co-author)</li><li>Stages 1 to 4 and the summary</li><li>The model</li><li>The pre-game page, sections 1 to 4, and the owner's questions</li></ol></header>`;

h += `<h2>1. Stages 5 and 6</h2>`;
h += `<section class="stage"><h3>Stage 5 values: data/fate.json</h3><p>${esc(fate._about.what)}</p><p><b>Model:</b> ${esc(fate._about.model)}</p>
<table><thead><tr><th>Step</th><th>Equation</th><th>Time scale</th><th>Source</th><th>Status</th></tr></thead><tbody>${fate.steps.map(s => `<tr><td><code>${s.id}</code></td><td>${typeset(s.equation)}</td><td>${esc(s.timescale.display)}${s.timescale.value != null ? ` (${plain(s.timescale.value)} ${esc(s.timescale.unit)})` : ` (no value; unit ${esc(s.timescale.unit)})`}</td><td>${esc(s.timescale.source)}</td><td>${status(s.timescale.status)}</td></tr>`).join('')}</tbody></table>
<table><thead><tr><th>NOx lifetime</th><th>Value</th><th>Source</th><th>Status</th></tr></thead><tbody>${['default', 'low', 'high'].map(k => { const v = fate.nox_lifetime[k]; return `<tr><td>${k}</td><td class="n">${plain(v.value)} ${esc(v.unit)}</td><td>${esc(v.source)}</td><td>${status(v.status)}</td></tr>`; }).join('')}
<tr><td>release height</td><td>${esc(fate.release_height.display)}</td><td>${esc(fate.release_height.source)}</td><td>${status(fate.release_height.status)}</td></tr></tbody></table>
<p><b>Side note (spark laboratory):</b> ${typeset(fate.side_note_spark_lab)}</p>${write(4)}</section>`;
h += `<section class="stage"><h3>Questions for the co-author</h3><p>From data/fate.json:</p>${questions(fate.questions_for_the_reviewer)}<p>From data/prelab.json:</p>${questions(pre.questions_for_the_reviewer.co_author)}</section>`;
const rain = config.features.rain_data && existsSync(join(ROOT, 'data', 'rain', 'summary.json')) ? load('rain/summary.json') : null;
h += `<section class="stage"><h3>The rain site, the year and the data</h3>` +
	(rain ? `<p><b>Site:</b> ${esc(rain.site && rain.site.name || rain.site)} · <b>Year:</b> ${esc(rain.year)} · <b>Retrieved:</b> ${esc(rain.retrieved)}</p>` : '<p><b>Not loaded.</b> data/rain holds no data yet (features.rain_data is false). Its instructions follow.</p>') +
	`<div class="md">${markdown(readFileSync(join(ROOT, 'data', 'rain', 'README.md'), 'utf8'))}</div>` +
	(config.features.trajectories ? '<p><b>Trajectories are loaded.</b></p>' : '<p><b>Trajectories are not loaded</b> (features.trajectories is false). Their instructions follow.</p>') +
	`<div class="md">${markdown(readFileSync(join(ROOT, 'data', 'trajectories', 'README.md'), 'utf8'))}</div>${write(4)}</section>`;
h += stageSection(byId.fate, 'fate', true) + stageSection(byId.rain, 'rain', true);
h += pre.sections.filter(s => s.stage >= 5).map(prelabSection).join('');

// ---------- part 2: stages 1 to 4 and the summary ----------
h += `<h2>2. Stages 1 to 4 and the summary</h2>`;
h += ['storm', 'channel', 'cooldown', 'per_flash'].map(id => stageSection(byId[id], id, true)).join('') + stageSection(SUMMARY, 'summary', true);

// ---------- part 3: the model ----------
const u = kinetics._about.units;
h += `<h2>3. The model</h2><section class="stage"><h3>The three reactions</h3><p>${esc(kinetics._about.what)}</p>
<table><thead><tr><th>Reaction</th><th>A</th><th>b</th><th>E<sub>a</sub> (${esc(u.Ea)})</th></tr></thead><tbody>${kinetics.reactions.map(r => `<tr><td>${typeset(r.equation)}</td><td class="n">${Number(r.A.toPrecision(6)).toExponential(3)} ${esc(r.third_body ? 'm^6/(mol^2 s)' : 'm^3/(mol s)').replace(/\^(\d)/g, '<sup>$1</sup>')}</td><td class="n">${plain(r.b)}</td><td class="n">${plain(Number(r.Ea.toPrecision(8)))}</td></tr>`).join('')}</tbody></table>
<p><b>Source:</b> ${esc(kinetics._about.source)}. ${esc(kinetics._about.third_body)}</p>
<h3>The cooling curve</h3><p>${esc(cooling._about.what)}. ${esc(cooling._about.interpolation)}. ${esc(cooling._about.start)}.</p>
<table><thead><tr><th>Time</th><th>Temperature</th><th>Source</th><th>Status</th></tr></thead><tbody>${cooling.nodes.map(n => `<tr><td class="n">${duration(n.t.value)}</td><td class="n">${plain(n.T.value)} K</td><td>${esc(n.source)}</td><td>${status(n.status)}</td></tr>`).join('')}</tbody></table>
<p><b>Cooling-rate choices:</b> ${cooling.scale_choices.values.map(v => plain(v)).join(', ')} (multiplying every time). ${esc(cooling.scale_choices.what)} <i>${esc(cooling.scale_choices.source)}</i> ${status(cooling.scale_choices.status)}</p>
<h3>Equilibrium NO against temperature (1 atm)</h3><p>${esc(ref._about.what)}: ${esc(ref._about.made_with)}.</p>
<table class="cols"><thead><tr><th>T</th><th>NO</th><th>N<sub>2</sub></th><th>O<sub>2</sub></th><th>O</th><th>N</th></tr></thead><tbody>${ref.equilibrium.rows.map(r => `<tr><td class="n">${plain(r.T)} K</td>${['NO', 'N2', 'O2', 'O', 'N'].map(s => `<td class="n">${percent(100 * r[s])}</td>`).join('')}</tr>`).join('')}</tbody></table>
<h3>NO left after the cool-down, for the nine cooling rates</h3><table><thead><tr><th>Cooling rate</th><th>NO left (% of the air)</th></tr></thead><tbody>${ref.freeze_out.runs.map(r => `<tr><td class="n">×${plain(r.scale)}</td><td class="n">${percent(100 * r.x_NO_frozen)}</td></tr>`).join('')}</tbody></table>
<h3>What the model leaves out</h3><ul>${tool.about.model_limits.map(l => `<li>${text(l)}</li>`).join('')}<li>${esc(ref._about.air.note)}</li><li>${esc(ref.freeze_out.what)}</li></ul>${write(5)}</section>`;

// ---------- part 4: the pre-game page, sections 1 to 4, and the owner's questions ----------
h += `<h2>4. The pre-game page, sections 1 to 4</h2>` + pre.sections.filter(s => s.stage <= 4).map(prelabSection).join('');
h += `<section class="stage"><h3>Questions for the owner</h3>${questions(pre.questions_for_the_reviewer.owner)}</section>`;

const left = /\{[A-Za-z0-9_]+\}|\*\*/.exec(h);
if (left) throw new Error('left in the paper copy: ' + left[0]);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(config.title)}: paper copy for review</title>
<!-- Written by tools/build-print.mjs from the files in data/. Do not edit by hand. -->
<style>
  @page { margin: 22mm 26mm; }
  body { max-width: 760px; margin: 24px auto; padding: 0 16px; color: #000; background: #fff; font: 12pt/1.5 Georgia, "Times New Roman", serif; }
  h1 { font-size: 22pt; margin: 0 0 6px; } h2 { margin: 32px 0 6px; padding-top: 6px; border-top: 3px solid #000; font-size: 17pt; page-break-before: always; }
  header + h2 { page-break-before: auto; } h3 { font-size: 13.5pt; margin: 20px 0 6px; } h4 { font-size: 11.5pt; margin: 14px 0 4px; }
  section.stage { margin: 0 0 18px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 10pt; } th, td { border: 1px solid #000; padding: 3px 5px; text-align: left; vertical-align: top; } td.n { white-space: nowrap; }
  table.cols td, table.cols th { padding: 1px 5px; }
  code { font: 9.5pt ui-monospace, Consolas, monospace; } small { font-size: 9pt; } sub, sup { font-size: .72em; line-height: 0; }
  .badge, .tag { font: 8.5pt ui-monospace, Consolas, monospace; border: 1px solid #000; padding: 0 3px; }
  .task { margin: 8px 0; padding: 6px 8px; border: 1px solid #000; page-break-inside: avoid; } .task .tid { margin: 0; font-size: 9pt; } .task .q { margin: 4px 0; font-weight: bold; }
  .opts li.right { text-decoration: underline; } .write { border: 1px solid #000; background: repeating-linear-gradient(#fff 0 1.95em, #999 1.95em 2em); margin: 6px 0 10px; }
  .slot { font: 9.5pt ui-monospace, Consolas, monospace; } .v[data-s]::after { content: " †"; font-weight: bold; }
  .explorer { border: 1px dashed #000; padding: 6px 10px; margin: 10px 0; } .worked { border-left: 3px solid #000; padding-left: 8px; } .worked h4 { margin: 0; }
  .eq { text-align: center; font-size: 14pt; } ul.eqs { list-style: none; padding: 0; } ul.eqs li { display: flex; justify-content: space-between; border-bottom: 1px solid #000; }
  figure { margin: 10px 0; } .fig { display: flex; flex-wrap: wrap; gap: 8px; } .fig .cell { flex: 1 1 120px; border: 1px solid #000; padding: 6px; text-align: center; } .fig .big { display: block; font-size: 16pt; }
  .aside { border-left: 2px solid #000; padding-left: 8px; } .md h4 { margin: 10px 0 2px; } .say li, .qs li { margin: 6px 0; }
  svg { max-width: 100%; height: auto; }
  @media print { a { color: #000; text-decoration: none; } }
</style>
</head>
<body>
${h}
</body>
</html>
`;
writeFileSync(join(ROOT, 'print.html'), page);
console.log(`print.html written: ${(page.length / 1024).toFixed(1)} KB`);
