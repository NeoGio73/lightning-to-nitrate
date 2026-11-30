// The pre-game page's text and reading blocks, rendered to HTML from the files in data/: tokens, tables, figures,
// worked examples. Used by tools/build-prelab.mjs (the page) and tools/build-print.mjs (the paper copy), so both
// print the same words and values. Nothing scientific is typed here.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createModel } from '../src/model.js';
import { esc, plain, quantity, typeset, percent, peakRange, duration } from '../src/format.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const constants = load('constants.json').constants;
const config = load('config.json'), cooling = load('cooling.json'), ref = load('reference.json');
const fate = load('fate.json'), kinetics = load('kinetics.json'), thermo = load('thermo.json');
export const MODES = Object.keys(config.modes);

// ---------- text ----------
export const used = [];                              // constants used on the page, in order of first use
export function token(name) {
	if (name === 'title') return esc(config.title);
	if (name === 'prelab_minutes' || name === 'run_minutes') return String(config[name]);
	if (name === 'max_flashes') return String(config.flash_safety.max_flashes_per_second);
	if (name === 'points') return MODES.map(m => `<span class="only m-${m}">${config.modes[m].extra_credit_points}</span>`).join('');
	if (name === 'peak_temperature') return peakRange(cooling.peak_temperature);
	const c = constants[name];
	if (!c) throw new Error('unknown token {' + name + '}');
	if (!used.includes(name)) used.push(name);
	const waits = c.status === 'to-verify' || c.status === 'draft';
	return `<span class="v"${waits ? ' data-s="' + c.status + '"' : ''}>${quantity(c)}</span>`;
}

export function text(s, extra = {}) {                // tokens resolved, the rest typeset
	return String(s).split(/(\{[A-Za-z0-9_]+\})/).map(part => {
		const m = /^\{([A-Za-z0-9_]+)\}$/.exec(part);
		if (!m) return typeset(part);
		return m[1] in extra ? esc(extra[m[1]]) : token(m[1]);
	}).join('');
}

export const only = modes => (modes && modes.length < MODES.length ? ' only ' + modes.map(m => 'm-' + m).join(' ') : '');
export const cls = (base, modes) => { const c = (base + only(modes)).trim(); return c ? ` class="${c}"` : ''; };

// ---------- tables filled from data ----------
export function tableRows(t) {
	if (t.from === 'reference.equilibrium') {
		return t.rows_at_K.map(T => {
			const r = ref.equilibrium.rows.find(x => x.T === T);
			return [plain(T) + ' K', percent(100 * r.NO), percent(100 * r.O), percent(100 * r.N)];
		});
	}
	if (t.from === 'reference.relaxation') return ref.relaxation.rows.map(r => [plain(r.T) + ' K', duration(r.t90)]);
	if (t.from === 'cooling.nodes') {
		return cooling.nodes.filter(n => !t.only_status || n.status === t.only_status)
			.map(n => [plain(n.t.value * 1000) + ' ms', plain(n.T.value) + ' ' + n.T.unit]);
	}
	throw new Error('unknown table source ' + t.from);
}

// ---------- figures ----------
export const model = createModel({ thermo, kinetics, cooling });
export function figure(f) {
	let inner = '';
	if (f.id === 'bonds') {
		inner = '<div class="fig">' + f.cells.map(c => `<div class="cell"><span class="big">${esc(c.label)}</span><span class="cap">${token(c.value)}</span></div>`).join('') + '</div>';
	} else if (f.id === 'chain') {
		inner = '<div class="fig">' + f.labels.map((n, i) => `<div class="cell"><span class="big">${typeset(n)}</span></div>` +
			(fate.steps[i] ? `<div class="arrow"><span><b>→</b>${esc(fate.steps[i].timescale.display)}</span></div>` : '')).join('') + '</div>';
	} else if (f.id === 'liter') {
		inner = '<div class="fig"><svg viewBox="0 0 420 150" role="img" aria-label="' + esc(f.labels.alt) + '">' +
			'<polygon points="60,110 260,110 360,60 160,60" fill="#cfe0f2" stroke="#1a1d22" stroke-width="2"/>' +
			'<polygon points="60,110 260,110 260,118 60,118" fill="#9fbfe0" stroke="#1a1d22" stroke-width="2"/>' +
			'<polygon points="260,110 360,60 360,68 260,118" fill="#86abd2" stroke="#1a1d22" stroke-width="2"/>' +
			'<g font-family="ui-monospace, Consolas, monospace" font-size="14" fill="#1a1d22"><text x="160" y="138" text-anchor="middle">' + esc(f.labels.side) + '</text>' +
			'<text x="330" y="104">' + esc(f.labels.side) + '</text><text x="24" y="118" text-anchor="middle">' + esc(f.labels.depth) + '</text><text x="210" y="40" text-anchor="middle">' + esc(f.labels.volume) + '</text></g></svg></div>';
	} else return '';
	return `<figure>${inner}<figcaption>${text(f.caption)}</figcaption></figure>`;
}

// ---------- blocks ----------
export function block(b) {
	if (b.p) return `<p${cls('', b.modes)}>${text(b.p)}</p>`;
	if (b.note) return `<p${cls('aside', b.modes)}>${text(b.note)}</p>`;
	if (b.equation) {
		const words = /[a-z]{4,}/.test(b.equation);
		return `<p${cls('eq' + (words ? ' words' : ''), b.modes)} role="math" aria-label="${esc(b.say || b.equation)}">${text(b.equation)}</p>`;
	}
	if (b.table) {
		const t = b.table;
		return `<div${cls('tablewrap', b.modes)}><table><caption>${text(t.caption)}</caption><thead><tr>${t.columns.map(c => `<th scope="col">${text(c)}</th>`).join('')}</tr></thead>` +
			`<tbody>${tableRows(t).map(r => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="n"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
	}
	if (b.equations_from === 'fate.steps') {
		return `<ul${cls('eqs', b.modes)}>${fate.steps.map(s => `<li><span>${typeset(s.equation)}</span><small>${esc(s.timescale.display)}</small></li>`).join('')}</ul>`;
	}
	if (b.equations_from === 'kinetics.reactions') {
		return `<ul${cls('eqs', b.modes)}>${kinetics.reactions.map(r => `<li><span>${typeset(r.equation)}</span></li>`).join('')}</ul>`;
	}
	if (b.figure) return figure(b.figure);
	if (b.example) {
		const e = b.example;
		let extra = '';
		if (e.id === 'e2_K3000' && e.show_model_value) extra = `<li>The tool's model gives <i>K</i> = ${Number(model.K_no(3000).toPrecision(3))} at 3,000 K.</li>`;
		return `<div${cls('worked', e.modes)}><h4>Worked example · ${text(e.title)}</h4><ol>${e.steps.map(s => `<li>${text(s)}</li>`).join('')}${extra}</ol></div>`;
	}
	throw new Error('unknown block ' + JSON.stringify(b).slice(0, 80));
}
