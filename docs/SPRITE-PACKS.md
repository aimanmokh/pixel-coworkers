# Character sprite packs

Pixel Coworkers draws its people with its own chibi library. You can swap in a character sprite pack you
own (a free one or one you bought) without it ever leaving your machine.

## Licensing first

- Packs live in your home folder (`~/.bullpen/characters/`). Pixel Coworkers reads them from there and
  serves them only to your own Pixel Coworkers page, behind the session token.
- **Never commit a pack to this repository or redistribute it.** Most paid packs allow use in your
  own projects but not redistribution. Pixel Coworkers ships no third-party art.
- `pack.json` has a `license` field. Write down where the pack came from and its terms; the Look
  panel shows it next to the pack so you always know what you are using.

## Folder layout

```
~/.bullpen/
  characters.json            which pack is active (written by the Look panel)
  characters/
    office-folk/             pack folder name = pack id
      pack.json
      folk.png
      folk-extra.png
```

Names (the pack folder and every PNG, without `.png`) must match `^[a-z0-9][a-z0-9-_]{0,63}$`:
lowercase letters, digits, `-` and `_`, no dots, no spaces. Anything else is ignored. Only
`pack.json` (64 KB max) and `.png` files (8 MB max each, real PNGs) are ever read. Links that point
out of `~/.bullpen/characters` are refused.

## pack.json

```json
{
  "name": "Office Folk",
  "license": "Bought from an itch.io artist, 2026. Personal and commercial use, no redistribution.",
  "frameWidth": 32,
  "frameHeight": 48,
  "anchor": { "x": 16, "y": 46 },
  "scale": 0.66,
  "variants": [
    { "sheet": "folk.png", "rowOffset": 0 },
    { "sheet": "folk.png", "rowOffset": 8 },
    { "sheet": "folk.png", "rowOffset": 0, "colOffset": 8 },
    { "sheet": "folk-extra.png" }
  ],
  "anims": {
    "idle":     { "rows": { "se": 0, "ne": 1 }, "frames": 4, "fps": 4 },
    "walk":     { "rows": { "se": 2, "ne": 3, "sw": 4, "nw": 5 }, "frames": 8, "fps": 10 },
    "sit":      { "rows": { "se": 6, "ne": 7 }, "frames": 1 },
    "sit-type": { "rows": { "se": 6, "ne": 7 }, "col": 1, "frames": 4, "fps": 8 }
  }
}
```

| Field | Meaning |
| --- | --- |
| `name` | Shown in the picker (60 characters max). |
| `license` | Free text shown in the picker (500 characters max). |
| `frameWidth`, `frameHeight` | Size of one frame in sheet pixels (1 to 512). |
| `anchor` | The point between the feet inside a frame. This point lands on the person's floor position. |
| `scale` | Optional. World pixels per sheet pixel (0.1 to 8). Leave it out and Pixel Coworkers picks `32 / frameHeight`, so a figure is as tall as the built-in people. Frames with a lot of empty space above the head usually want a larger value. |
| `variants` | Optional list of different characters. Each session gets one by its session id, always the same one. Each entry can name its own `sheet` and shift every animation by `rowOffset` rows and `colOffset` columns. Leave the list out for a single character. At most 64. |
| `anims` | Map from Pixel Coworkers animation id to where its frames are. |

Each animation:

| Field | Meaning |
| --- | --- |
| `sheet` | Sheet for this animation when the variant does not name one. |
| `rows` | Sheet row per direction. `se` (facing the viewer, to the right) and `ne` (facing away, to the right) are required. `sw` and `nw` are optional; when missing, Pixel Coworkers mirrors `se` and `ne`. |
| `col` | First column of the cycle (default 0). |
| `frames` | Frames in the cycle, left to right (1 to 64). |
| `fps` | Playback speed (0 to 60; 0 holds the first frame). Walking follows the person's steps instead. |

A frame's position on the sheet is column `col + colOffset + frame`, row `rows[direction] + rowOffset`,
each multiplied by the frame size.

### Animation ids

`idle` and `walk` are required. Everything else is optional: when a pose asks for an animation the
pack does not have, Pixel Coworkers walks the same fallback chain as its own people (for example
`sit-type` -> `sit` -> `idle`, `carry-box` -> `walk`), so it always ends at the pack's `idle`.

Useful ones: `sit`, `sit-type`, `stand-type`, `sit-talk`, `sit-sleep`, `talk`, `wave`, `cheer`,
`think`, `phone`, `drink`, `eat`, `read`, `point`, `carry-box`, `raise-hand`, `sit-raise-hand`.
The full list is `PACK_ANIM_IDS` in `src/core/sprite-pack.ts`. Unknown ids are ignored.

## What Pixel Coworkers checks

- Numbers are clamped into the ranges above; the anchor is kept inside the frame.
- Animations with broken entries, or whose frames run off their sheet, are dropped. If `idle` or
  `walk` cannot be used, the whole pack is refused.
- If the pack cannot be loaded, Pixel Coworkers keeps the built-in people and shows a short notice at the
  bottom of the office.

## Choosing a pack

Open any person's drawer, press **Look**, and pick under **Art (all)**: **Anime** (the default),
**Classic** or one of your packs. The choice is saved in `~/.bullpen/characters.json` (`pack`, and
`art`: `"anime"` or `"classic"`) and applies to everyone in every open view. You can add `"scale": 1.5` there by hand to override the pack's scale (0.25 to 4).

## Trying it without a pack

```
npx tsx scripts/make-sample-pack.ts ~/.bullpen/characters/sample
```

writes a small two-variant pack made from Pixel Coworkers' own people (`idle`, `walk`, `sit`, `sit-type`).
The tests use the same generator in a temporary folder.
