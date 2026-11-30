// The completion code: certCode(prefix, secret, username, points, day).
//
// STAND-IN. HANDOFF.md (section 8) asks for src/code.js to be copied unchanged from the owner's earlier tool
// (star-to-black-hole), so that the instructor's private checker accepts the codes. This build could not
// read that repository, so this file keeps the same call and returns a code of the same kind: the prefix,
// the points, and eight characters made from a keyed hash (HMAC-SHA-256) of the prefix, the username, the
// points and the day. Replace this file with the earlier tool's src/code.js before features.code_registered
// is set to true in data/config.json. The caller awaits the result, so either a plain or an async certCode works.
//
// The username is used only here, in memory, and is never stored or sent.

const K = new Uint32Array([
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
	0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
	0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
	0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
	0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
	0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function sha256(bytes) {
	const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
	const len = bytes.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
	padded.set(bytes); padded[len] = 0x80;
	const view = new DataView(padded.buffer);
	view.setUint32(padded.length - 4, len * 8); view.setUint32(padded.length - 8, Math.floor(len / 0x20000000));
	const w = new Uint32Array(64);
	for (let off = 0; off < padded.length; off += 64) {
		for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
		for (let i = 16; i < 64; i++) {
			const a = w[i - 15], b = w[i - 2];
			const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
			const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
			w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
		}
		let [a, b, c, d, e, f, g, hh] = h;
		for (let i = 0; i < 64; i++) {
			const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
			const t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
			const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
			const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
			hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
		}
		h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
	}
	const out = new Uint8Array(32);
	const ov = new DataView(out.buffer);
	h.forEach((v, i) => ov.setUint32(i * 4, v));
	return out;
}

function hmac(key, msg) {
	let k = key.length > 64 ? sha256(key) : key;
	const block = new Uint8Array(64); block.set(k);
	const inner = new Uint8Array(64 + msg.length), outer = new Uint8Array(64 + 32);
	for (let i = 0; i < 64; i++) { inner[i] = block[i] ^ 0x36; outer[i] = block[i] ^ 0x5c; }
	inner.set(msg, 64);
	outer.set(sha256(inner), 64);
	return sha256(outer);
}

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';   // no 0, 1, I or O, which are easy to misread

// day: the date the code is made, as YYYY-MM-DD
export function certCode(prefix, secret, username, points, day) {
	const enc = new TextEncoder();
	const name = String(username).trim().toLowerCase();
	const mac = hmac(enc.encode(String(secret)), enc.encode([prefix, name, points, day].join('|')));
	let bits = 0, acc = 0, chars = '';
	for (let i = 0; chars.length < 8; i++) {
		acc = (acc << 8) | mac[i]; bits += 8;
		while (bits >= 5 && chars.length < 8) { chars += ALPHABET[(acc >>> (bits - 5)) & 31]; bits -= 5; }
		acc &= (1 << bits) - 1;
	}
	return `${prefix}${points}-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export const sha256Hex = s => Array.from(sha256(new TextEncoder().encode(s)), b => b.toString(16).padStart(2, '0')).join('');
