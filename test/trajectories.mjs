// The trajectory maps (src/trajmap.js) with the parser's format test, outside the tool.
// test/fixtures/FORMAT-TEST-not-real-data.tdump is made up: it only shows that the parser's output can be drawn
// and read. It is never copied to data/ and never shown in the tool.
//
//   node test/trajectories.mjs          (needs python3 for tools/trajectories.py)

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trajMap, positionAt, crossesLightning, duration } from '../src/trajmap.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };
const near = (a, b) => Math.abs(a - b) < 1e-9;

const run = spawnSync('python3', [join(ROOT, 'tools', 'trajectories.py'), '--parse', join(ROOT, 'test', 'fixtures', 'FORMAT-TEST-not-real-data.tdump')], { encoding: 'utf8' });
ok(run.status === 0, 'the parser failed on the format test: ' + run.stdout + run.stderr);
const parsed = JSON.parse(run.stdout);
// the same shape as data/trajectories/summary.json
const paths = parsed.trajectories.map(t => ({ direction: parsed.direction.toLowerCase(), start_time: t.time, start_place: 'format-test', start_lat: t.lat, start_lon: t.lon,
	start_height: { value: t.height_m, unit: 'm above ground' }, weather_data: parsed.grids, points: t.points }));

ok(near(duration(paths), 3), 'the paths should run 3 h');
const q = positionAt(paths[0], -1.5);
ok(q.inside && near(q.lat, 10.15) && near(q.lon, -20.15) && near(q.height_m, 530), 'a position between two points is interpolated wrongly: ' + JSON.stringify(q));
ok(!positionAt(paths[1], -5).inside, 'a time past the end of a path should be marked as outside it');
ok(positionAt(paths[1], 0).lat === 10, 'the position at age 0 should be the start');

const map = trajMap({ paths, age: -2, title: 'format test', site: { lat: 10, lon: -20, label: 'X' }, tiles: [], tileSize: 0.1, pathLabel: (i, p) => `path ${i + 1}, ${p.start_height.value} m` });
ok((map.svg.match(/data-path=/g) || []).length === 2, 'the map should draw one line for each starting height');
ok((map.svg.match(/data-marker=/g) || []).length === 2, 'the map should mark where the air is on each path');
ok(map.legend.includes('path 2, 1500 m'), 'the legend should name each path by its starting height');
ok(!/NaN|undefined/.test(map.svg + map.legend), 'the map holds a value that could not be drawn');

// lightning tiles made up here, in memory, to test the crossing rule only
ok(crossesLightning(paths, [{ lat: 10.2, lon: -20.2, strikes: 3 }], 0.1), 'a path through a tile with lightning should count as crossing it');
ok(!crossesLightning(paths, [{ lat: 10.2, lon: -20.2, strikes: 0 }], 0.1), 'a tile with no strikes should not count');
ok(!crossesLightning(paths, [{ lat: 12, lon: -22, strikes: 9 }], 0.1), 'a tile far from every path should not count');

console.log(`${passed} checks passed, ${failed.length} failed`);
failed.forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
