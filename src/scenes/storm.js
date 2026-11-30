// Stage 1, the storm: Florida seen from the south-east, not to scale. Two sea breezes move inland from the two
// coasts and meet; a thundercloud grows where they meet and its charge regions appear. The student triggers
// a cloud-to-ground flash or an in-cloud flash. Every flash asks the flash gate first (src/flash.js); with
// Reduce flashes on, each flash becomes a glow that fades in and out over one second.
// The same scene, calm, serves stage 4 (with the heated column of air) and the summary.

import * as THREE from 'three';
import { basicScene, cumulonimbus, createBolt, flashLevel, glowLevel, FLASH_SECONDS, GLOW_SECONDS, label, disposeScene, COLORS, rng } from './common.js';
import { esc } from '../format.js';

// A rough outline of Florida (longitude, latitude), for drawing only
const OUTLINE = [
	[-87.6, 31.0], [-85.0, 31.0], [-84.9, 30.7], [-82.2, 30.6], [-81.5, 30.7], [-81.3, 29.8], [-80.6, 28.5], [-80.5, 27.8],
	[-80.0, 26.8], [-80.1, 25.6], [-80.4, 25.2], [-81.1, 25.15], [-81.7, 25.9], [-82.1, 26.6], [-82.65, 27.5], [-82.8, 28.2],
	[-82.7, 28.9], [-83.4, 29.6], [-84.0, 30.05], [-84.6, 29.95], [-85.4, 29.75], [-86.4, 30.4], [-87.4, 30.35]
];
const LON0 = -82, LAT0 = 28, SX = 2, SZ = 2.27;
const toXZ = ([lon, lat]) => [(lon - LON0) * SX, -(lat - LAT0) * SZ];

