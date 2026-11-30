// The paper copy (print.html), read as text: its four parts in order, stages 5 and 6 first, every task of every
// mode with its answer, every question for the two reviewers with room to write, and black and white only.
//
//   node tools/build-print.mjs && node test/print.mjs

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const html = readFileSync(join(ROOT, 'print.html'), 'utf8');
const stages = load('stages.json'), fate = load('fate.json'), pre = load('prelab.json'), config = load('config.json');
let passed = 0;
const failed = [];
const ok = (cond, msg) => { if (cond) passed++; else failed.push(msg); };
const at = s => html.indexOf(s);

const parts = ['<h2>1. Stages 5 and 6', '<h2>2. Stages 1 to 4', '<h2>3. The model', '<h2>4. The pre-game page'];
ok(parts.every(p => at(p) > 0) && parts.every((p, i) => !i || at(p) > at(parts[i - 1])), 'the four parts are missing or out of order');
const titles = [5, 6, 1, 2, 3, 4].map(n => stages.stages.find(s => s.number === n).title);
const pos = titles.map(t => html.indexOf(`· ${t}`));
ok(pos.every(p => p > 0) && pos.every((p, i) => !i || p > pos[i - 1]), 'the stages should come in the order 5, 6, 1, 2, 3, 4');
ok(at('Pre-game section 5') < at('<h2>2.') && at('Pre-game section 1') > at('<h2>4.'), 'pre-game sections 5 and 6 belong to part 1, sections 1 to 4 to part 4');
const ids = new Set();
for (const st of stages.stages) for (const m of Object.keys(config.modes)) for (const t of st.tasks[m]) ids.add(t.id);
ids.add(stages.summary.task.id);
for (const id of ids) ok(html.includes(`<code>${id}</code>`), `task ${id} is missing`);
// each question, as printed (tags removed, arrows typeset), followed by a box to write in
const lis = [...html.matchAll(/<ol class="qs">([\s\S]*?)<\/ol>/g)].flatMap(m => [...m[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(x => x[1]));
const plainOf = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&quot;/g, "'").replace(/\s+/g, ' ').trim();
const typed = q => q.replace(/<=>/g, '⇌').replace(/->/g, '→').replace(/'/g, "'").replace(/\s+/g, ' ').trim();
for (const q of fate.questions_for_the_reviewer.concat(pre.questions_for_the_reviewer.co_author, pre.questions_for_the_reviewer.owner)) {
	const li = lis.find(x => plainOf(x).replace(/'/g, "'").startsWith(typed(q).slice(0, 40)));
	ok(li && li.includes('class="write"'), `a reviewer's question is missing or has no room to write: ${q.slice(0, 50)}`);
}
ok(at(pre.questions_for_the_reviewer.co_author[0].slice(0, 30)) < at('<h2>2.') && at(pre.questions_for_the_reviewer.owner[0].slice(0, 30)) > at('<h2>4.'), "the co-author's questions come first and the owner's last");
for (const s of pre.sections) ok(s.explorer.known_answers.every(k => html.includes(k.expect.unit)), `the known answers of explorer ${s.explorer.id} are missing`);
const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
const colors = (css.match(/#[0-9a-f]{3,6}\b/gi) || []).filter(c => { const h = c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1); return !(h.slice(0, 2) === h.slice(2, 4) && h.slice(2, 4) === h.slice(4, 6)); });
ok(colors.length === 0, 'the paper copy should print in black and white; colors: ' + colors.join(', '));
ok(!/\{[A-Za-z0-9_]+\}|\*\*/.test(html.replace(/<style>[\s\S]*<\/style>/, '')), 'a brace or an asterisk is left in the paper copy');
ok(/@page\s*\{\s*margin:\s*2\dmm/.test(css), 'the paper copy should have wide margins');

console.log(`${passed} checks passed, ${failed.length} failed`);
failed.slice(0, 30).forEach(f => console.log('  FAIL: ' + f));
process.exit(failed.length ? 1 : 0);
