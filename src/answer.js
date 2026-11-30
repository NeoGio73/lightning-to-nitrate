// Reads a typed answer to a number task (HANDOFF.md, section 6): ordinary or scientific notation, in the unit
// shown, with or without that unit typed after the number. Pure: test/answer.mjs checks it.
//
// Accepted:  1500   1,500   1500.0   1.5e3   1.5E+3   1.5 x 10^3   1.5×10³   1.5*10**3   -2.1e-4   1500 kJ/mol
// Not read:  1.500,0 (a decimal comma), 1 500 (spaces inside the number), text, a unit other than the one shown

const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
const NUMBER = /^([+-]?)(\d{1,3}(?:,\d{3})+(?:\.\d*)?|\d+\.?\d*|\.\d+)(?:\s*[eE]\s*([+-]?\d+)|\s*[x×X*·]\s*10\s*(?:\^|\*\*)?\s*([+-]?\d+))?\s*(.*)$/;

// A unit compared loosely: no spaces, no ^, superscripts as digits, any letter case
export const normUnit = u => String(u).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, c => SUP[c]).replace(/[\s^·]/g, '').toLowerCase();

// Returns { value } or { error: 'unreadable' | 'unit' }
export function readNumber(input, unit = '') {
	const s = String(input).trim().replace(/[−–]/g, '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, run => '^' + [...run].map(c => SUP[c]).join(''));
	const m = NUMBER.exec(s);
	if (!m || s === '') return { error: 'unreadable' };
	const [, sign, digits, e1, e2, rest] = m;
	if (rest) {
		if (!unit) return { error: 'unreadable' };
		if (normUnit(rest) !== normUnit(unit)) return { error: /^[a-z%]/i.test(rest) ? 'unit' : 'unreadable' };
	}
	const exp = Number(e1 != null ? e1 : e2 != null ? e2 : 0);
	const value = Number(sign + digits.replace(/,/g, '')) * 10 ** exp;
	return Number.isFinite(value) ? { value } : { error: 'unreadable' };
}

// Right if within tolerancePercent of the answer
export const isRight = (value, answer, tolerancePercent) => Math.abs(value - answer) <= (tolerancePercent / 100) * Math.abs(answer);
