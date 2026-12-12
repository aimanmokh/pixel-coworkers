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
| People: bodies, poses, hair styles | `src/web/sprites/iso-people.ts`, `iso-people-extra.ts`; faces drawn in code (`src/web/face.ts`) | MIT (this repo) |
| Office dog, trees, grass, bushes | `src/web/sprites/iso-life.ts` | MIT (this repo) |
| Street, street lamps, bus stop, revolving door, skyline, vehicles | `src/web/sprites/iso-building.ts` | MIT (this repo) |
| Older sets kept for now (being retired): `work`, `decor`, `lounge`, `tiles`, `people`, `pet`, `iso-env`, `iso-interior`, `iso-rooms`, `iso-props`, `style-demo` | `src/web/sprites/` | MIT (this repo) |
| Low interior walls, sky, ground, night light | drawn in code (`src/web/iso-shell.ts`, `iso-outside.ts`) | MIT (this repo) |
| Bubbles, cards, room signs, effects | `src/web/overlay.ts`, `src/web/main.ts` | MIT (this repo) |
| Extension icon | `extension/icon.png`, generated from a 16x16 pixel map | MIT (this repo) |
| Fonts | The user's system monospace and UI fonts; nothing is shipped | n/a |

When adding an asset, add a row here with its source and license. Only CC0 or self-made assets can go into paid packs.
