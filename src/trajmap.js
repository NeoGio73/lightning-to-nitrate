// Maps of real HYSPLIT trajectories (data/trajectories/summary.json) for stages 5 and 6. Pure functions:
// they take paths and return SVG, positions and answers, so test/trajectories.mjs can check them without
// the tool. The tool calls them only when features.trajectories is true; it never runs a trajectory itself.

import { esc, plain } from './format.js';
import { OUTLINE } from './outline.js';

const W = 560, H = 380, PAD = 34;
const DASH = ['', '9 5', '3 4', '12 4 3 4', '2 6'];         // each path has its own line pattern as well as its color
const COLORS = ['#7d3c98', '#1f5fa8', '#b9770e', '#2c6b3a', '#9b2a1c'];

const deg = (v, pos, neg) => plain(Math.abs(Number(v.toFixed(2))), 2) + '°' + (v >= 0 ? pos : neg);
export const latText = v => deg(v, 'N', 'S');
export const lonText = v => deg(v, 'E', 'W');

// Where the air on a path is after `age` hours (negative for backward paths), by linear interpolation
export function positionAt(path, age) {
	const pts = path.points;
	const sign = path.direction === 'backward' ? -1 : 1;
	const a = sign * age;
	if (a <= 0) return { ...pts[0], inside: true };
	for (let i = 1; i < pts.length; i++) {
		const a0 = sign * pts[i - 1].age_h, a1 = sign * pts[i].age_h;
		if (a <= a1) {
			const f = (a - a0) / (a1 - a0);
			const mix = k => pts[i - 1][k] + f * (pts[i][k] - pts[i - 1][k]);
			return { age_h: age, lat: mix('lat'), lon: mix('lon'), height_m: mix('height_m'), inside: true };
		}
	}
	return { ...pts[pts.length - 1], inside: false };
}

export const duration = paths => Math.max(0, ...paths.map(p => Math.abs(p.points[p.points.length - 1].age_h)));

// Does any path pass through a tile where lightning was counted? Each segment is sampled finely.
export function crossesLightning(paths, tiles, size) {
	const lit = tiles.filter(t => t.strikes > 0);
	const inTile = (lat, lon) => lit.some(t => Math.abs(lat - t.lat) <= size / 2 && Math.abs(lon - t.lon) <= size / 2);
	for (const p of paths) {
		for (let i = 0; i < p.points.length; i++) {
			const a = p.points[i], b = p.points[i + 1] || a;
			for (let k = 0; k <= 10; k++) {
				const f = k / 10;
				if (inTile(a.lat + f * (b.lat - a.lat), a.lon + f * (b.lon - a.lon))) return true;
			}
		}
	}
	return false;
}

// The map. opts: { paths, age (h, for the markers; omit for none), tiles, tileSize, site: {lat, lon, label},
// title, pathLabel(i, path) -> HTML for the legend }. Returns { svg, legend } (legend is HTML, one entry per path).
export function trajMap(opts) {
	const lats = [], lons = [];
	opts.paths.forEach(p => p.points.forEach(q => { lats.push(q.lat); lons.push(q.lon); }));
	(opts.tiles || []).forEach(t => { lats.push(t.lat); lons.push(t.lon); });
	if (opts.site) { lats.push(opts.site.lat); lons.push(opts.site.lon); }
	let la0 = Math.min(...lats) - 0.5, la1 = Math.max(...lats) + 0.5, lo0 = Math.min(...lons) - 0.5, lo1 = Math.max(...lons) + 0.5;
	const k = Math.cos((la0 + la1) / 2 * Math.PI / 180);
	const scale = Math.min((W - 2 * PAD) / ((lo1 - lo0) * k), (H - 2 * PAD) / (la1 - la0));
	const x = lon => PAD + (lon - lo0) * k * scale, y = lat => H - PAD - (lat - la0) * scale;
	let g = `<rect x="0" y="0" width="${W}" height="${H}" fill="#dbe8f3"/>`;
	g += `<path d="${OUTLINE.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('')}Z" fill="#cfdcbf" stroke="#5d7d4a"/>`;
	const step = (la1 - la0) > 8 ? 2 : 1;
	for (let v = Math.ceil(la0); v <= la1; v += step) g += `<line x1="${PAD}" x2="${W - 6}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#9fb0c2" stroke-width=".6"/><text x="4" y="${(y(v) + 4).toFixed(1)}">${latText(v)}</text>`;
	for (let v = Math.ceil(lo0); v <= lo1; v += step) g += `<line y1="6" y2="${H - PAD}" x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" stroke="#9fb0c2" stroke-width=".6"/><text x="${x(v).toFixed(1)}" y="${H - 18}" text-anchor="middle">${lonText(v)}</text>`;
	if (opts.tiles && opts.tiles.length) {
		const most = Math.max(...opts.tiles.map(t => t.strikes));
		const s = opts.tileSize * k * scale, sy = opts.tileSize * scale;
		for (const t of opts.tiles) {
			if (!(t.strikes > 0)) continue;
			const f = Math.log(1 + t.strikes) / Math.log(1 + most);
			g += `<rect x="${(x(t.lon) - s / 2).toFixed(1)}" y="${(y(t.lat) - sy / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${sy.toFixed(1)}" fill="#ffd95a" fill-opacity="${(0.25 + 0.75 * f).toFixed(2)}" stroke="#6b5200" stroke-width=".5"/>`;
		}
	}
	opts.paths.forEach((p, i) => {
		const d = p.points.map((q, j) => (j ? 'L' : 'M') + x(q.lon).toFixed(1) + ' ' + y(q.lat).toFixed(1)).join('');
		g += `<path d="${d}" fill="none" stroke="${COLORS[i % 5]}" stroke-width="2.6"${DASH[i % 5] ? ` stroke-dasharray="${DASH[i % 5]}"` : ''} data-path="${i}"/>`;
		const s0 = p.points[0];
		g += `<circle cx="${x(s0.lon).toFixed(1)}" cy="${y(s0.lat).toFixed(1)}" r="4" fill="#fff" stroke="#1a1d22" stroke-width="1.5"/>`;
		if (opts.age != null) {
			const q = positionAt(p, opts.age);
			g += `<g data-marker="${i}"><circle cx="${x(q.lon).toFixed(1)}" cy="${y(q.lat).toFixed(1)}" r="6.5" fill="${COLORS[i % 5]}" stroke="#fff" stroke-width="2"/><text x="${(x(q.lon) + 9).toFixed(1)}" y="${(y(q.lat) - 8).toFixed(1)}" class="mk">${i + 1}</text></g>`;
		}
	});
	if (opts.site) g += `<path d="M${x(opts.site.lon) - 7} ${y(opts.site.lat) - 7}l14 14m0 -14l-14 14" stroke="#1a1d22" stroke-width="3"/><text x="${(x(opts.site.lon) + 10).toFixed(1)}" y="${(y(opts.site.lat) + 4).toFixed(1)}" class="mk">${esc(opts.site.label || '')}</text>`;
	const svg = `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || '')}" focusable="false">${g}</svg>`;
	const legend = `<ul class="legend">${opts.paths.map((p, i) => `<li><svg width="34" height="12" aria-hidden="true" focusable="false"><line x1="1" x2="33" y1="6" y2="6" stroke="${COLORS[i % 5]}" stroke-width="2.6"${DASH[i % 5] ? ` stroke-dasharray="${DASH[i % 5]}"` : ''}/></svg>${opts.pathLabel ? opts.pathLabel(i, p) : ''}</li>`).join('')}</ul>`;
	return { svg, legend };
}
