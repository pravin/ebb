# EBB

A rising-sea 4X for the browser. The tide climbs every turn for 100 turns; be standing on high ground when it stops.

Play: https://pravin.github.io/ebb

## How it plays
- Tap a tile for its actions. Drag to pan, pinch or scroll to zoom. Scrub the Tide forecast to preview the shoreline on a later turn.
- Compare a city's flood deadline, wall construction time, and evacuation routes. Refuges have room for a limited number of people. The rest stay in the convoy.
- Play the ten-turn Saltmere Rescue to learn scouting and evacuation, then start a campaign or pick a seed challenge. The rescue and campaign save separately.
- Compare two surveyed founding sites in a new campaign. In Diplomacy, take or decline shelter offers and reserve real beds for convoys.
- Order a convoy to follow a plotted route. Use **Advance to next decision** in Empire to pause at arrivals, production and research completions, diplomatic offers, and flood danger.
- Evacuees can reuse their former city's name when they settle. Select the former site or destination to see where people moved.
- Play **The Last Ridge** for a 25-turn challenge. Settle the twelve starting residents above the final tide, replay the same seed to beat your local score, or share a score challenge with `#ridge=4417&score=12`. This mode has its own save.
- Found cities with settlers, research four tech branches, and trade or fight three AI rivals. The Empire panel shows progress toward each victory route.
- Win by launching the Ark with 60% of your peak population, holding most of the last land at turn 100, sealing a pact with the last rival, or outliving everyone.
- Share a campaign with `https://pravin.github.io/ebb/#seed=4417` or the tutorial with `https://pravin.github.io/ebb/#rescue=4417`. Progress autosaves to localStorage.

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
