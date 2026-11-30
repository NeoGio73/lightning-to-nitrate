#!/usr/bin/env node
// Bundles the tool with esbuild: src/main.js and everything it imports (three.js, the data files, the styles)
// into dist/app.js and dist/app.css, which index.html loads.
//
//   node tools/build.mjs            minified bundle
//   node tools/build.mjs --dev      readable bundle with source maps
//
// The model's worker (src/worker.js) is bundled first and placed inside dist/app.js as text, so the tool
// starts its worker from memory: it needs no second file and works from a static server or from disk.
// data/rain/summary.json is included only when it exists (features.rain_data in data/config.json says so).
// The pre-game page is built by tools/build-prelab.mjs; `npm run build` runs both.

import { build } from 'esbuild';
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEV = process.argv.includes('--dev');
const LIMIT = 5 * 1024 * 1024;               // first load at or under 5 MB (HANDOFF.md, rule 10)

const config = JSON.parse(readFileSync(join(ROOT, 'data', 'config.json'), 'utf8'));
const summaryFile = join(ROOT, 'data', 'rain', 'summary.json');
if (config.features.rain_data && !existsSync(summaryFile)) throw new Error('features.rain_data is true but data/rain/summary.json is missing');

// import rain from 'rain-summary'  gives the summary, or null while the real data are not loaded
const rainPlugin = {
	name: 'rain-summary',
	setup(b) {
		b.onResolve({ filter: /^rain-summary$/ }, () => ({ path: 'rain-summary', namespace: 'rain' }));
		b.onLoad({ filter: /.*/, namespace: 'rain' }, () => ({
			contents: config.features.rain_data ? readFileSync(summaryFile, 'utf8') : 'null',
			loader: 'json'
		}));
	}
};

mkdirSync(join(ROOT, 'dist'), { recursive: true });
const common = { bundle: true, minify: !DEV, target: ['es2020'], legalComments: 'none', logLevel: 'warning' };

const worker = await build({ ...common, entryPoints: [join(ROOT, 'src', 'worker.js')], format: 'iife', write: false });
const workerCode = worker.outputFiles[0].text;

await build({
	...common,
	entryPoints: [join(ROOT, 'src', 'main.js')],
	outfile: join(ROOT, 'dist', 'app.js'),
	format: 'iife',
	sourcemap: DEV,
	define: { __WORKER_SOURCE__: JSON.stringify(workerCode) },
	plugins: [rainPlugin],
	loader: { '.json': 'json' }
});

const files = ['index.html', 'dist/app.js', 'dist/app.css'];
const sizes = files.map(f => statSync(join(ROOT, f)).size);
const total = sizes.reduce((a, b) => a + b, 0);
console.log(files.map((f, i) => `${f} ${(sizes[i] / 1024).toFixed(1)} KB`).join(', ') + `; first load ${(total / 1024 / 1024).toFixed(2)} MB`);
if (total > LIMIT) { console.error('The first load is over 5 MB.'); process.exit(1); }
