# Asset provenance

Every visual in Bullpen is drawn by code in this repository. No third-party sprites, tilesets, fonts or sounds are bundled.

| Asset | Source | License |
|---|---|---|
| Characters (bodies, poses, palettes, lanyards) | `src/web/person.ts`, drawn with rectangles | MIT (this repo) |
| Office, furniture, lighting, day/night | `src/web/world.ts`, drawn with rectangles | MIT (this repo) |
| Bubbles, cards, effects | `src/web/overlay.ts` | MIT (this repo) |
| Pixel-art sprite sets (`src/web/sprites/*.ts`: work, decor, lounge, tiles, people, pet) | Drawn from scratch as text pixel maps by the Bullpen art team, following `docs/ART_STYLE.md` and the palette in `src/web/sprites/palette.ts` | MIT (this repo) |
| Extension icon | `extension/icon.png`, generated from a 16×16 pixel map | MIT (this repo) |
| Fonts | The user's system monospace and UI fonts (Cascadia Mono, Consolas, Segoe UI, system-ui); nothing is shipped | n/a |

When adding an asset, add a row here with its source and license. Only CC0 or self-made assets can go into paid packs.
