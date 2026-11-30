// The flash limit (HANDOFF.md, rule 8). Every flash in the tool asks this one gate first. A flash is allowed
// only if fewer than `max` flashes began in the second before it, so no one-second window ever holds more
// than `max`, at any graphics setting. With Reduce flashes on, the tool asks for a glow instead; glows are
// counted the same way, although a glow that fades in and out over a second is not a flash.

export function createFlashGate(max, now = () => performance.now()) {
	const times = [];                         // start times of recent flashes, ms
	const log = [];                           // every flash and glow shown, for the tests: { t, kind }
	return {
		max,
		log,
		// True if a flash may start now; it is then counted. False if it would break the limit.
		request(kind = 'flash') {
			const t = now();
			while (times.length && times[0] <= t - 1000) times.shift();
			if (times.length >= max) return false;
			times.push(t);
			log.push({ t, kind });
			if (log.length > 500) log.shift();
			return true;
		},
		// Milliseconds until the next flash would be allowed
		wait() {
			const t = now();
			while (times.length && times[0] <= t - 1000) times.shift();
			return times.length < max ? 0 : times[0] + 1000 - t;
		}
	};
}

// Most flashes found in any one-second window of a list of start times (ms)
export function mostInOneSecond(ts) {
	const s = [...ts].sort((a, b) => a - b);
	let most = 0;
	for (let i = 0, j = 0; i < s.length; i++) {
		while (s[i] - s[j] >= 1000) j++;
		most = Math.max(most, i - j + 1);
	}
	return most;
}
