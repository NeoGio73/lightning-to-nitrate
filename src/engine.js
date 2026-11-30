// The 3D view: one WebGL renderer, a layer of HTML labels, the drag-to-look controls, the render loop,
// the three graphics tiers and the measured check that picks one on the start screen (HANDOFF.md, rule 10).
//
// The tiers change only how things are drawn: pixel density, smoothing of edges, how round the spheres are,
// how many puffs make a cloud. Text, numbers, plots and tasks are the same in every tier, and so is the number
// of particles, because the scale bar of stage 2 depends on it.

import * as THREE from 'three';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Tuned with tools/bench-tiers.mjs (see REVIEW.md): each step down roughly halves the cost of a frame.
// pixelRatio caps the device's own; maxFps 30 on low halves the work again on a Chromebook or a phone.
export const TIERS = {
	high: { label: 'High', pixelRatio: 2, antialias: true, segments: 18, puffs: 1, distant: 7, rain: 260, tops: 5, maxFps: 60 },
	medium: { label: 'Medium', pixelRatio: 1.25, antialias: true, segments: 12, puffs: 0.7, distant: 4, rain: 180, tops: 4, maxFps: 60 },
	low: { label: 'Low', pixelRatio: 0.8, antialias: false, segments: 7, puffs: 0.45, distant: 0, rain: 90, tops: 3, maxFps: 30 }
};
export const TIER_NAMES = Object.keys(TIERS);

export function hasWebGL() {
	try {
		const c = document.createElement('canvas');
		return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
	} catch (e) {
		return false;
	}
}

const reducedMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

export function createEngine(container) {
	let tier = 'medium', renderer = null, current = null, controls = null, running = false, last = 0, clock = 0, renders = 0;
	const frameHooks = [];
	const labels = new CSS2DRenderer();
	labels.domElement.className = 'labels';
	labels.domElement.setAttribute('aria-hidden', 'true');
	container.appendChild(labels.domElement);

	function makeRenderer() {
		const t = TIERS[tier];
		if (renderer) {
			renderer.domElement.remove();
			renderer.dispose();
		}
		renderer = new THREE.WebGLRenderer({ antialias: t.antialias, powerPreference: 'default' });
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixelRatio));
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.domElement.className = 'gl';
		renderer.domElement.setAttribute('aria-hidden', 'true');
		container.insertBefore(renderer.domElement, labels.domElement);
		resize();
		if (current) attachControls(current);
	}

	function size() {
		const r = container.getBoundingClientRect();
		return { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
	}

	function resize() {
		const { w, h } = size();
		if (renderer) renderer.setSize(w, h, false);
		labels.setSize(w, h);
		if (current && current.camera) {
			current.camera.aspect = w / h;
			current.camera.updateProjectionMatrix();
			if (current.resize) current.resize(w, h);
		}
	}

	function attachControls(s) {
		if (controls) controls.dispose();
		controls = null;
		if (!s.orbit) return;
		controls = new OrbitControls(s.camera, renderer.domElement);
		controls.enablePan = false;
		controls.enableDamping = !reducedMotion;                        // no coasting after a drag when the device asks for less motion
		controls.dampingFactor = 0.08;
		Object.assign(controls, s.orbit);
		if (s.orbit.target) controls.target.copy(s.orbit.target);
		controls.update();
	}

	function setScene(s) {
		if (current && current.dispose) current.dispose();
		current = s;
		if (!s) return;
		resize();
		attachControls(s);
	}

	function frame(now) {
		if (!running) return;
		requestAnimationFrame(frame);
		if (now - last < 1000 / TIERS[tier].maxFps - 4) return;          // the low tier draws at most 30 frames a second
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		clock += dt;
		for (const f of frameHooks) f(now);
		if (!current) return;
		if (current.update) current.update(dt, clock, now);
		if (controls) controls.update();
		renderer.render(current.scene, current.camera);
		labels.render(current.scene, current.camera);
		renders++;
	}

	function start() {
		if (running) return;
		running = true;
		last = performance.now();
		requestAnimationFrame(frame);
	}

	// Draw the current scene at the high tier for a moment and pick the tier the device can keep up with.
	function measure(ms = 1400) {
		const keep = tier;
		tier = 'high';
		makeRenderer();
		return new Promise(resolve => {
			const deltas = [];
			let prev = 0;
			const t0 = performance.now();
			const hook = now => {
				if (prev && now - t0 > 300) deltas.push(now - prev);
				prev = now;
				if (now - t0 > ms) {
					frameHooks.splice(frameHooks.indexOf(hook), 1);
					deltas.sort((a, b) => a - b);
					const median = deltas.length ? deltas[Math.floor(deltas.length / 2)] : 1000;
					const chosen = median <= 22 ? 'high' : median <= 40 ? 'medium' : 'low';
					tier = keep;
					resolve({ tier: chosen, median, frames: deltas.length });
				}
			};
			frameHooks.push(hook);
			start();
		});
	}

	function setTier(t) {                      // the caller rebuilds the current scene for the new tier
		if (!TIERS[t]) return;
		tier = t;
		makeRenderer();
	}

	window.addEventListener('resize', resize);
	if (window.ResizeObserver) new ResizeObserver(resize).observe(container);
	makeRenderer();

	return {
		get tier() { return tier; },
		get settings() { return TIERS[tier]; },
		get renderer() { return renderer; },
		get scene() { return current; },
		get renders() { return renders; },               // frames drawn so far, for tools/bench-tiers.mjs and the tests
		setTier, setScene, start, measure, resize,
		stop() { running = false; },
		project(v) {                               // a point in the current scene to pixels in the view
			const { w, h } = size();
			const p = v.clone().project(current.camera);
			return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h };
		}
	};
}
