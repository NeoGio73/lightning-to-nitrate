// Checks src/model.js against the independent reference values in data/reference.json,
// with the same comparisons and tolerances as part 4 of tools/check.py.
// Run from the repository root:  node test/model.mjs
import { readFileSync } from 'node:fs';
import { createModel, SPECIES } from '../src/model.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const model = createModel({ thermo: load('thermo.json'), kinetics: load('kinetics.json'), cooling: load('cooling.json') });
const ref = load('reference.json');

let passes = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) passes++; else fails.push(msg); };
const close = (a, b, rel) => Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b), 1e-300);
const started = Date.now();

for (const row of ref.equilibrium.rows) {
  const x = model.equilibrium(row.T);
  for (const s of SPECIES) {
    if (row[s] > 1e-14) ok(close(x[s], row[s], 1e-6), `equilibrium at ${row.T} K: ${s} is ${x[s]}, reference ${row[s]}`);
  }
}
const peak = model.equilibriumPeak();
ok(Math.abs(peak.T - ref.equilibrium_peak.T.value) <= 2.0, `NO peak temperature ${peak.T} K differs from the reference`);
ok(close(peak.x_NO, ref.equilibrium_peak.x_NO.value, 1e-5), 'NO peak value differs from the reference');
for (const row of ref.K_N2_O2_2NO.rows) ok(close(model.K_no(row.T), row.K, 1e-5), `K at ${row.T} K differs from the reference`);

let slowest = 0;
for (const run of ref.freeze_out.runs) {
  const t0 = Date.now();
  const out = model.freezeOut(run.scale, run.samples.map((s) => s.t));
  slowest = Math.max(slowest, Date.now() - t0);
  ok(close(out.x_NO_frozen, run.x_NO_frozen, 0.005), `freeze-out, scale ${run.scale}: frozen NO ${out.x_NO_frozen}, reference ${run.x_NO_frozen}`);
  ok(out.samples.length === run.samples.length, `freeze-out, scale ${run.scale}: sample count differs`);
  out.samples.forEach((a, i) => ok(close(a.x_NO, run.samples[i].x_NO, 0.01), `freeze-out, scale ${run.scale}, t = ${run.samples[i].t} s: NO differs`));
}
for (const row of ref.relaxation.rows) {
  ok(close(model.relaxationTime(row.T), row.t90, 0.02), `relaxation time at ${row.T} K differs from the reference`);
}

console.log(`${passes} checks passed, ${fails.length} failed  (${Date.now() - started} ms; slowest freeze-out run ${slowest} ms)`);
for (const f of fails.slice(0, 40)) console.log('  FAIL:', f);
process.exit(fails.length ? 1 : 0);
