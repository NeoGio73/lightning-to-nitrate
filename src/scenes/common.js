// Pieces shared by the scenes: labels, clouds, the bolt and its flash, the particle box.
// Nothing here is a science value; sizes and colors are for drawing only.

import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { LightningStrike } from 'three-stdlib';

export const COLORS = { N: 0x3d7fe0, O: 0xe0473a, sea: 0x1d4f73, land: 0x5d7d4a, sand: 0xcab98a, cloud: 0xd9dee6, sky: 0x1b2633 };

export function label(html, cls = '') {
	const div = document.createElement('div');
	div.className = 'lbl3d ' + cls;
	div.innerHTML = html;
	const obj = new CSS2DObject(div);
	return obj;
}

// Remove every label element and free the geometry and materials of a scene
export function disposeScene(scene) {
	const labels = [];
	scene.traverse(o => {
		if (o.isCSS2DObject) labels.push(o);
		if (o.geometry) o.geometry.dispose();
		if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
	});
	labels.forEach(l => { l.element.remove(); if (l.parent) l.parent.remove(l); });
	if (scene.background && scene.background.isTexture) scene.background.dispose();
}

export function basicScene(background = COLORS.sky) {
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(background);
	const hemi = new THREE.HemisphereLight(0xc9d6e8, 0x2a3020, 1.2);
	const sun = new THREE.DirectionalLight(0xffffff, 1.4);
	sun.position.set(-6, 12, 8);
	scene.add(hemi, sun);
	return { scene, hemi, sun };
}

// A deterministic random sequence, so a scene looks the same each time it is built
export function rng(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6D2B79F5) >>> 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// A cumulonimbus: a broad dark base, a tower of puffs that narrows as it rises, and an anvil that spreads
// downwind (+x) at the top. height is the cloud's height in scene units. One sphere geometry is shared by all
// puffs; the tier sets how round it is and how many puffs there are.
export function cumulonimbus(settings, height = 6, seed = 7) {
	const g = new THREE.Group();
	const r = rng(seed);
	const seg = settings.segments;
	const geo = new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.7)));
	const white = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 1, metalness: 0, emissive: 0x10141a });
	const grey = new THREE.MeshStandardMaterial({ color: 0xa7b0bd, roughness: 1, metalness: 0 });
	const dark = new THREE.MeshStandardMaterial({ color: 0x59626f, roughness: 1, metalness: 0 });
	const puff = (mat, x, y, z, rad, flat = 1) => {
		const m = new THREE.Mesh(geo, mat);
		m.position.set(x, y, z);
		m.scale.set(rad, rad * flat, rad);
		g.add(m);
	};
	const base = Math.max(6, Math.round(14 * settings.puffs));
	for (let i = 0; i < base; i++) {                     // the base: wide, flat and dark
		const a = (i / base) * Math.PI * 2, d = 0.6 + r() * 1.3;
		puff(dark, Math.cos(a) * d, 0.35 + r() * 0.3, Math.sin(a) * d, 0.9 + r() * 0.5, 0.6);
	}
	const tower = Math.max(10, Math.round(30 * settings.puffs));
	for (let i = 0; i < tower; i++) {                    // the tower: narrower and whiter as it rises
		const f = i / tower, y = 0.8 + f * height * 0.68, spread = 1.5 - f * 0.55;
		puff(f < 0.18 ? grey : white, (r() - 0.5) * spread * 2, y, (r() - 0.5) * spread * 2, 0.75 + r() * 0.55 - f * 0.15);
	}
	const anvil = Math.max(6, Math.round(20 * settings.puffs));
	for (let i = 0; i < anvil; i++) {                    // the anvil: a flat shelf, stretched downwind
		const a = (i / anvil) * Math.PI * 2, d = 1.2 + r() * 2.4;
		puff(white, Math.cos(a) * d * 1.35 + 1.3, height * 0.84 + r() * 0.35, Math.sin(a) * d * 0.8, 0.8 + r() * 0.6, 0.38);
	}
	g.userData.materials = [white, grey, dark];
	return g;
}

