#!/usr/bin/env node
// Measures how fast each graphics tier draws each kind of scene, to tune the tiers in src/engine.js.
// It counts the frames the tool actually draws in a few seconds, at each tier, in stages 1, 2, 5 and 6.
// A headless browser draws with a software renderer, so the numbers are far below a real device's; what matters
// is how the tiers compare. Run after `node tools/build.mjs`:
//
//   node tools/bench-tiers.mjs            (SECONDS=4 by default)

import { createRequire } from 'node:module';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SECONDS = Number(process.env.SECONDS || 4);
const STAGES = { 1: 'storm', 2: 'channel', 5: 'fate', 6: 'rain' };
const TIERS = ['high', 'medium', 'low'];

let browser;
try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }); }
const { server, url } = await startServer(0);
const rows = [];
for (const [n, name] of Object.entries(STAGES)) {
	const row = [name];
	for (const tier of TIERS) {
		const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
		await page.goto(url + `?mode=nonmajors&tier=${tier}&stage=${n}`, { waitUntil: 'load' });
		await page.click('button[data-mode="nonmajors"]');
		await page.waitForTimeout(1000);
		const a = await page.evaluate(() => [window.__renders(), performance.now()]);
		await page.waitForTimeout(SECONDS * 1000);
		const b = await page.evaluate(() => [window.__renders(), performance.now()]);
		row.push(((b[0] - a[0]) / ((b[1] - a[1]) / 1000)).toFixed(1));
		await page.close();
	}
	rows.push(row);
}
await browser.close();
server.close();
console.log('Frames drawn per second, by stage and tier (headless software rendering, 1280 x 800):');
console.log(['stage', ...TIERS].map(s => s.padEnd(10)).join(''));
for (const r of rows) console.log(r.map(s => String(s).padEnd(10)).join(''));
