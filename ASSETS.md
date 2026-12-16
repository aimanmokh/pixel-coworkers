# Asset provenance

Every visual in Pixel Coworkers is original and lives in this repository as code or as text pixel maps
(`src/web/sprites/*.ts`: one character per pixel, validated and rendered by
`scripts/render-sprites.ts`). No third-party sprites, tilesets, fonts or sounds are bundled, and no
existing game's assets were copied or traced.

The sprites were made for this project by its maintainer working with AI coding agents (Claude),
mostly by small generator scripts that build each piece from simple geometry and the palettes in
`src/web/sprites/palette.ts` and `src/web/sprites/furni-palette.ts`, then reviewed and edited by eye.

| Asset | Source | License |
|---|---|---|
| Room shell: floors, walls, windows, glass, doorways, slab edges, railings | `src/web/sprites/furni-shell.ts` | MIT (this repo) |
| Work furniture: desks, chairs, cubicles, shelves, cabinets, terminal, racks, boss desk, meeting table, whiteboard, printer, kiosk, mail, archive, reception, coat rack, TV, wall decor | `src/web/sprites/furni-work.ts` | MIT (this repo) |
| Lounge and food: plants, sofas, bean bags, ping-pong, arcade, canteen, coffee counter, fridge, vending, round meeting pod, terrace furniture | `src/web/sprites/furni-lounge.ts` | MIT (this repo) |
| People (chibi): bodies generated for three builds, every pose and both views from frame specs, props, tops, skirts, hair incl. tudung, accessories, per-frame anchors | `src/web/sprites/people/*.ts`; composed and recoloured per person by `src/web/people/`; faces drawn in code (`src/web/people/faces3q.ts`); preview `docs/art/people.png` | MIT (this repo) |
| Office dog | `src/web/sprites/furni-dog.ts` | MIT (this repo) |
| Street, lamps, bus stop, revolving door, skyline, vehicles, trees, hedges, grass, bins, bike rack | `src/web/sprites/furni-outdoor.ts` | MIT (this repo) |
| Trimmed tall props, night glow, status board, clock, posters, pictures, plant and chair variants, rugs, desk clutter, lockers, bins | `src/web/sprites/furni-props.ts`, `furni-props-2.ts` | MIT (this repo) |
| Top-down fallback people (drawn only if a layered body were missing) and a design reference (`iso-life`) | `src/web/sprites/people.ts`, `iso-life.ts` | MIT (this repo) |
| Low interior walls, sky, ground, night light | drawn in code (`src/web/iso-shell.ts`, `iso-outside.ts`) | MIT (this repo) |
| Bubbles, cards, room signs, effects | `src/web/overlay.ts`, `src/web/main.ts` | MIT (this repo) |
| People (anime, the default): 23 hairstyles, outfits, faces, expressions and poses drawn at any angle from data and small shape functions | `src/web/anime/`, moved by `src/web/anime-life/` | MIT (this repo) |
| Extension icon | `extension/icon.png`, 64x64 pixel art made from a portrait supplied by the maintainer (AI generated), redrawn with a headset, hoodie and monitor | MIT (this repo) |
| Fonts | The user's system monospace and UI fonts; nothing is shipped | n/a |

When adding an asset, add a row here with its source and license. Only CC0 or self-made assets can go into paid packs.
