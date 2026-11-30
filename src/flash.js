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

// Brightness over time for one flash (fast rise, short hold, fade) and for one glow (Reduce flashes on:
// a smooth rise and fall over one second, with no sudden change). t in seconds since the start.
export function flashLevel(t) {
	if (t < 0) return 0;
	if (t < 0.04) return t / 0.04;
	if (t < 0.12) return 1;
	if (t < 0.7) return 1 - (t - 0.12) / 0.58;
	return 0;
}
export function glowLevel(t) {
	if (t < 0 || t > 1) return 0;
	return 0.5 * Math.sin(Math.PI * t) * Math.sin(Math.PI * t);
}
export const FLASH_SECONDS = 0.7;
export const GLOW_SECONDS = 1;
