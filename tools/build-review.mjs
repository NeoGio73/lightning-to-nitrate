#!/usr/bin/env node
// Writes the listing at the end of REVIEW.md, between its two "text listing" markers: every reading, table caption,
// figure, worked example, explorer and question of the pre-game page, mode by mode; the owner's three questions;
// and every sentence of the tool's own (data/tool.json). All of it is text the owner has not yet read
// (HANDOFF.md, sections 7 and 9). Generated from the data files: run it after changing them.
//
//   node tools/build-review.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { text, MODES } from './prelab-blocks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));
const pre = load('prelab.json'), tool = load('tool.json');
const START = '<!-- text listing: start (written by tools/build-review.mjs; do not edit by hand) -->';
const END = '<!-- text listing: end -->';

// HTML from the renderer to plain Markdown text
const plain = html => html
	.replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<b>(.*?)<\/b>/g, '**$1**')
	.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
	.replace(/\s+/g, ' ').trim();
const t = s => plain(text(s));
const only = modes => (modes && modes.length < MODES.length ? ` *(only in ${modes.join(', ')})*` : '');

let md = `${START}\n\n## Appendix: text the owner has not yet read\n\nGenerated from the data files. The same text, with every value and its source, is in \`print.html\` for reading on paper.\n\n### The pre-game page\n\n`;
md += `**Cover.** ${pre.page.cover.strip.map(t).join(' · ')}. ${t(pre.page.cover.heading)}. ${t(pre.page.cover.blurb)} Button: ${t(pre.page.cover.start_button)}. ${t(pre.page.cover.start_note)}\n\n`;
md += `**${t(pre.page.briefing.heading)}.** ${pre.page.briefing.paragraphs.map(t).join(' ')}\n\n**${t(pre.page.briefing.real_note.label)}.** ${t(pre.page.briefing.real_note.text)}\n\n`;
for (const sec of pre.sections) {
	md += `#### Section ${sec.stage} · ${t(sec.title)} (stage: ${sec.place})${sec.provisional ? ' · Provisional' : ''}\n\n*Chemistry:* ${t(sec.chemistry)}\n\n`;
	for (const b of sec.reading) {
		if (b.p) md += `- ${t(b.p)}${only(b.modes)}\n`;
		else if (b.note) md += `- *Aside:* ${t(b.note)}${only(b.modes)}\n`;
		else if (b.equation) md += `- *Equation:* ${t(b.equation)}${only(b.modes)}\n`;
		else if (b.table) md += `- *Table:* ${t(b.table.caption)} (columns: ${b.table.columns.map(t).join(', ')}; filled in from ${b.table.from})${only(b.modes)}\n`;
		else if (b.equations_from) md += `- *Equations from* ${b.equations_from}${only(b.modes)}\n`;
		else if (b.figure) md += `- *Figure:* ${t(b.figure.caption)}${only(b.modes)}\n`;
		else if (b.example) {
			const e = b.example;
			md += `- *Worked example, ${t(e.title)}*${only(e.modes)}: ${e.steps.map((s, i) => `(${i + 1}) ${t(s)}`).join(' ')}\n`;
		}
	}
	const x = sec.explorer;
	md += `- *Explorer, ${t(x.label)}:* ${t(x.sub)} ${t(x.what)}${x.says ? ' Its sentences: ' + Object.values(x.says).map(v => `“${t(v)}”`).join(' ') : ''}\n`;
	const line = typeof sec.in_tool === 'string' ? { default: sec.in_tool } : sec.in_tool;
	md += Object.entries(line).map(([m, v]) => `- *In the tool${m === 'default' ? '' : ` (${m})`}:* ${t(v)}\n`).join('');
	const qs = pre.questions.filter(q => q.section === sec.id);
	if (qs.length) md += `\n*Self-check questions:*\n\n` + qs.map(q => `${'1.'} ${t(q.prompt)} *(${q.modes.join(', ')})* Options: ${q.options.map((o, i) => (i === q.answer ? `**${t(o)}**` : t(o))).join(' / ')}. Why: ${t(q.why)}\n`).join('');
	md += '\n';
}
const bys = pre.before_you_start;
md += `#### ${t(bys.heading)}\n\n` + bys.blocks.map(b => b.rows ? `- *${t(b.title)}:* ${b.rows.map(r => `${r[0]}: ${t(r[1])}`).join('; ')}\n` : b.items.map(i => `- *${t(b.title)}:* ${t(i.text)}${only(i.modes)}${i.needs ? ` *(needs ${i.needs})*` : ''}\n`).join('')).join('');
md += `\n#### ${t(pre.check_yourself.heading)}\n\n- ${t(pre.check_yourself.intro)}\n- ${t(pre.check_yourself.closing.line)} Button: ${t(pre.check_yourself.closing.button)}\n\n`;
md += `### The owner's three questions (from data/prelab.json)\n\n` + pre.questions_for_the_reviewer.owner.map(q => `1. ${t(q)}\n`).join('') + '\n';

// the tool's own words: every string of data/tool.json except the _about notes and display settings
md += `### The tool's own text (data/tool.json, written during the build)\n\nA name in square brackets is filled in by the tool while it runs.\n\n`;
function walk(obj, path) {
	if (typeof obj === 'string') { md += `- \`${path}\`: ${t(obj).replace(/\[\[([A-Za-z0-9_]+)\]\]/g, '[$1]')}\n`; return; }
	if (Array.isArray(obj)) { obj.forEach((v, i) => walk(v, `${path}[${i}]`)); return; }
	if (obj && typeof obj === 'object') {
		if (typeof obj.text === 'string') { md += `- \`${path}\`: ${t(obj.text).replace(/\[\[([A-Za-z0-9_]+)\]\]/g, '[$1]')}${only(obj.modes)}\n`; return; }
		for (const [k, v] of Object.entries(obj)) if (!['_about', 'key', 'unit', 'needs', 'modes', 'sign', 'range', 'mark'].includes(k)) walk(v, path ? `${path}.${k}` : k);
	}
}
walk(tool, '');
md += `\n${END}\n`;

const file = join(ROOT, 'REVIEW.md');
const review = readFileSync(file, 'utf8');
const a = review.indexOf(START), b = review.indexOf(END);
const out = a >= 0 && b > a ? review.slice(0, a) + md + review.slice(b + END.length + 1) : review.trimEnd() + '\n\n' + md;
writeFileSync(file, out);
console.log(`REVIEW.md: text listing written (${(md.length / 1024).toFixed(1)} KB)`);
