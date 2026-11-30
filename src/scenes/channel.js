// Stages 2 and 3: a box of air from inside the channel, seen up close. The mix of particles is set by the
// caller from the model. The box carries a scale bar: its width is the space the particles take up at the
// current temperature and 1 atm, from the ideal gas law with the constants in data/constants.json.

import * as THREE from 'three';
import { basicScene, particleBox, label, disposeScene } from './common.js';

// Background tint for a temperature: dark at room temperature, warmer as the air heats (drawing only)
function tint(T) {
	const f = Math.max(0, Math.min(1, (T - 300) / 5700));
	return new THREE.Color().setRGB(0.07 + 0.32 * f, 0.09 + 0.11 * f, 0.13 - 0.05 * f);
}

const NICE = [1, 2, 5];
export function niceLength(maxNm) {           // the longest 1, 2 or 5 times a power of ten that fits
	let best = 1;
	for (let e = -1; e <= 4; e++) for (const m of NICE) { const v = m * 10 ** e; if (v <= maxNm) best = v; }
	return best;
}

export function buildParcel(ctx) {
	const { scene } = basicScene(0x121821);
	const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 100);
	camera.position.set(7.5, 5.2, 12.5);
	const box = particleBox(ctx.settings, ctx.tool.channel.particles, 6);
	scene.add(box.group);

	// scale bar along the front bottom edge
	const barMat = new THREE.LineBasicMaterial({ color: 0xffffff });
	const barGeo = new THREE.BufferGeometry();
	barGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(18).fill(0), 3));
	const bar = new THREE.LineSegments(barGeo, barMat);
	scene.add(bar);
	const barLabel = label('', 'scalebar');
	scene.add(barLabel);
	const glow = new THREE.PointLight(0xffb070, 0, 20, 1.5);
	glow.position.set(0, 0, 4);
	scene.add(glow);

	const { avogadro, gas_constant, atmosphere } = ctx.constants;
	let side = 0, barNm = 0;
	function setTemperature(T) {
		const V = box.count * gas_constant.value * T / (avogadro.value * atmosphere.value);   // m^3
		side = Math.cbrt(V) * 1e9;                                                            // nm
		barNm = niceLength(side * 0.6);
		const len = barNm / side * box.size, x0 = -box.size / 2, y = -box.size / 2 - 0.35, z = box.size / 2;
		const p = barGeo.attributes.position;
		const pts = [[x0, y, z], [x0 + len, y, z], [x0, y - 0.15, z], [x0, y + 0.15, z], [x0 + len, y - 0.15, z], [x0 + len, y + 0.15, z]];
		pts.forEach((v, i) => p.setXYZ(i, v[0], v[1], v[2]));
		p.needsUpdate = true;
		barLabel.position.set(x0 + len / 2, y - 0.45, z);
		barLabel.element.textContent = Number(barNm.toPrecision(3)).toLocaleString('en-US') + ' nm';
		scene.background = tint(T);
		glow.intensity = Math.max(0, (T - 1500) / 4500) * 40;
		box.setSpeed(ctx.reducedMotion ? 0 : 0.9 * Math.sqrt(T / 300));   // still when the device asks for reduced motion
	}

	return {
		scene, camera, box, setTemperature,
		get side() { return side; },
		get barNm() { return barNm; },
		orbit: { target: new THREE.Vector3(0, -0.3, 0), minDistance: 7, maxDistance: 22 },
		update(dt) { box.update(dt); },
		dispose() { box.dispose(); disposeScene(scene); }
	};
}