// A few small fair-weather clouds over land and sea, for depth (how many depends on the tier)
export function distantClouds(settings, count, seed = 19, area = 22) {
	const g = new THREE.Group();
	if (!count) return g;
	const r = rng(seed);
	const geo = new THREE.SphereGeometry(1, settings.segments, Math.max(5, Math.round(settings.segments * 0.7)));
	const mat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 1 });
	for (let k = 0; k < count; k++) {
		const cx = (r() - 0.5) * area * 2, cz = -6 - r() * area, n = 3 + Math.floor(r() * 3);
		for (let i = 0; i < n; i++) {
			const m = new THREE.Mesh(geo, mat);
			const rad = 0.5 + r() * 0.5;
			m.scale.set(rad * 1.3, rad * 0.7, rad);
			m.position.set(cx + (r() - 0.5) * 1.6, 2.4 + r() * 0.5, cz + (r() - 0.5) * 0.8);
			g.add(m);
		}
	}
	return g;
}

// A vertical gradient as a texture: the sky behind a scene, or the fade of a rain shaft
export function gradientTexture(stops, alpha = false) {
	const c = document.createElement('canvas');
	c.width = 4; c.height = 256;
	const x = c.getContext('2d'), grad = x.createLinearGradient(0, 0, 0, 256);
	stops.forEach(([at, color]) => grad.addColorStop(at, color));
	x.fillStyle = grad;
	x.fillRect(0, 0, 4, 256);
	const t = new THREE.CanvasTexture(c);
	if (!alpha) t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

// Rain falling from the cloud base: a soft grey column that fades toward the ground
export function rainShaft(height, radius, segments) {
	const tex = gradientTexture([[0, 'rgba(150,160,175,0.55)'], [1, 'rgba(150,160,175,0)']], true);
	const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.25, height, Math.max(8, segments), 1, true),
		new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
	m.userData.texture = tex;
	return m;
}

// A soft round glow (a sprite), for the air lit around a bolt: local, never the whole view
export function glowSprite(color, size) {
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const x = c.getContext('2d'), grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
	grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
	x.fillStyle = grad;
	x.fillRect(0, 0, 64, 64);
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
	s.scale.set(size, size, 1);
	s.visible = false;
	return s;
}

// The bolt: a LightningStrike geometry (three-stdlib) built once per strike, drawn as a white core inside a
// blue glow. Its brightness follows an envelope with one rise and one fall, so each strike is one flash.
export function createBolt(scene) {
	const core = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
	const glow = new THREE.MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
	const group = new THREE.Group();
	scene.add(group);
	let meshes = [];
	function shape(from, to, radius, branchy) {
		meshes.forEach(m => { group.remove(m); m.geometry.dispose(); });
		const params = {
			sourceOffset: from.clone(), destOffset: to.clone(), radius0: radius, radius1: radius * 0.4, minRadius: radius * 0.12,
			maxIterations: 7, isEternal: true, isStatic: true, timeScale: 0.7, roughness: 0.85, straightness: 0.68,
			up0: new THREE.Vector3(0, 0, 1), up1: new THREE.Vector3(0, 0, 1),
			ramification: branchy ? 7 : 4, maxSubrayRecursion: branchy ? 3 : 2, recursionProbability: 0.6,
			subrayPeriod: 4, subrayDutyCycle: 1, radius0Factor: 0.5, radius1Factor: 0.2
		};
		const geo = new LightningStrike(params);
		const a = new THREE.Mesh(geo, core);
		const b = new THREE.Mesh(geo, glow);
		b.scale.set(1, 1, 1);
		meshes = [a, b];
		const wide = new THREE.Mesh(new LightningStrike({ ...params, radius0: radius * 3.5, radius1: radius * 1.6, minRadius: radius * 0.6 }), glow);
		meshes.push(wide);
		meshes.forEach(m => group.add(m));
	}
	return {
		group, shape,
		set(level) { core.opacity = Math.min(1, level); glow.opacity = Math.min(0.55, level * 0.55); group.visible = level > 0.002; },
		dispose() { meshes.forEach(m => m.geometry.dispose()); core.dispose(); glow.dispose(); }
	};
}

export { flashLevel, glowLevel, FLASH_SECONDS, GLOW_SECONDS } from '../flash.js';

