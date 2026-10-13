# EBB

A rising-sea 4X for the browser. The tide climbs every turn for 100 turns; be standing on high ground when it stops.

Play: https://pravin.github.io/ebb

## How it plays
- Tap a tile to select it, tap again (or long-press) for details. Drag to pan, pinch or scroll to zoom.
- Found cities with settlers, build sea walls, evacuate doomed cities, research four tech branches, trade or fight three AI rivals.
- Win by launching the Ark with 60% of your peak population, holding most of the last land at turn 100, sealing a pact with the last rival, or outliving everyone.
- Seeds are shareable: `https://pravin.github.io/ebb/#seed=4417`. Progress autosaves to localStorage.

## Install
On a phone, open the link and use **Add to Home Screen** (iOS Safari: Share menu; Android Chrome: menu or the install prompt). It then launches full screen and plays offline.

## Run locally
The shipped game is a single static `index.html`. Serve the folder:

    python3 -m http.server 8000

## Develop
Edit `src/`, never `index.html`, then rebuild. Commit the built files too, since GitHub Pages serves them as is.

    npm i            # jsdom, for the smoke test only
    npm run build    # src/head.html + src/logic.js + src/ui.js -> index.html; src/sw.js -> sw.js
    npm run sim      # 30 headless AI-vs-AI games
    npm run smoke    # build, then play a full game through the UI in jsdom at phone width

`node scripts/icons.js` regenerates the PNG app icons.

## Layout
- `src/logic.js`: map, tide, economy, combat, AI, diplomacy. No DOM, so it runs in node.
- `src/ui.js`: canvas map with pan and zoom, panels, popups, modals.
- `src/head.html`: markup and CSS.
- `manifest.webmanifest`, `sw.js`, `icon*`: installable, offline-capable app.
