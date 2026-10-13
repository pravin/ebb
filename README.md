# EBB

A rising-sea 4X for the browser. The tide climbs every turn for 100 turns; be standing on high ground when it stops.

Play: https://pravin.github.io/ebb

## How it plays
- Tap a tile to select it, tap again (or long-press) for details.
- Found cities with settlers, build sea walls, evacuate doomed cities, research four tech branches, trade or fight three AI rivals.
- Win by launching the Ark with 60% of your peak population, holding most of the last land at turn 100, sealing a pact with the last rival, or outliving everyone.
- Seeds are shareable: `https://pravin.github.io/ebb/#seed=4417`. Progress autosaves to localStorage.

## Run locally
It is a single static file with no build step. Open `index.html`, or serve the folder:

    python3 -m http.server 8000

## Layout
`index.html` contains the CSS, game logic (map, economy, combat, AI, diplomacy) and UI.