// A box of air particles: atoms as spheres in one InstancedMesh, molecules as two spheres side by side.
// species: one of N2, O2, NO, N, O for each particle. setMix() changes as few particles as it can.
export function particleBox(settings, count, size = 6, seed = 11) {
	const r = rng(seed);
	const seg = Math.min(settings.segments, 12);                 // small spheres: more segments would not show
	const geo = new THREE.SphereGeometry(0.16, seg, Math.max(5, Math.round(seg * 0.7)));
	const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
	const mesh = new THREE.InstancedMesh(geo, mat, count * 2);
	mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
	const cN = new THREE.Color(COLORS.N), cO = new THREE.Color(COLORS.O);
	const half = size / 2 - 0.3;
	const P = [];
	for (let i = 0; i < count; i++) {
		P.push({
			species: i < count * 0.79 ? 'N2' : 'O2',
			pos: new THREE.Vector3((r() - 0.5) * 2 * half, (r() - 0.5) * 2 * half, (r() - 0.5) * 2 * half),
			vel: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
			axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
			spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
			order: r()
		});
	}
	const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size)), new THREE.LineBasicMaterial({ color: 0x9fb4cc }));
	const group = new THREE.Group();
	group.add(mesh, edges);
	const atoms = { N2: ['N', 'N'], O2: ['O', 'O'], NO: ['N', 'O'], N: ['N'], O: ['O'] };
	const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), off = new THREE.Vector3(), p = new THREE.Vector3();
	const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
	let speed = 1;
	function paint() {
		P.forEach((a, i) => {
			const at = atoms[a.species];
			mesh.setColorAt(2 * i, at[0] === 'N' ? cN : cO);
			mesh.setColorAt(2 * i + 1, (at[1] || at[0]) === 'N' ? cN : cO);
		});
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	}
	function place() {
		P.forEach((a, i) => {
			const at = atoms[a.species];
			if (at.length === 2) {
				off.copy(a.axis).multiplyScalar(0.15);
				m4.compose(p.copy(a.pos).add(off), q, one); mesh.setMatrixAt(2 * i, m4);
				m4.compose(p.copy(a.pos).sub(off), q, one); mesh.setMatrixAt(2 * i + 1, m4);
			} else {
				m4.compose(a.pos, q, one); mesh.setMatrixAt(2 * i, m4);
				mesh.setMatrixAt(2 * i + 1, hidden);
			}
		});
		mesh.instanceMatrix.needsUpdate = true;
	}
	// fractions: { N2, O2, NO, N, O } adding to 1. Largest-remainder rounding gives whole particles.
	function setMix(fractions) {
		const names = Object.keys(fractions);
		const raw = names.map(n => fractions[n] * count);
		const want = raw.map(Math.floor);
		let left = count - want.reduce((a, b) => a + b, 0);
		raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { want[i]++; left--; } });
		const target = Object.fromEntries(names.map((n, i) => [n, want[i]]));
		const have = {};
		P.forEach(a => { have[a.species] = (have[a.species] || 0) + 1; });
		const spare = [];
		for (const a of [...P].sort((x, y) => x.order - y.order)) {
			if ((have[a.species] || 0) > (target[a.species] || 0)) { have[a.species]--; spare.push(a); }
		}
		for (const n of names) {
			while ((have[n] || 0) < target[n] && spare.length) { spare.pop().species = n; have[n] = (have[n] || 0) + 1; }
		}
		paint();
		place();
		return target;
	}
	function update(dt) {
		const step = dt * speed;
		for (const a of P) {
			a.pos.addScaledVector(a.vel, step);
			for (const k of ['x', 'y', 'z']) {
				if (a.pos[k] > half) { a.pos[k] = half; a.vel[k] = -Math.abs(a.vel[k]); }
				if (a.pos[k] < -half) { a.pos[k] = -half; a.vel[k] = Math.abs(a.vel[k]); }
			}
			a.axis.applyAxisAngle(a.spin, step * 2).normalize();
		}
		place();
	}
	paint();
	place();
	return {
		group, setMix, update, count, size,
		setSpeed(s) { speed = s; },
		counts() { const c = {}; P.forEach(a => { c[a.species] = (c[a.species] || 0) + 1; }); return c; },
		dispose() { geo.dispose(); mat.dispose(); edges.geometry.dispose(); edges.material.dispose(); mesh.dispose(); }
	};
}
