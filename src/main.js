// The entry point. Without WebGL the tool shows a plain message and the link to the pre-game page, in the mode
// the link names; with WebGL it starts the tool (src/app.js). See section 5 of HANDOFF.md.

import './style.css';
import { config, tool, MODES } from './data.js';
import { hasWebGL } from './engine.js';
import { esc } from './format.js';

if (hasWebGL()) {
	import('./app.js');
} else {
	const q = new URLSearchParams(location.search).get('mode');
	const mode = MODES.includes(q) ? q : MODES[0];
	document.title = config.title;
	document.body.innerHTML = `<main class="nowebgl"><h1>${esc(config.title)}</h1><p>${esc(tool.start.no_webgl)}</p><p><a href="prelab/?mode=${mode}">${esc(tool.start.prelab_link)}</a></p></main>`;
}
