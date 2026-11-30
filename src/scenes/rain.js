// Stage 6: a rain collector in an open field, not to scale, with rain falling into it.

import * as THREE from 'three';
import { basicScene, label, disposeScene, rng } from './common.js';
import { esc } from '../format.js';

export function buildRain(ctx) {
	const { scene } = basicScene(0x5d6b7a);
	scene.fog = new THREE.Fog(0x5d6b7a, 14, 45);
	const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 100);
	camera.position.set(5.5, 3.6, 8);
	const seg = Math.max(8, ctx.settings.segments);

	const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: 0x55703f }));
	ground.rotation.x = -Math.PI / 2;
	scene.add(ground);
	const metal = new THREE.MeshLambertMaterial({ color: 0xb7bec6 });
	const dark = new THREE.MeshLambertMaterial({ color: 0x4a525c });
	const stand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.1), metal);
	stand.position.y = 1.2;
	scene.add(stand);
	for (const [x, z] of [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]]) {
		const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), dark);
		leg.position.set(x, 0.6, z);
		scene.add(leg);
	}
	for (const x of [-0.65, 0.65]) {
		const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.9, seg, 1, true), new THREE.MeshLambertMaterial({ color: 0xe9edf1, side: THREE.DoubleSide }));
		bucket.position.set(x, 1.7, 0);
		scene.add(bucket);
	}
	const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.0), metal);
	lid.position.set(0.65, 2.2, 0);
	lid.rotation.z = 0.0;
	scene.add(lid);
	const l = label(esc(ctx.tool.rain.collector), 'small');
	l.position.set(-0.65, 2.75, 0);
	scene.add(l);

	// rain: short streaks (static when the device asks for reduced motion)
	const r = rng(3), n = ctx.settings.rain;
	const pts = new Float32Array(n * 6);
	const drops = [];
	for (let i = 0; i < n; i++) drops.push([(r() - 0.5) * 16, r() * 9, (r() - 0.5) * 12]);
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
	const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.55 }));
	scene.add(rain);
	function update(dt) {
		drops.forEach((d, i) => {
			if (!ctx.reducedMotion) { d[1] -= dt * 7; if (d[1] < 0) d[1] += 9; }
			pts.set([d[0], d[1], d[2], d[0] + 0.02, d[1] + 0.35, d[2]], i * 6);
		});
		geo.attributes.position.needsUpdate = true;
	}
	update(0);
	return {
		scene, camera, update,
		orbit: { target: new THREE.Vector3(0, 1.4, 0), minDistance: 4, maxDistance: 20, maxPolarAngle: Math.PI * 0.48 },
		dispose() { disposeScene(scene); }
	};
}
