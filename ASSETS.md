# Asset provenance

Every visual in Bullpen is original and lives in this repository as code or as text pixel maps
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
| People: bodies in three builds, every pose, pair animations, tops, skirts, hair incl. tudung, accessories, per-frame anchors | `src/web/sprites/people/*.ts`; composed and recoloured per person by `src/web/people/`; faces drawn in code (`src/web/people/faces3q.ts`) | MIT (this repo) |
| Office dog | `src/web/sprites/furni-dog.ts` | MIT (this repo) |
| Street, lamps, bus stop, revolving door, skyline, vehicles, trees, hedges, grass, bins, bike rack | `src/web/sprites/furni-outdoor.ts` | MIT (this repo) |
| Trimmed tall props, night glow, status board, clock, posters, pictures, plant and chair variants, rugs, desk clutter, lockers, bins | `src/web/sprites/furni-props.ts`, `furni-props-2.ts` | MIT (this repo) |
| Legacy fallback people (used only if the new library is missing, or with `?people=legacy`) and design references (`iso-life`, `char-proto`) | `src/web/sprites/people.ts`, `iso-people.ts`, `iso-people-extra.ts`, `iso-life.ts`, `char-proto.ts` | MIT (this repo) |
| Low interior walls, sky, ground, night light | drawn in code (`src/web/iso-shell.ts`, `iso-outside.ts`) | MIT (this repo) |
| Bubbles, cards, room signs, effects | `src/web/overlay.ts`, `src/web/main.ts` | MIT (this repo) |
| Extension icon | `extension/icon.png`, generated from a 16x16 pixel map | MIT (this repo) |
| Fonts | The user's system monospace and UI fonts; nothing is shipped | n/a |

When adding an asset, add a row here with its source and license. Only CC0 or self-made assets can go into paid packs.
