// The model's slow part, freezeOut, runs here so that the page never stalls (HANDOFF.md, section 4).
// The page sends the three data files once, then asks for one cooling rate at a time.

import { createModel, ATM } from './model.js';

let model = null;

self.onmessage = e => {
	const m = e.data;
	if (m.type === 'init') {
		model = createModel(m.data);
		return;
	}
	if (m.type === 'freezeOut') {
		try {
			const out = model.freezeOut(m.scale, m.sampleTimes);
			// The particles in the 3D view also need the other four species along the same path. freezeOut
			// returns only NO, so the same integration is repeated here with the model's own functions.
			const { temperature, t0, t1 } = model.coolingCurve(m.scale);
			const start = model.toAmounts(model.equilibrium(temperature(t0)));
			out.mix = model.integrate(temperature, t0, t1, start, ATM, 2e-5, m.sampleTimes).samples.map(([, n]) => model.toFractions(n));
			self.postMessage({ type: 'freezeOut', id: m.id, scale: m.scale, result: out });
		} catch (err) {
			self.postMessage({ type: 'error', id: m.id, scale: m.scale, message: String(err && err.message || err) });
		}
	}
};
