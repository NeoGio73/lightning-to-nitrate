#!/usr/bin/env node
// A small static server for trying the tool locally and for the browser tests. No dependencies.
//
//   node tools/serve.mjs            serves the repository at http://localhost:8080/
//   PORT=9000 node tools/serve.mjs
//
// The tests import startServer() and pass port 0 to get a free port.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
	'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
	'.png': 'image/png', '.map': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

export function startServer(port = 8080) {
	const server = createServer(async (req, res) => {
		try {
			let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
			let file = normalize(join(ROOT, path));
			if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
			if ((await stat(file)).isDirectory()) {
				if (!path.endsWith('/')) { res.writeHead(301, { Location: path + '/' }).end(); return; }
				file = join(file, 'index.html');
			}
			const body = await readFile(file);
			res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
			res.end(body);
		} catch (e) {
			res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
		}
	});
	return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { url } = await startServer(Number(process.env.PORT) || 8080);
	console.log(`Serving the tool at ${url}  (pre-game page: ${url}prelab/)`);
}
