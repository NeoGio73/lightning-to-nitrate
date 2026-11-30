// Thunder (HANDOFF.md, level P3). Off by default: no sound is made, and no audio device is opened, until the
// student turns Sound on in the top bar. The thunder is made in the browser from filtered noise, so the tool loads
// no sound files and fetches nothing. Nothing depends on hearing it: every flash is also shown and announced in text.
// The timings come from data/tool.json (sound); they are display settings, not science values.

export function createSound(settings) {
	let ctx = null, master = null, noise = null, on = false;
	const log = [];                            // thunder started: { at, ic }, read by the tests; nothing is stored or sent

	function open() {
		if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
		const AC = window.AudioContext || window.webkitAudioContext;
		if (!AC) return null;
		ctx = new AC();
		master = ctx.createGain();
		master.gain.value = settings.volume;
		master.connect(ctx.destination);
		// a few seconds of brown noise, made once: the raw material of every rumble
		const n = Math.round(ctx.sampleRate * settings.seconds);
		noise = ctx.createBuffer(1, n, ctx.sampleRate);
		const d = noise.getChannelData(0);
		let last = 0;
		for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
		return ctx;
	}

	// One peal of thunder after a flash: a crack, then a rumble that rolls and fades. In-cloud thunder comes later
	// and softer, since the flash is further away.
	function thunder(ic) {
		if (!on) return false;
		const c = open();
		if (!c) return false;
		const t0 = c.currentTime + (ic ? settings.delay_ic : settings.delay_cg);
		const len = settings.seconds, strength = ic ? 0.55 : 1;
		const src = c.createBufferSource();
		src.buffer = noise;
		src.playbackRate.value = 0.8 + Math.random() * 0.3;
		const lp = c.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.setValueAtTime(ic ? 500 : 1400, t0);
		lp.frequency.exponentialRampToValueAtTime(110, t0 + len * 0.7);
		const g = c.createGain();
		g.gain.setValueAtTime(0.0001, t0);
		g.gain.exponentialRampToValueAtTime(strength, t0 + (ic ? 0.35 : 0.06));
		for (let k = 1; k <= 3; k++) {          // the rumble rolls: a few swells as sound arrives from further along the channel
			const at = t0 + k * len / 5 + Math.random() * 0.2;
			g.gain.exponentialRampToValueAtTime(strength * (0.35 + 0.25 * Math.random()), at);
		}
		g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
		src.connect(lp).connect(g).connect(master);
		src.start(t0);
		src.stop(t0 + len + 0.05);
		log.push({ at: performance.now(), ic: Boolean(ic) });
		return true;
	}

	return {
		log,
		get on() { return on; },
		get available() { return Boolean(window.AudioContext || window.webkitAudioContext); },
		setOn(v) {                             // called from a press of the Sound switch, which browsers require
			on = Boolean(v);
			if (on) open();
			else if (ctx && ctx.state === 'running') ctx.suspend();
		},
		thunder
	};
}
