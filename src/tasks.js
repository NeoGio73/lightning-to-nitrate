// The tasks of a stage: choice, find and order (the nonmajors mode uses no number tasks).
// Rule 6 of HANDOFF.md: a wrong answer gives the task's hint, if it has one, and another try; after three
// tries the explanation is shown and the student goes on. Nothing blocks completion.
// Options and items are shuffled each time a task is shown.

import { text } from './text.js';
import { esc, number } from './format.js';
import { readNumber, isRight } from './answer.js';

export const MAX_TRIES = 3;

function shuffle(list) {
	const a = list.map((v, i) => [v, i]);
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

function el(tag, attrs = {}, html) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
	if (html != null) e.innerHTML = html;
	return e;
}

// task: from data/stages.json. state: { tries, done, right } kept by the caller across visits.
// ctx: { controls, onDone(state), announce(text) }. Returns { el, destroy }.
export function renderTask(task, state, ctx) {
	const box = el('div', { class: 'task', 'data-task': task.id, 'data-type': task.type });
	const prompt = el('p', { class: 'prompt', id: 'prompt-' + task.id }, text(task.prompt));
	box.appendChild(prompt);
	const feedback = el('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
	const cleanup = [];

	function finish(right) {
		state.done = true;
		state.right = right;
		ctx.onDone(state);
	}
	const unitHTML = task.type === 'number' && task.answer.unit ? text(task.answer.unit, {}, false) : '';
	function explain(right) {
		const head = right ? '<b>Right.</b> ' : `<b>Here is the answer.</b> `;
		feedback.className = 'feedback ' + (right ? 'good' : 'shown');
		let html = `<p>${head}${task.why ? text(task.why) : ''}`;
		if (task.type === 'number') {
			const a = number(task.answer.value) + (unitHTML ? ' ' + unitHTML : '');
			html += (right ? '' : text(ctx.answerWords.the_answer, { a })) + `</p><p class="worked"><b>${esc(ctx.answerWords.worked)}.</b> ${text(task.worked)}`;
		}
		feedback.innerHTML = html + '</p>';
	}
	function wrong(extra = '') {
		state.tries++;
		if (state.tries >= MAX_TRIES) {
			explain(false);
			finish(false);
			return true;
		}
		const left = MAX_TRIES - state.tries;
		feedback.className = 'feedback bad';
		feedback.innerHTML = `<p><b>Not yet.</b> ${extra}${task.hint ? text(task.hint) + ' ' : ''}Try again: ${left} ${left === 1 ? 'try' : 'tries'} left before the answer is shown.</p>`;
		return false;
	}

	if (task.type === 'choice') {
		const list = el('div', { class: 'options', role: 'group', 'aria-labelledby': prompt.id });
		const buttons = [];
		for (const [opt, i] of shuffle(task.options)) {
			const b = el('button', { type: 'button', class: 'opt', 'data-i': String(i) }, text(opt, {}, false));
			b.addEventListener('click', () => {
				if (state.done) return;
				if (i === task.answer) {
					b.classList.add('right');
					b.setAttribute('aria-label', b.textContent + ' (right answer)');
					buttons.forEach(x => { x.disabled = x !== b; });
					explain(true);
					finish(true);
				} else {
					b.classList.add('wrong');
					b.disabled = true;
					b.setAttribute('aria-label', b.textContent + ' (not this one)');
					if (wrong()) {
						buttons.forEach(x => {
							x.disabled = true;
							if (Number(x.dataset.i) === task.answer) { x.classList.add('right'); x.disabled = false; x.setAttribute('aria-label', x.textContent + ' (right answer)'); }
						});
					} else {
						const next = buttons.find(x => !x.disabled);
						if (next) next.focus();
					}
				}
			});
			buttons.push(b);
			list.appendChild(b);
		}
		box.appendChild(list);
		if (state.done) {
			buttons.forEach(x => { x.disabled = Number(x.dataset.i) !== task.answer; if (!x.disabled) x.classList.add('right'); });
			explain(state.right);
		}
	} else if (task.type === 'order') {
		const ol = el('ol', { class: 'order', 'aria-labelledby': prompt.id });
		let items = shuffle(task.items);
		if (items.every(([, i], k) => i === k)) items.push(items.shift());   // never start in the right order
		const draw = (focusIndex, focusDir) => {
			ol.innerHTML = '';
			items.forEach(([item, i], k) => {
				const li = el('li', { 'data-i': String(i) });
				li.appendChild(el('span', { class: 'item' }, text(item, {}, false)));
				const up = el('button', { type: 'button', class: 'mv', 'aria-label': `Move up: ${li.textContent}` }, '↑');
				const down = el('button', { type: 'button', class: 'mv', 'aria-label': `Move down: ${li.textContent}` }, '↓');
				up.disabled = k === 0 || state.done;
				down.disabled = k === items.length - 1 || state.done;
				up.addEventListener('click', () => { [items[k - 1], items[k]] = [items[k], items[k - 1]]; draw(k - 1, 'up'); ctx.announce(`${li.textContent} moved to place ${k}.`); });
				down.addEventListener('click', () => { [items[k + 1], items[k]] = [items[k], items[k + 1]]; draw(k + 1, 'down'); ctx.announce(`${li.textContent} moved to place ${k + 2}.`); });
				li.append(up, down);
				ol.appendChild(li);
			});
			if (focusIndex != null) {
				const li = ol.children[focusIndex];
				const b = li.querySelectorAll('button')[focusDir === 'up' ? 0 : 1];
				(b && !b.disabled ? b : li.querySelector('button:not([disabled])') || check).focus();
			}
		};
		const check = el('button', { type: 'button', class: 'check' }, 'Check the order');
		check.addEventListener('click', () => {
			if (state.done) return;
			const right = items.every(([, i], k) => i === k);
			if (right) { explain(true); finish(true); check.disabled = true; draw(); return; }
			const inPlace = items.filter(([, i], k) => i === k).length;
			if (wrong(`${inPlace} of ${items.length} in the right place. `)) {
				items = task.items.map((v, i) => [v, i]);
				check.disabled = true;
				draw();
			}
		});
		if (state.done) items = task.items.map((v, i) => [v, i]);
		draw();
		box.append(ol, check);
		if (state.done) { check.disabled = true; explain(state.right); }
	} else if (task.type === 'find') {
		const c = ctx.controls[task.control];
		const target = ctx.value(task.target.key), tol = task.tolerance.value;
		const status = el('p', { class: 'findstatus', 'aria-live': 'polite' }, '');
		const check = el('button', { type: 'button', class: 'check' }, 'Check my setting');
		let heldSince = null, timer = null;
		const inside = () => Math.abs(c.value - target) <= tol;
		const succeed = () => {
			if (state.done) return;
			status.innerHTML = esc(ctx.words.find_held);
			explain(true);
			finish(true);
			check.disabled = true;
		};
		const watch = () => {
			if (state.done) return;
			clearTimeout(timer);
			if (inside()) {
				if (heldSince == null) heldSince = performance.now();
				status.innerHTML = esc(ctx.words.find_status);
				timer = setTimeout(() => { if (inside()) succeed(); }, Math.max(0, 1000 - (performance.now() - heldSince)));
			} else {
				heldSince = null;
				status.textContent = '';
			}
		};
		cleanup.push(c.subscribe(watch), () => clearTimeout(timer));
		check.addEventListener('click', () => {
			if (state.done) return;
			if (inside()) { succeed(); return; }
			if (wrong()) { check.disabled = true; status.textContent = ''; }
		});
		box.append(status, check);
		if (state.done) { check.disabled = true; explain(state.right); } else watch();
	} else if (task.type === 'number') {
		const w = ctx.answerWords, id = 'ans-' + task.id;
		const form = el('form', { class: 'numform', autocomplete: 'off', novalidate: '' });
		form.innerHTML = `<label for="${id}">${esc(w.label)}</label> <input id="${id}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-describedby="${id}-unit"> ` +
			`<span class="unit" id="${id}-unit">${unitHTML || '(' + esc(w.no_unit) + ')'}</span> <button type="submit" class="check">${esc(w.check)}</button>`;
		const input = form.querySelector('input'), button = form.querySelector('button');
		form.addEventListener('submit', e => {
			e.preventDefault();
			if (state.done) return;
			const r = readNumber(input.value, task.answer.unit);
			if (r.error) {
				feedback.className = 'feedback bad';
				feedback.innerHTML = `<p>${r.error === 'unit' ? text(w.wrong_unit, { unit: unitHTML }) : esc(w.unreadable)}</p>`;
				input.focus();
				return;
			}
			if (isRight(r.value, task.answer.value, task.tolerance_percent)) {
				explain(true); finish(true);
				input.disabled = button.disabled = true;
				return;
			}
			if (wrong()) { input.disabled = button.disabled = true; } else { input.select(); }
		});
		box.appendChild(form);
		if (state.done) { input.disabled = button.disabled = true; explain(state.right); }
	} else {
		box.appendChild(el('p', { class: 'note' }, esc(task.type)));
	}
	box.appendChild(feedback);
	return { el: box, destroy() { cleanup.forEach(f => f && f()); } };
}
