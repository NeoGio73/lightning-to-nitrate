// Plots and bar charts as SVG, with patterns so that color is never the only signal (HANDOFF.md, rule 9).
// Each chart is drawn from numbers the caller gives it; the caller also writes the text description and the
// table of values that go with it. Nothing here is a science value.

import { esc } from './format.js';

const W = 560;
let uid = 0;

// Patterns for the five species and for the plot lines. Each pattern has its own look as well as its color.
export const PATTERNS = {
	N2: { color: '#3d6fbf', kind: 'diag' },
	O2: { color: '#c0392b', kind: 'dots' },
	NO: { color: '#7d3c98', kind: 'cross' },
	NOx10: { color: '#7d3c98', kind: 'cross-open' },
	N: { color: '#1f8a8a', kind: 'hlines' },
	O: { color: '#b9770e', kind: 'vlines' },
	a: { color: '#3d6fbf', kind: 'diag' },
	b: { color: '#b9770e', kind: 'dots' },
	c: { color: '#2c6b3a', kind: 'hlines' }
};

// Ticks: about n round values between lo and hi
export function niceTicks(lo, hi, n = 5) {
	const span = hi - lo || 1;
	const raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= raw) || 10 * mag;
	const out = [];
	for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
	return out;
}
export function logTicks(lo, hi) {
	const out = [];
	for (let e = Math.ceil(Math.log10(lo) - 1e-9); e <= Math.floor(Math.log10(hi) + 1e-9); e++) out.push(10 ** e);
	return out;
}

const fmtTick = v => (Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 1e-3)
	? '10<tspan dy="-6" font-size="9">' + String(Math.round(Math.log10(Math.abs(v)))).replace('-', '−') + '</tspan>'
	: Number(v.toPrecision(6)).toLocaleString('en-US'));

// A line plot. opts: { x: {min, max, log, label}, yL: {min, max, label}, yR?: {...}, series: [{ points, axis, color,
// dash, width, label, marker }], height, title }. Returns SVG markup.
export function linePlot(opts) {
	const id = 'p' + (++uid);
	const H = opts.height || 300, L = 62, R = opts.yR ? 66 : 18, T = 16, B = 50;
	const pw = W - L - R, ph = H - T - B;
	const xs = v => {
		if (opts.x.log) return L + (Math.log10(v) - Math.log10(opts.x.min)) / (Math.log10(opts.x.max) - Math.log10(opts.x.min)) * pw;
		return L + (v - opts.x.min) / (opts.x.max - opts.x.min) * pw;
	};
	const ys = (v, ax) => T + ph - (v - ax.min) / (ax.max - ax.min) * ph;
	let g = `<rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="#fff" stroke="#8a919b"/>`;
	const xt = opts.x.log ? logTicks(opts.x.min, opts.x.max) : niceTicks(opts.x.min, opts.x.max, 6);
	for (const v of xt) {
		const x = xs(v).toFixed(1);
		g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${T + ph}" stroke="#e1e4e8"/><text x="${x}" y="${T + ph + 16}" text-anchor="middle">${fmtTick(v)}</text>`;
	}
	for (const v of niceTicks(opts.yL.min, opts.yL.max, 5)) {
		const y = ys(v, opts.yL).toFixed(1);
		g += `<line x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}" stroke="#e1e4e8"/><text x="${L - 6}" y="${y}" dy="4" text-anchor="end">${fmtTick(v)}</text>`;
	}
	if (opts.yR) {
		for (const v of niceTicks(opts.yR.min, opts.yR.max, 5)) {
			const y = ys(v, opts.yR).toFixed(1);
			g += `<text x="${L + pw + 6}" y="${y}" dy="4">${fmtTick(v)}</text>`;
		}
		g += `<text transform="translate(${W - 12} ${T + ph / 2}) rotate(90)" text-anchor="middle" class="ax">${esc(opts.yR.label)}</text>`;
	}
	g += `<text x="${L + pw / 2}" y="${H - 10}" text-anchor="middle" class="ax">${esc(opts.x.label)}</text>`;
	g += `<text transform="translate(14 ${T + ph / 2}) rotate(-90)" text-anchor="middle" class="ax">${esc(opts.yL.label)}</text>`;
	g += `<clipPath id="${id}-c"><rect x="${L}" y="${T}" width="${pw}" height="${ph}"/></clipPath><g clip-path="url(#${id}-c)">`;
	for (const s of opts.series) {
		const ax = s.axis === 'R' ? opts.yR : opts.yL;
		if (!s.points.length) continue;
		if (s.dotsOnly) {
			g += s.points.map(([x, y]) => `<circle cx="${xs(x).toFixed(1)}" cy="${ys(y, ax).toFixed(1)}" r="2.6" fill="${s.color}"/>`).join('');
		} else {
			const d = s.points.map(([x, y], i) => (i ? 'L' : 'M') + xs(x).toFixed(1) + ' ' + ys(y, ax).toFixed(1)).join('');
			g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.5}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`;
		}
		if (s.marker) {
			const [x, y] = s.points[s.points.length - 1];
			g += `<circle cx="${xs(x).toFixed(1)}" cy="${ys(y, ax).toFixed(1)}" r="4.5" fill="#fff" stroke="${s.color}" stroke-width="2"/>`;
		}
	}
	g += '</g>';
	if (opts.vline != null) {
		const x = xs(opts.vline).toFixed(1);
		g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${T + ph}" stroke="#1a1d22" stroke-dasharray="3 3"/>`;
	}
	return `<svg class="plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || '')}" focusable="false">${g}</svg>`;
}

