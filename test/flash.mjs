// The flash limit (HANDOFF.md, rule 8). Never more than flash_safety.max_flashes_per_second from data/config.json,
// at any graphics setting, and Reduce flashes removes every flash.
//
//   node tools/build.mjs && node test/flash.mjs
//
// 1. The gate in src/flash.js, asked as fast as possible on a made-up clock, never lets a second hold more.
// 2. The glow that replaces a flash rises and falls smoothly over one second, with no sudden change.
// 3. In the browser, at each tier (high, medium, low), with Reduce flashes off and on: the two flash buttons of
//    stage 1 are pressed as fast as the page allows for several seconds, and every flash shown is counted.
//    No one-second window may hold more than the limit; with Reduce flashes on, none may be a flash.
//    A device set to reduce motion starts with Reduce flashes on.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFlashGate, mostInOneSecond, glowLevel, flashLevel, GLOW_SECONDS } from '../src/flash.js';
import { startServer } from '../tools/serve.mjs';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'data', 'config.json'), 'utf8'));
const LIMIT = config.flash_safety.max_flashes_per_second;
let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };

// 1. the gate on a made-up clock: ask every millisecond, and at random moments, for a simulated minute
for (const pattern of ['every ms', 'random']) {
	let t = 0;
	const gate = createFlashGate(LIMIT, () => t);
	const shown = [];
	for (let i = 0; i < 60000; i++) {
		t = pattern === 'every ms' ? i : t + Math.random() * 3;
		if (gate.request()) shown.push(t);
	}
	ok(mostInOneSecond(shown) <= LIMIT, `gate, ${pattern}: ${mostInOneSecond(shown)} flashes in one second`);
	ok(shown.length >= 50 * LIMIT, `gate, ${pattern}: it should still let flashes through (${shown.length})`);
}
ok(mostInOneSecond([0, 999, 1000, 1001]) === 3 && mostInOneSecond([0, 1000, 2000]) === 1, 'the window counter is wrong');

// 2. the glow and the flash envelopes
let biggest = 0;
for (let t = 0; t <= GLOW_SECONDS; t += 1 / 240) biggest = Math.max(biggest, Math.abs(glowLevel(t + 1 / 60) - glowLevel(t)));
ok(biggest < 0.05, `the glow changes by ${biggest.toFixed(3)} in one frame; it should fade, not flash`);
ok(glowLevel(0) === 0 && glowLevel(GLOW_SECONDS) < 1e-9 && Math.abs(glowLevel(GLOW_SECONDS / 2) - Math.max(...Array.from({ length: 101 }, (_, i) => glowLevel(i / 100)))) < 1e-9, 'the glow should rise and fall once over one second');
ok(flashLevel(0.08) === 1 && flashLevel(1) === 0, 'a flash should brighten once and end');

// 3. in the browser
const { chromium } = require('playwright');
let browser;
try { browser = await chromium.launch(); } catch (e) {
	browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
}
const { server, url } = await startServer(0);
for (const tier of ['high', 'medium', 'low']) {
	for (const reduce of [false, true]) {
		const tag = s => `browser, ${tier}, Reduce flashes ${reduce ? 'on' : 'off'}: ${s}`;
		const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
		const page = await ctx.newPage();
		const errors = [];
		page.on('pageerror', e => errors.push(e.message));
		await page.goto(url + `?mode=nonmajors&stage=1&tier=${tier}`, { waitUntil: 'load' });
		await page.click('button[data-mode="nonmajors"]');
		ok(await page.getAttribute('#reduce', 'aria-pressed') === String(reduce), tag('Reduce flashes should start ' + (reduce ? 'on with reduced motion' : 'off')));
		await page.waitForFunction(() => !document.getElementById('flash-cg').disabled, null, { timeout: 20000 });
		const before = await page.evaluate(() => window.__flashes.length);
		// press both buttons as fast as the page allows, for six seconds
		await page.evaluate(() => new Promise(done => {
			const cg = document.getElementById('flash-cg'), ic = document.getElementById('flash-ic');
			const end = performance.now() + 6000;
			let n = 0;
			const hammer = () => { for (let i = 0; i < 20; i++) (n++ % 2 ? ic : cg).click(); };
			const timer = setInterval(hammer, 1);
			const frame = () => { hammer(); if (performance.now() < end) requestAnimationFrame(frame); else { clearInterval(timer); done(); } };
			requestAnimationFrame(frame);
		}));
		const log = await page.evaluate(() => window.__flashes.slice());
		const shown = log.slice(before);
		const most = mostInOneSecond(shown.map(f => f.t));
		ok(shown.length >= 3, tag(`only ${shown.length} flashes came in six seconds of pressing`));
		ok(most <= LIMIT, tag(`${most} flashes in one second; the limit is ${LIMIT}`));
		ok(shown.every(f => f.kind === (reduce ? 'glow' : 'flash')), tag(reduce ? 'a flash was shown although Reduce flashes is on' : 'a flash was shown as a glow'));
		// the switch in the top bar turns it the other way at once
		await page.click('#reduce');
		await page.waitForTimeout(1200);
		const n0 = await page.evaluate(() => window.__flashes.length);
		await page.click('#flash-cg');
		const last = await page.evaluate(n => window.__flashes.slice(n), n0);
		ok(last.length === 1 && last[0].kind === (reduce ? 'flash' : 'glow'), tag('the Reduce flashes switch did not take effect: ' + JSON.stringify(last)));
		ok(errors.length === 0, tag('page errors: ' + errors.join(' | ')));
		await ctx.close();
	}
}
await browser.close();
server.close();
console.log(`${passed} checks passed, ${failed.length} failed`);
failed.forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
