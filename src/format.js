// How values, units and formulas are printed. Shared by the tool (src/) and the pre-game page builder
// (tools/build-prelab.mjs), so that the tool prints every value exactly as the pre-game page does.
// No science here: the values arrive from data/constants.json; this file only decides how they look.
// The rules are in section 3 of HANDOFF.md: "4 × 10⁸ J" for large and small values, thousands separators
// elsewhere, the unit after the number except for pH ("pH 5.6"), and "250 ± 150 mol" for an uncertainty.

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const minus = s => String(s).replace('-', '−');
export const plain = (v, max = 6) => Number(v).toLocaleString('en-US', { maximumFractionDigits: max });

export function number(v, u) {                // a value, with its uncertainty if it has one
	const a = Math.abs(v);
	if (v !== 0 && (a >= 1e8 || a < 1e-3)) {
		const e = Math.floor(Math.log10(a)), m = Number((v / 10 ** e).toPrecision(4));
		const ten = '10<sup>' + minus(e) + '</sup>';
		return u == null ? m + ' × ' + ten : '(' + m + ' ± ' + Number((u / 10 ** e).toPrecision(3)) + ') × ' + ten;
	}
	return u == null ? plain(v) : plain(v) + ' ± ' + plain(u);
}

export function unit(u) {
	return esc(u).replace('1/mol', 'mol<sup>−1</sup>').replace('(mol K)', '(mol·K)').replace(/\^(-?\d+)/g, (_, n) => '<sup>' + minus(n) + '</sup>');
}

export function quantity(c) {                 // value and unit of one entry of constants.json
	const n = number(c.value, c.uncertainty), u = c.unit || '';
	if (u === 'pH') return 'pH ' + n;
	if (u === '%') return n + '%';
	if (u.startsWith('% ')) return n + unit(u);
	return u ? n + ' ' + unit(u) : n;
}

export function typeset(s) {                  // plain typing to proper symbols; see _about.marks in data/prelab.json
	return esc(s)
		.replace(/&lt;=&gt;/g, '⇌').replace(/-&gt;/g, '→')
		.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
		.replace(/\bP_(NO|N2|O2)\b/g, '<i>P</i><sub>$1</sub>')
		.replace(/\bNO3-/g, 'NO<sub>3</sub><sup>−</sup>').replace(/\bNH4\+/g, 'NH<sub>4</sub><sup>+</sup>').replace(/\bH\+/g, 'H<sup>+</sup>')
		.replace(/\bHNO3\b/g, 'HNO<sub>3</sub>').replace(/\bNO2\b/g, 'NO<sub>2</sub>').replace(/\bNOx\b/g, 'NO<sub><i>x</i></sub>')
		.replace(/\bN2\b/g, 'N<sub>2</sub>').replace(/\bO2\b/g, 'O<sub>2</sub>').replace(/\bO3\b/g, 'O<sub>3</sub>')
		.replace(/\^(-?\d+)/g, (_, n) => '<sup>' + minus(n) + '</sup>')
		.replace(/\bd([GHS])\b/g, 'Δ<i>$1</i>')
		.replace(/\(mol K\)/g, '(mol·K)')
		.replace(/(^|[\s(=])-(?=[\dA-Za-zΔ(])/g, '$1−').replace(/ - /g, ' − ')
		.replace(/ x /g, ' × ');
}

// The channel's peak temperature range from data/cooling.json, as {peak_temperature} is printed
export const peakRange = p => plain(p.low.value) + ' ' + p.low.unit + ' to ' + plain(p.high.value) + ' ' + p.high.unit;

// Percentages of the air, as the pre-game page's tables print them
export const fixed = (v, d) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const percent = v => (v < 0.001 ? (v === 0 ? '0%' : 'less than 0.001%') : fixed(v, v < 0.1 ? 3 : v < 10 ? 2 : 1) + '%');

// A time span, as the pre-game page's tables print it: ms below a second, s below two minutes, then h
export function duration(s) {
	if (s < 1) return Number((s * 1000).toPrecision(2)) + ' ms';
	if (s < 120) return Number(s.toPrecision(2)) + ' s';
	return Number((s / 3600).toPrecision(2)) + ' h';
}
