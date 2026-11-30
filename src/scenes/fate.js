// Stage 5: above the cloud tops, drifting downwind. Each shape is a molecule from the flash. The caller sets the
// clock; a molecule turns from NO to NO2 as the clock starts, and to nitric acid when the share that has
// become nitric acid (from the first-order clock in data/fate.json) passes its own random threshold.
// "Make it rain" brings the nitric acid down as nitrate.

import * as THREE from 'three';
import { basicScene, cumulonimbus, disposeScene, rng } from './common.js';

export const STATE_COLORS = { NO: 0x9b59b6, NO2: 0xc0662b, HNO3: 0x2fb5a8, NO3: 0x5fa8ff };
// Each state has its own shape as well as its own color, so color is never the only signal; the legend under the
// view shows the same shapes.
export const STATE_SHAPES = { NO: '●', NO2: '◆', HNO3: '■', NO3: '▼' };
const SIZE = 0.15;
const GEOMETRY = {
	NO: seg => new THREE.SphereGeometry(SIZE * 0.9, seg, Math.max(5, Math.round(seg * 0.7))),
	NO2: () => new THREE.OctahedronGeometry(SIZE * 1.15),
	HNO3: () => new THREE.BoxGeometry(SIZE * 1.45, SIZE * 1.45, SIZE * 1.45),
	NO3: seg => new THREE.ConeGeometry(SIZE, SIZE * 2, Math.max(6, seg)).rotateX(Math.PI)
};

export function buildFate(ctx) {
	const { scene } = basicScene(0x6f8fb3);
	scene.fog = new THREE.Fog(0x6f8fb3, 18, 60);
	const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 200);
	camera.position.set(0, 9, 14);
	const r = rng(23);

	const tops = new THREE.Group();
	for (let i = 0; i < ctx.settings.tops; i++) {
		const c = cumulonimbus({ ...ctx.settings, puffs: ctx.settings.puffs * 0.45 }, 6, 31 + i);   // background clouds: fewer puffs
		c.position.set(-24 + i * 9 + r() * 3, -6.2, -4 - r() * 6);
		tops.add(c);
	}
	scene.add(tops);

	const N = 90;
	const seg = ctx.settings.segments;
	const meshes = Object.fromEntries(Object.keys(STATE_COLORS).map(k => {
		const mesh = new THREE.InstancedMesh(GEOMETRY[k](seg), new THREE.MeshLambertMaterial({ color: STATE_COLORS[k] }), N);
		mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		scene.add(mesh);
		return [k, mesh];
	}));
	const M = [];
	for (let i = 0; i < N; i++) {
		M.push({ home: new THREE.Vector3((r() - 0.5) * 6, 1 + (r() - 0.5) * 2.4, (r() - 0.5) * 3), wobble: r() * 6.28, u: r(), state: 'NO', fall: 0 });
	}
	const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
	let drift = 0, raining = false;

	// t: hours on the clock; f: share that has become nitric acid (0 to 1)
	function setState(t, f, rain) {
		raining = rain;
		M.forEach(m => {
			if (rain && m.u < f) m.state = 'NO3';
			else if (m.u < f) m.state = 'HNO3';
			else m.state = t > 0 ? 'NO2' : 'NO';
			if (!rain) m.fall = 0;
		});
	}
	function counts() {
		const c = { NO: 0, NO2: 0, HNO3: 0, NO3: 0 };
		M.forEach(m => { c[m.state]++; });
		return c;
	}
	function update(dt, t) {
		if (!ctx.reducedMotion) drift += dt * 0.6;
		tops.position.x = -(drift % 9);
		M.forEach((m, i) => {
			pos.copy(m.home);
			if (!ctx.reducedMotion) { pos.x += Math.sin(t * 0.7 + m.wobble) * 0.15; pos.y += Math.cos(t * 0.9 + m.wobble) * 0.12; }
			if (m.state === 'NO3') { m.fall = Math.min(m.fall + dt * (ctx.reducedMotion ? 100 : 2.2), 9); pos.y -= m.fall; }
			m4.makeTranslation(pos.x, pos.y, pos.z);
			for (const [k, mesh] of Object.entries(meshes)) mesh.setMatrixAt(i, k === m.state ? m4 : hidden);
		});
		Object.values(meshes).forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; });
	}
	setState(0, 0, false);
	update(0, 0);
	return {
		scene, camera, setState, counts, update,
		orbit: { target: new THREE.Vector3(0, 0.5, 0), minDistance: 8, maxDistance: 30 },
		get raining() { return raining; },
		dispose() { Object.values(meshes).forEach(mesh => mesh.dispose()); disposeScene(scene); }
	};
}
