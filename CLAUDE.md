# CLAUDE.md — Lightning to Nitrate

Read this at the start of every session, before changing any code.

## Where the rules live

- `HANDOFF.md`, section 2: the rules that hold throughout (no science in `src/`, units on every number, the flash limit, no student data, accessibility, the Git rule). Follow them; this file does not repeat them.
- `README.md`: build, serve and test commands.
- `REVIEW.md`: open questions for the owner. Add anything you decide or leave unverified there.

## three.js: check before you code

Your training data may be older than the three.js this repository uses, and three.js renames and removes APIs often. Do not write three.js code from memory alone.

1. **Find the pinned version.** It is in `package.json` (`"three": "0.187.0"`, which is r187, as of 30 November 2026). Code must work with that version, not with whatever version you remember.
2. **Find the latest release.** Check https://github.com/mrdoob/three.js/releases. If it is newer than the pinned version, tell the owner, but do not upgrade unless asked (see below).
3. **Read the current docs.** https://threejs.org/docs/llms.txt is the official guide written for AI models; https://threejs.org/docs/llms-full.txt has the full API. For anything that changed between versions, read the matching entries in https://github.com/mrdoob/three.js/wiki/Migration-Guide.
4. **When unsure, read the installed source.** `node_modules/three/src/` and `node_modules/three/examples/jsm/` are the version that actually ships. Check a class or method there before using it.
5. **Watch the console.** three.js prints a warning when code uses something deprecated or removed. After any change to three.js code, run the tool (`npm run build`, then `node test/tool.mjs`, or open it in a browser) and make sure the console has no three.js warnings at any graphics tier.

### How this tool uses three.js

- `WebGLRenderer` (in `src/engine.js`), with `CSS2DRenderer` for labels and `OrbitControls`, imported from `three/examples/jsm/...` (the same files as `three/addons/...`). Stay on WebGLRenderer; do not switch to `WebGPURenderer` or TSL unless the owner asks, because that is a different renderer, material system and shader language.
- **The lightning bolt is not from three.js.** `LightningStrike` comes from the third-party package `three-stdlib` (built in `src/scenes/common.js`, used by the storm in `src/scenes/storm.js`); three.js itself no longer ships it. `three-stdlib` promises only "three 0.128 or newer", so after any three.js upgrade, check stage 1 (the storm) and the flash test (`node test/flash.mjs`) first.
- Changing the graphics tier replaces the renderer (`renderer.dispose()`, then a new one). `WebGLRenderer.dispose()` is synchronous; only `WebGPURenderer.dispose()` became async (r186).

### Known changes to respect in new code

- Use `THREE.Timer`, not `THREE.Clock` (deprecated since r183).
- `PCFSoftShadowMap` was removed (r186); three.js now uses `PCFShadowMap`, which is soft, and prints a warning. Use `PCFShadowMap` if shadows are ever added.
- Since r186 every `Object3D` has `dispose()`. A custom subclass that defines `dispose()` must call `super.dispose()`.

### Upgrading three.js (only when the owner asks)

Do it as its own commit, never as a side effect of another change:

1. `npm install three@<new version>` (this updates `package.json` and `package-lock.json`).
2. Read the Migration Guide entries from the old version to the new one and search `src/` for each changed API.
3. `npm test` (all checks, the build and the browser tests).
4. Open each of the six stages at each graphics tier and check the console for three.js warnings.
5. Note the upgrade and anything that changed in `REVIEW.md`.

Last checked: 30 November 2026, on r187. All six stages ran on the high and low tiers with no three.js warnings.