// A legend for line plots: a short sample of each line and its name, in text
export function legend(series) {
	return `<ul class="legend">${series.map(s => `<li><svg width="34" height="12" aria-hidden="true" focusable="false"><line x1="1" x2="33" y1="6" y2="6" stroke="${s.color}" stroke-width="${s.width || 2.5}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/></svg>${s.labelHTML || esc(s.label)}</li>`).join('')}</ul>`;
}

// Horizontal bars, drawn in HTML so that labels wrap and formulas keep their subscripts.
// rows: [{ label (HTML), value, pattern, text (HTML shown after the bar), range?: [lo, hi] }]
export function bars(rows, max, opts = {}) {
	const pct = v => (Math.max(0, Math.min(1, v / max)) * 100).toFixed(2) + '%';
	const items = rows.map(r => {
		const p = PATTERNS[r.pattern];
		const whisker = r.range ? `<span class="whisker" style="left:${pct(r.range[0])};width:calc(${pct(r.range[1])} - ${pct(r.range[0])})" aria-hidden="true"></span>` : '';
		return `<li><span class="bl">${r.label}</span><span class="track" aria-hidden="true"><span class="fill pat-${p.kind}" style="width:${pct(r.value)};--c:${p.color}"></span>${whisker}</span><span class="bv">${r.text}</span></li>`;
	}).join('');
	return `<figure class="hbars"${opts.title ? ` aria-label="${esc(opts.title)}"` : ''}><ul>${items}</ul>${opts.axisLabel ? `<figcaption>${esc(opts.axisLabel)}</figcaption>` : ''}</figure>`;
}

// A band with points on one axis: the published range and the estimates inside it (stage 4)
export function band(opts) {
	const rows = opts.points.length + (opts.marks || []).length, top = 16, step = 16;
	const bottom = top + 12 + rows * step, axis = bottom + 6;
	const H = axis + 46, L = 20, R = 20, pw = W - L - R;
	const xs = v => L + (v - opts.min) / (opts.max - opts.min) * pw;
	let g = `<rect x="${xs(opts.lo).toFixed(1)}" y="${top}" width="${(xs(opts.hi) - xs(opts.lo)).toFixed(1)}" height="${bottom - top}" fill="#fff3c4" stroke="#c9a534"/>`;
	g += `<line x1="${xs(opts.mid).toFixed(1)}" x2="${xs(opts.mid).toFixed(1)}" y1="${top}" y2="${bottom}" stroke="#6b5200" stroke-width="2.5"/>`;
	opts.points.forEach((p, i) => {
		const y = top + 14 + i * step, a = xs(p.lo), b = xs(p.hi), m = xs(p.mid);
		g += `<path d="M${a.toFixed(1)} ${y}H${b.toFixed(1)}M${a.toFixed(1)} ${y - 5}v10M${b.toFixed(1)} ${y - 5}v10" stroke="#1a1d22" stroke-width="1.5"/>`;
		g += i ? `<rect x="${(m - 5).toFixed(1)}" y="${y - 5}" width="10" height="10" fill="#fff" stroke="#1a1d22" stroke-width="2"/>` : `<circle cx="${m.toFixed(1)}" cy="${y}" r="5.5" fill="#1a1d22"/>`;
	});
	(opts.marks || []).forEach((m, i) => {           // single values without a range (stage 4's two routes)
		const x = xs(m.value), y = top + 14 + (opts.points.length + i) * step;
		g += m.shape === 'diamond'
			? `<path d="M${x.toFixed(1)} ${y - 7}l7 7l-7 7l-7 -7z" fill="#7d3c98" stroke="#1a1d22" stroke-width="1.5" data-mark="energy"/>`
			: `<path d="M${x.toFixed(1)} ${y - 7}l7 13h-14z" fill="#2c6b3a" stroke="#1a1d22" stroke-width="1.5" data-mark="air"/>`;
	});
	for (const v of niceTicks(opts.min, opts.max, 6)) g += `<line x1="${xs(v).toFixed(1)}" x2="${xs(v).toFixed(1)}" y1="${axis}" y2="${axis + 5}" stroke="#474d57"/><text x="${xs(v).toFixed(1)}" y="${axis + 18}" text-anchor="middle">${fmtTick(v)}</text>`;
	g += `<line x1="${L}" x2="${L + pw}" y1="${axis}" y2="${axis}" stroke="#474d57"/><text x="${L + pw / 2}" y="${axis + 38}" text-anchor="middle" class="ax">${esc(opts.axisLabel)}</text>`;
	return `<svg class="band" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || '')}" focusable="false">${g}</svg>`;
}

// A table of values to go with a chart; cells are HTML
export function table(caption, head, rows) {
	return `<div class="tablewrap"><table><caption>${caption}</caption><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