export function buildStorm(ctx, variant = 'storm') {
	const words = ctx.tool.storm, settings = ctx.settings;
	const { scene } = basicScene(0x24344a);
	scene.fog = new THREE.Fog(0x24344a, 30, 70);
	const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 200);
	const far = variant !== 'storm';
	camera.position.set(far ? 15 : 11, far ? 19 : 15, far ? 21 : 17);

	// sea and land
	const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ color: COLORS.sea }));
	sea.rotation.x = -Math.PI / 2;
	scene.add(sea);
	const shape = new THREE.Shape(OUTLINE.map(p => { const [x, z] = toXZ(p); return new THREE.Vector2(x, -z); }));
	const land = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: COLORS.land }));
	land.rotation.x = -Math.PI / 2;
	scene.add(land);
	const placeLabel = (html, x, y, z, cls) => { const l = label(html, cls); l.position.set(x, y, z); scene.add(l); return l; };
	const named = variant !== 'start';
	if (named) {
		placeLabel(esc(words.places.florida), -8, 0.6, -6.4, 'place');
		placeLabel(esc(words.places.gulf), -9, 0.2, 2, 'place sea');
		placeLabel(esc(words.places.atlantic), 8.5, 0.2, -3, 'place sea');
	}

	// where the breezes meet: the middle of the peninsula at the latitude of the storm
	const westX = toXZ([-82.7, LAT0])[0], eastX = toXZ([-80.6, LAT0])[0], meetX = (westX + eastX) / 2;
	const cloudPos = new THREE.Vector3(meetX, 0.3, 0);

	// sea breezes: two rows of arrows
	const breezes = new THREE.Group();
	const arrowGeo = new THREE.ConeGeometry(0.16, 0.5, Math.max(6, settings.segments));
	const arrowMat = new THREE.MeshLambertMaterial({ color: 0xf2f5fa });
	const rows = [];
	for (const dir of [1, -1]) {
		const row = new THREE.Group();
		for (let i = 0; i < 7; i++) {
			const a = new THREE.Mesh(arrowGeo, arrowMat);
			a.rotation.z = -dir * Math.PI / 2;
			a.position.set(0, 0.6, -3 + i);
			row.add(a);
		}
		row.userData = { from: dir > 0 ? westX - 0.3 : eastX + 0.3, to: meetX - dir * 0.35 };
		row.position.x = row.userData.from;
		rows.push(row);
		breezes.add(row);
	}
	const breezeLabels = [placeLabel(esc(words.breeze) + ' →', westX - 1.6, 1.0, 3.6, 'small'), placeLabel('← ' + esc(words.breeze), eastX + 1.6, 1.0, 3.6, 'small')];
	const meetLabel = placeLabel(esc(words.breezes_meet), meetX, 0.6, 5.2, 'small');
	meetLabel.visible = false;
	if (variant === 'storm') scene.add(breezes);
	else breezeLabels.forEach(l => { l.visible = false; });

	// the thundercloud and its charges
	const cloud = cumulonimbus(settings, 6.2, 5);
	cloud.position.copy(cloudPos);
	scene.add(cloud);
	const charges = new THREE.Group();
	for (const c of words.charges) {
		const l = label(`<b>${esc(c.sign)}</b> ${esc(c.label)}`, 'charge' + (c.sign === '+' ? ' pos' : ' neg'));
		l.position.set(meetX + 4.6, 0.3 + c.height * 6.2, 1.2);
		l.center.set(0, 0.5);
		charges.add(l);
	}
	const cloudLabel = placeLabel(esc(words.cloud), meetX - 2.6, 6.9, 0.5, 'small');
	cloudLabel.visible = named;
	scene.add(charges);

	// light from the flash: a local light near the bolt, nothing for the whole scene
	const glowLight = new THREE.PointLight(0xbcd0ff, 0, 11, 1.6);
	scene.add(glowLight);
	const bolt = createBolt(scene);

	// stage 4: the column of air the channel heated, drawn steady (it is not a flash)
	let column = null;
	if (variant === 'perflash') {
		bolt.shape(new THREE.Vector3(meetX + 0.3, 1.4, 0.2), new THREE.Vector3(meetX + 0.9, 0.3, 0.6), 0.05, false);
		bolt.set(0.35);
		column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, Math.max(8, settings.segments), 1, true),
			new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.25, depthWrite: false }));
		column.position.set(meetX + 0.6, 0.9, 0.4);
		scene.add(column);
	}

	// the intro: breezes meet, then the cloud grows and charges appear (shown at once with reduced motion)
	const INTRO = variant === 'storm' && !ctx.reducedMotion ? 7 : 0;
	let t0 = null, introDone = false;
	function intro(t) {
		const s = INTRO ? Math.min(1, t / INTRO) : 1;
		const move = Math.min(1, s / 0.6), grow = Math.max(0, Math.min(1, (s - 0.45) / 0.45));
		rows.forEach(r => { r.position.x = r.userData.from + (r.userData.to - r.userData.from) * move; });
		meetLabel.visible = move >= 1 && variant === 'storm';
		const g = variant === 'storm' ? 0.15 + 0.85 * grow : 1;
		cloud.scale.set(g, g, g);
		const show = grow >= 1 || variant !== 'storm';
		charges.visible = show && variant === 'storm';
		cloudLabel.visible = show && named;
		if (s >= 1) introDone = true;
	}

	// flashes
	let flash = null;                           // { start, kind: 'flash' | 'glow', ic }
	const rand = rng(Date.now() % 100000);
	function strike(ic) {
		if (!introDone || variant !== 'storm') return 'wait';
		const now = performance.now();
		if (flash && (now - flash.start) / 1000 < (flash.kind === 'glow' ? GLOW_SECONDS : FLASH_SECONDS)) return 'busy';
		const kind = ctx.reduceFlashes() ? 'glow' : 'flash';
		if (!ctx.gate.request(kind)) return 'limit';
		if (ic) bolt.shape(new THREE.Vector3(meetX - 1.8, 3.1 + rand(), 0.3), new THREE.Vector3(meetX + 2.2, 4.4 + rand() * 0.6, 0.8), 0.05, true);
		else bolt.shape(new THREE.Vector3(meetX + (rand() - 0.5) * 1.2, 1.6, 0.6), new THREE.Vector3(meetX + (rand() - 0.5) * 3, 0.27, 0.6 + (rand() - 0.5) * 1.5), 0.06, true);
		glowLight.position.set(meetX, ic ? 3.8 : 1.4, 1.2);
		flash = { start: now, kind, ic };
		return kind;
	}

	function update(dt, t, now) {
		if (t0 == null) t0 = t;
		if (!introDone) intro(t - t0);
		if (column) column.material.opacity = 0.22;
		if (flash) {
			const s = (now - flash.start) / 1000;
			const level = flash.kind === 'glow' ? glowLevel(s) : flashLevel(s);
			bolt.set(level);
			glowLight.intensity = level * (flash.ic ? 90 : 60);
			if (s > (flash.kind === 'glow' ? GLOW_SECONDS : FLASH_SECONDS)) { flash = null; bolt.set(0); glowLight.intensity = 0; }
		}
	}
	intro(0);
	if (!INTRO) intro(INTRO || 1);

	return {
		scene, camera, update, strike,
		orbit: { target: new THREE.Vector3(meetX - 1, 2.2, 0), minDistance: 8, maxDistance: 40, maxPolarAngle: Math.PI * 0.47 },
		get ready() { return introDone; },
		dispose() { bolt.dispose(); disposeScene(scene); }
	};
}
