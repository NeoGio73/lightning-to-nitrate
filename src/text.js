// Text for the tool: {tokens} become values with units, formulas are typeset, [[slots]] are filled at run time.
// Every value is printed by src/format.js, exactly as the pre-game page prints it. A value in running text is
// a button that opens "About this value" (its source and status); inside another control it is plain text.

import { esc, quantity, typeset, peakRange } from './format.js';
import { constants, cooling, config, tool } from './data.js';

// Review marks (HANDOFF.md, section 9): with ?review=1, every value whose status is to-verify or draft carries a
// small mark and its source, inline. Without it, the marks are hidden.
let REVIEW = false;
export const setReview = on => { REVIEW = Boolean(on); };
export const reviewing = () => REVIEW;
export function reviewNote(entry) {
	if (!REVIEW || !entry || (entry.status !== 'to-verify' && entry.status !== 'draft')) return '';
	const w = tool.review;
	return ` <span class="revsrc"><span aria-hidden="true">${esc(w.mark)}</span> <span class="sr">${esc(w.says)}: </span>${esc(w.statuses[entry.status])}: ${esc(entry.source)}</span>`;
}

export function valueHTML(key, interactive = true) {
	if (key === 'peak_temperature') {
		const p = cooling.peak_temperature;
		const inner = peakRange(p);
		return interactive ? `<button type="button" class="v" data-key="peak_temperature">${inner}</button>` : `<span class="v">${inner}</span>`;
	}
	if (key === 'title') return esc(config.title);
	const c = constants[key];
	if (!c) throw new Error('unknown value {' + key + '}');
	const waits = c.status === 'to-verify' || c.status === 'draft';
	const mark = (waits ? ` data-s="${c.status}"` : '') + (c.unit ? '' : ' data-unit="none"');   // a pure number, such as K
	return (interactive
		? `<button type="button" class="v" data-key="${key}"${mark}>${quantity(c)}</button>`
		: `<span class="v"${mark}>${quantity(c)}</span>`) + reviewNote(c);
}

// s: text from a data file. slots: values for [[name]] (already HTML). interactive: values as buttons.
export function text(s, slots = {}, interactive = true) {
	if (s && typeof s === 'object') s = s.text;
	return String(s).split(/(\{[A-Za-z0-9_]+\}|\[\[[A-Za-z0-9_]+\]\])/).map(part => {
		let m = /^\{([A-Za-z0-9_]+)\}$/.exec(part);
		if (m) return valueHTML(m[1], interactive);
		m = /^\[\[([A-Za-z0-9_]+)\]\]$/.exec(part);
		if (m) {
			if (!(m[1] in slots)) throw new Error('no value for [[' + m[1] + ']]');
			return slots[m[1]];
		}
		return typeset(part);
	}).join('');
}

// Plain text (no markup), for aria labels and descriptions
export function plainText(s, slots = {}) {
	const div = typeof document !== 'undefined' ? document.createElement('div') : null;
	const html = text(s, slots, false);
	if (!div) return html.replace(/<[^>]+>/g, '');
	div.innerHTML = html;
	return div.textContent;
}

// Run-time numbers with their units, in the same style as src/format.js
export const withUnit = (n, u) => n + (u === '%' ? '%' : ' ' + u);
