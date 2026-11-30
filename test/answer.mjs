// How the tool reads a typed answer to a number task (src/answer.js).   node test/answer.mjs
import { readNumber, isRight } from '../src/answer.js';

let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };
const reads = (text, unit, want) => {
	const r = readNumber(text, unit);
	ok(r.value != null && Math.abs(r.value - want) <= 1e-12 * Math.abs(want || 1), `"${text}" (${unit || 'no unit'}) should read as ${want}, got ${JSON.stringify(r)}`);
};
const refuses = (text, unit, error) => {
	const r = readNumber(text, unit);
	ok(r.error === error, `"${text}" (${unit || 'no unit'}) should be refused as ${error}, got ${JSON.stringify(r)}`);
};

reads('180.6', 'kJ/mol', 180.6);
reads(' 180.6 kJ/mol ', 'kJ/mol', 180.6);
reads('180.6 kj/mol', 'kJ/mol', 180.6);
reads('22,575,000', 'J', 22575000);
reads('22575000 J', 'J', 22575000);
reads('2.2575e7', 'J', 22575000);
reads('2.2575E+7', 'J', 22575000);
reads('2.2575 x 10^7', 'J', 22575000);
reads('2.2575 × 10^7', 'J', 22575000);
reads('2.2575×10⁷', 'J', 22575000);
reads('2.2575*10**7', 'J', 22575000);
reads('2.2575 x 10 7', 'J', 22575000);
reads('3.84e-4', '', 0.000384);
reads('3.84 × 10^-4', '', 0.000384);
reads('3.84 x 10−4', '', 0.000384);
reads('3.84×10⁻⁴', '', 0.000384);
reads('0.000384', '', 0.000384);
reads('.5', 'kg', 0.5);
reads('7.', 'kg', 7);
reads('487 m^3', 'm^3', 487);
reads('487 m3', 'm^3', 487);
reads('487 m³', 'm^3', 487);
reads('4.86 Tg N/year', 'Tg N/year', 4.86);
reads('-2.1e-4', '', -0.00021);
refuses('', 'kg', 'unreadable');
refuses('seven', 'kg', 'unreadable');
refuses('1 500', 'kg', 'unreadable');
refuses('7,5', 'kg', 'unreadable');
refuses('7.5 g', 'kg', 'unit');
refuses('7.5 kg', '', 'unreadable');
refuses('2 x 10', 'J', 'unit');

ok(isRight(182, 180.6, 2) && !isRight(185, 180.6, 2), 'tolerance: 2 % of 180.6');
ok(isRight(0.000395, 0.000384, 5) && !isRight(0.00041, 0.000384, 5), 'tolerance: 5 % of 3.84e-4');

console.log(`${passed} checks passed, ${failed.length} failed`);
failed.forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
