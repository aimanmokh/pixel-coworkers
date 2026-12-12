# Bullpen style bible

**Status: v1 draft, waiting for approval (roadmap M2). No full redraw starts before you sign off.**
Visual companion: [`docs/art/style-sheet.png`](art/style-sheet.png), regenerated with
`npx tsx scripts/style-sheet.ts` (palette, scale lineup, light study, do/don't pairs, 1x strip).

Bullpen is an original 2:1 isometric pixel-art office. AI coding agents are the people in it.
One irregular floor with rooms, a street outside, drawn with Canvas2D from text pixel-map sprites
(`src/web/sprites/*.ts`). This document replaces the old top-down guide.

---

## 1. Mood

**A warm, sunny, slightly toy-like office you would like to work in.** Chunky furniture with clear
silhouettes, cream walls, honey wood, a few cheerful pastel accents. Calm by default so that the
few things that *must* grab you (someone needs you, a build broke) actually do.

Keywords: *warm, tidy, lived-in, readable, gentle, toy-like but adult.*
Not: *neon cyberpunk, gritty, grey corporate, chibi/kawaii, busy.*

Three tests for every new sprite:

1. **Does it read at 1x** in a 300 px tall panel? (section 11)
2. **Does it sit in the room** next to `iso-desk`, `iso-sofa` and `iso-plant` without looking pasted in?
3. **Is it quiet** unless it is a status signal?

---

## 2. Projection and tiles

- **2:1 isometric.** A floor tile is a **32x16** diamond. +x runs screen down-right, +y down-left.
- Sprites are drawn at 1x; the camera only uses whole-number zoom (nearest neighbour). Never draw
  half-pixel slopes: iso edges step **2 across, 1 down**, always.
- Vertical edges are straight columns. Top faces use the 2:1 stair. No other angles except round
  things (tables, pod, clock), which are drawn as 2:1 ellipses.
- A footprint of **w (along x) by h (along y)** tiles is **(w+h)·16 px wide**, its floor diamond
  (w+h)·8 px tall.

### Anchors (all sprites)

| Kind | Anchor | Example |
|---|---|---|
| Floor tile | (16, 0): top corner of the diamond | `iso-floor-oak` 32x16, anchor (16, 0) |
| Floor object | **north (top) corner of its footprint diamond**: x = h·16, y = rows above that corner | `iso-desk` 3x1: 64x56, anchor (16, 25) |
| Wall along x / y | tile's north corner; wall rises 40 px above it | `iso-wall-x` 32x58, anchor (16, 42) |
| Wall decor | bottom-centre of the item; the game hangs it on the wall face | `iso-wall-clock` 11x18, anchor (6, 17) |
| Person, pet | **between the feet on the floor**, centre of the frame | person 24x36 → anchor (12, 35) |
| Desk prop | bottom-centre; placed on a desk top | mug, monitor |

Rules: every frame of a sprite has the same size and the same anchor. The anchor pixel never moves
during an animation; only the body above it moves.

---

## 3. Master palette

**One palette for everything: `FURNI_PALETTE` in `src/web/sprites/furni-palette.ts`.** The older
`palette.ts` (master palette) is retired for new art; every live sprite still on it (people, dog,
trees, grass, bushes, bench, glass, the street) is ported in M3.

Ramps run **light → dark**. Each material uses **3 values** (top / left / right); a 4th only for a
deep crease or under-overhang shadow.

| Group | Keys (light → dark) | Hex | Role |
|---|---|---|---|
| Ink | `O` `o` | `#2a2233` `#5a4a63` | `O` outer outline; `o` inner lines, seams, lit-side outline on dark objects |
| Ground shadow | `*` | `#2a22333d` (translucent) | soft shadow under every free-standing object |
| Warm neutral | `a b c d e f` | `#fbf6ee #efe6d6 #ddd0bb #bfb09a #8f8170 #5f5448` | plaster, walls, paper, upholstery, cream |
| Cool grey | `g h i j k l` | `#eef1f4 #cfd6de #a3aebb #6f7b89 #444d59 #2b313b` | metal, plastic, tech, pavement, charcoal chairs |
| Honey wood | `m n p q` | `#f6d39c #e2ae6c #bd8346 #8a5a2e` | desks, tables, shelves, floor planks, trim |
| Walnut | `r s t` | `#b97c56 #8c5638 #5e3824` | boss desk, coat rack, premium pieces, hair (drafts) |
| Coral | `u v w` | `#ff9b8a #e8584f #b23a3a` | accent: vending, cushions, dog bed |
| Mustard | `x y z` | `#ffd86b #f0b43c #c2862a` | accent: throws, clock rim, brass |
| Teal | `A B C` | `#8fe3d2 #3fb8a5 #24806f` | accent: sofa, chair cushions, fridge |
| Sky | `D E F` | `#a9d8ff #5ea8f0 #3a6fc0` | accent: ping-pong top, bottles, blue books |
| Lavender | `G H I` | `#d9c6ff #a98bea #7458b8` | accent: arcade, rug |
| Leaf | `J K L 0` | `#b9e88a #6fc25a #3e8a43 #2c5e3e` | plants, grass, hedges; `0` deepest leaf (outdoor) **new** |
| Blush | `M N P` | `#ffc4d6 #f28bb0 #c45a86` | accent: sticky notes, flowers, posters |
| Screen + light | `Q R S W` | `#1d2b3a #7ef0c9 #ffe9a8 #ffffff` | screen off / dark glass, code glow, lamp glow, glint |
| Glass | `T U X` | `#d8f1ff #a8d8ee #7fb6d1` | windows, partitions, pod |
| Fixed skin | `6 7 8 9` | `#f7cfae #dca07c #a86a4a #6b422e` | **new.** Only art that is never recoloured (posters, photos, drafts) |
| Street | `% &` | `#565a66 #3d404b` | **new.** Asphalt, kerb shadow (pavement uses `g`–`j`) |
| Night | `Y Z` | `#ffcf73 #2a3a68` | **new.** Lit window / lamp core at night; night sky through glass |
| **Status (reserved)** | `1 2` | `#ffa31a #c2650c` | **new.** *Needs you* amber (lit / rim) |
| **Status (reserved)** | `3 4` | `#55d68a #23905a` | **new.** *Success* green (lit / rim) |
| **Status (reserved)** | `V 5` | `#e05d5d #a82f3c` | *Error* red (lit, existing `V`) / rim (**new** `5`) |

The new keys are additive; no existing hex changed, so every furni sprite renders exactly as before.

### Palette rules

1. **Accents per object: one, two at most.** Body in neutrals or wood, then one accent ramp.
   `iso-sofa` (teal + one mustard cushion) is the model. `iso-coffee-counter` (cream + honey + several
   small coloured cups) is the upper limit.
2. **Status colours are reserved.** `1 2 3 4 5` and `V` appear only on status signals: the build
   board, the needs-you marker, error/success badges and error lines on screens. No sofa, book or
   poster may use them. Decoration uses coral/mustard/leaf, which are deliberately softer.
   Status colours always sit on a dark `Q`/`l` field or inside an `O` frame, and they animate
   (blink or pulse); decoration never blinks in these hues.
3. **Characters** keep the runtime recolour keys `S s H h T t P p B` (skin, hair, shirt, trousers,
   shoes). Those letters already mean other colours in `FURNI_PALETTE`, so people get their own
   small set palette: `PERSON_PALETTE = { O, o, * from FURNI_PALETTE, + the recolour keys, + a few
   furni accents under free keys }`. Outline and shadow are then identical to the furniture.
   The recolour *choices* (shirts, hair, skin) are drawn from the furni ramps (teal, sky, coral,
   lavender, mustard, walnut, cool grey) so people and furniture share hues. *(Decision D2.)*
4. Never add a colour ad hoc. New keys go in `furni-palette.ts`, are additive, and are listed here.
5. Translucency is only for `*` (ground shadow). Glass is opaque in the sprite; the game adds
   transparency where it needs to (`iso-shell.ts`).

---

## 4. Light and shading

- **Light comes from the top-left.** Per face:
  - **Top** faces: lightest value of the ramp (`m`, `A`, `g`, `a`).
  - **Left (+y) faces**, facing down-left: middle value (`n`, `B`, `h`, `b`).
  - **Right (+x) faces**, facing down-right: darkest value (`p`, `C`, `j`, `c`).
- **One highlight cluster** per object, top-left, in `W` or the lightest key (glint on a monitor,
  rim of a mug). Never a highlight on a right face.
- **Ground shadow `*`**: one row under the floor outline, offset 1–2 px to the right (+x side).
  Not under wall decor, rugs or floor tiles.
- No pillow shading (darkening every edge), no gradients, no dithering except a 1-step fleck on
  large flat areas (floors, rugs, carpets; see section 11).
- Glowing things (screens, lamps, vending front) are not shaded on their lit area and cast no
  shadow on their lit side.

---

## 5. Outlines

- **Outer silhouette: 1 px `O`**, always. Never double outlines.
- **Inner lines** (seams, drawer gaps, cushion splits, panel joins): a darker key of the *same*
  ramp (`p` on honey wood, `C` on teal, `j` on grey). Use `o` only where two different materials
  meet at a crease. Use `O` inside only for hard structural breaks: under a desk top overhang,
  a screen bezel, the gap under a lid.
- **Selective outline (drop or soften the outline):**
  - On the lit top-left edge of **dark objects** (`iso-server-rack`, screens, charcoal chairs) use
    `o` instead of `O` so they do not go solid black.
  - **Floor tiles, rugs and slab edges have no `O`**; their edges are a 1-step darker key. Outlined
    floors would draw a grid across the office.
  - **Walls**: `O` only on the top cap and the outer end; never along the floor joint.
  - **Glass** uses its frame colour (`i`/`j`) as the outline, not `O`.
- Round things step their outline diagonally: no square corners on heads, pots, mugs, tables.

---

## 6. Scale and proportions

The audit's main art complaint: people are **20x30 (28 px tall)** next to chunky furniture, so they
read as children, and the coat rack and doors are wrong. The fix is to **grow the people, not the
furniture**, and trim the few pieces that are oversized.

### Target: person 24x36 frame, 34 px tall standing

> **Superseded on 2026-12-12** by the chibi people ([CHIBI.md](CHIBI.md)): a 24x32 frame, 28 px tall,
> about 2.2 heads. The furniture targets below still stand; desks now reach a chibi's chest.

- Frame **24 wide x 36 tall**, anchor **(12, 35)**. Standing figure **33–34 px** from sole to top of
  hair; 1–2 rows of headroom for hair tufts and raised hands.
- **~3.1 heads tall** (head ~11 px incl. hair, 10 px wide). Adult, still friendly; not chibi
  (2.5 heads), not realistic (7 heads).
- Shoulders 12–14 px, torso 11–12 rows, legs 10–11 rows (legs slightly longer than torso).
- Faces stay drawn in code (`face.ts`) over a plain skin area at least 6x4 px.
- Why 34 and not 36: the back wall is 40 px. A 36 px person plus a door lintel does not fit under
  a 40 px wall. 34 leaves a 38 px doorway with a 2 px lintel.

### Height table (front top corner above the floor, at 1 m ≈ 19–20 px)

| Thing | Target px | Now | Action |
|---|---|---|---|
| Back wall / interior wall | 40 | 40 / 39 | keep |
| Door opening | 38 | ~26 (`iso-iwall-door-x`) | **redraw**: taller than a person |
| Person standing | 34 | 28 | **redraw** (M3) |
| Person seated (top of head) | 26 | ~21 | redraw |
| Tall storage (bookshelf, server rack, fridge, vending, arcade) | 36–40, never above the wall | 43 / 45 / 40 / 42 / 46 | trim 4–8 px |
| Coat rack, floor lamp | 32–34 | 37 / 37 | trim |
| Filing cabinet | 26–28 | 29 | ok |
| Kitchen counter, reception counter | 18–20 (+ splashback) | ~22 / 26 | ok / trim reception |
| Desk top, table top | 15 | 17 (`iso-desk`), 19 (`iso-boss-desk`) | ok, boss desk may stay taller |
| Chair seat | 9 | ~8 | ok |
| Chair back top | 18–20 | ~28 (`iso-chair`) | **trim**: currently as tall as a person |
| Sofa / armchair seat; back | 9; 16–18 | ~21 back | trim back 3 px |
| Coffee table, bench | 9 | 11 / 9 | ok |
| Railing | 18 | 14 | raise |
| Floor plant | 22–34 (variants) | 33 | ok |
| Street lamp | 60–66 (lamp head clearly above people) | 39 | **redraw** (audit: invisible pole) |
| Tree (outdoor) | 50–64 | 43 | grow |
| Wall decor | clock ≥ 14 px across; frames 16–24 px; posters 18x24 | clock 11, frame 15x23, build light 10x14 | grow; build light becomes a **24x20 status board** |

Footprints stay as they are (desk 3x1, sofa 3x1, cabinet 1x2, meeting table 3x2, pod 4x4...).
A prop never overhangs its footprint on the floor, only upwards.

---

## 7. Characters (summary; full sheet in M2 "character sheet")

- Facings: **se** (3/4 front) and **ne** (3/4 back); **sw/nw are mirrors.** Every pose exists in both.
- Layers (drawn in this order): body (skin, trousers, shoes) → outfit → hair → accessories.
  No hair baked into the body.
- Recolour keys only: `S s` skin, `H h` hair, `T t` outfit, `P p` trousers, `B` shoes. A hire's
  outfit is a lighter step of its lead's hue.
- Roles must read without text: boss (blazer + walnut desk), lead (lanyard badge), hires (lead's
  hue), Explore/Plan/review cues as one small accessory each.
- "Needs you" is the strongest pose in the game: raised hand + amber marker, both facings,
  standing and seated.

---

## 8. Animation

| Action | Frames | fps | Notes |
|---|---|---|---|
| Idle breathe | 2 | 2 | upper body down 1 px on frame 2 |
| Walk | 4 | 8 | contact, passing, contact, passing; 1 px bob on passing |
| Type (seated) | 2 | 6 | hands alternate 1 px; shoulders still |
| Read, write, drink, phone, think | 2–3 | 3–4 | hold the key pose longest (repeat it) |
| Raise hand (needs you) | 2 | 4 | hand waves 1 px |
| Cheer | 3 | 6 | squat 1 px → arms up, +1 px jump → hold |
| Plants sway | 3–4 | 2 | crown only, ±1 px; pot never moves |
| Screens, LEDs, server lights, vending | 2–4 | 2–3 | colour swaps only |
| Status blink (needs you, error) | 2 | 2 | on/off; success holds steady |
| Dog | as people | | walk 8 fps, sleep 1 fps |

- **The bob lives in the sprite, never in code.** No extra code bob or hop on iso sprites.
- **Per-person phase:** the game offsets each person's animation clock so a room does not breathe in
  lockstep; frames restart on a pose change.
- Max movement per frame: 1 px for idle and secondary motion, 2 px for walk and cheer.
- Seated people never move off the seat pixel; reactions happen in the arms and head.
- Variants of a static prop may be stored as frames (no `fps`); the game picks one per tile.

---

## 9. Night and glow

- The game draws a global night tint (`rgba(14,16,44,0.38)`) over the scene. Art does not paint its
  own darkness.
- Things that **glow at night get a night frame** (frame 1) or a glow overlay drawn *after* the
  tint: windows (`Y` lit panes, `Z` sky), lamps (`S`/`Y` core), screens (`R`, `Q`), vending front,
  arcade marquee, street lamps, the build board.
- Glow = the lit area itself plus at most a 1 px halo in the next-lighter key. Soft light pools on
  the floor are drawn by code (radial gradient), not baked into sprites.
- Max ~6 glowing sources per room so night stays cosy, not a casino.

---

## 10. Variety

- **Every common prop ships at least 2 variants** (as frames): plant 3 (tall leafy, round bush,
  succulent), chair 2 colours, desk clutter 3 levels (grows with work), poster 4, rug 3, floor 2
  (already). Rarely seen props: 1 is fine.
- Variants change **one** thing (colour of one accent, the clutter, the plant species), never the
  silhouette footprint or anchor.
- Pick variants by a stable hash of the tile, never at random per frame.

---

## 11. Readability at 1x (VS Code panel ~1200x300)

- **Silhouette test:** fill the sprite with `O`. If you cannot name it at 1x, redraw the silhouette
  before adding detail.
- **Minimum detail:** 2x2 px for anything that matters; 1 px dots only as texture. Status lamps
  ≥ 4x4 lit pixels. A face's eyes are 1x2.
- **Status first:** the needs-you marker and the build board must be the brightest, most saturated
  things in their room.
- **Floors are quiet:** fleck pixels ≤ ~8% of a tile, **one step** lighter or darker than the base,
  never a second hue. `iso-floor-oak` is the model; `iso-floor-carpet-sage` (bright mint with many
  flecks) is the anti-model and gets calmed in M3.
- Thin things vanish at 1x: poles and legs are ≥ 2 px wide with an outline (street lamp, coat rack).
- Text inside sprites is forbidden (it is illegible and not translatable); use icons.

---

## 12. Naming and file conventions

- Names: kebab-case, `iso-` prefix for the live isometric art: `iso-<thing>[-<variant>][-<pose>][-<facing>]`.
  Examples: `iso-plant`, `iso-iwall-door-x`, `iso-person-walk-se`, `iso-dog-sleep`.
- Axis suffix `-x` / `-y` for things that run along a wall or edge; facing suffix `-se` / `-ne` for
  living things (mirror for `-sw` / `-nw`).
- One sprite set per file (`furni-shell` walls/floors, `furni-work`, `furni-lounge`, people, life,
  street). Each set declares `palette: FURNI_PALETTE` (or `PERSON_PALETTE` for people).
- A later set with the same sprite name **replaces** an earlier one (`sprites/index.ts`). Do not rely
  on shadowing for new art; delete the old sprite instead (dead sets are retired in M3).

### Text pixel-map format (`format.ts`)

- One character per pixel, `.` transparent, every other character a palette key.
- All frames of a sprite are the same width and height; every row is the same length.
- Each sprite has `name`, `anchor`, `frames`, optional `fps` (animated) and a `note` stating size,
  footprint, anchor, facing and what each frame is.
- Keep rows aligned in the source so the art is readable in a diff.

### Validate and look

```
npx tsx scripts/render-sprites.ts [file-filter]   # validates + writes assets-preview/<set>.png at 4x
npx tsx scripts/style-sheet.ts                    # regenerates docs/art/style-sheet.png
npm test && npm run typecheck
```

`validate()` reports duplicate names, ragged frames, unknown colour keys and anchors outside the
sprite. Then **look at the PNG** and at the scene in the browser at 1x before handing in.

---

## 13. Do / don't (with current sprites)

| Do | Don't |
|---|---|
| `iso-sofa` (furni-lounge): one body ramp + one accent, crisp `O`, 3-tone faces | `iso-sofa` (iso-life, old palette): saturated blue, a second palette on screen |
| `iso-floor-oak`: quiet planks, 1-step grain | `iso-floor-carpet-sage`: loud mint with dense flecks |
| `iso-desk`: clear top/left/right values, monitor and clutter on the back half | `iso-chair` back as tall as a person; `iso-coatrack` taller than a person |
| `iso-plant`: round leaf clumps, highlight top-left, calm 3-frame sway | `iso-tree` / `iso-bush-flower` (old palette): noisy, off-hue greens |
| `iso-server-rack`: dark object with a lighter `j` top and an `i` edge, so it is not a black block | `iso-arcade` at 46 px: taller than the wall-to-person relationship allows |
| A 24x20 status board with 4x4 lamps (see style sheet, draft) | `iso-build-light` 10x14: the key status signal reads as a speck |
| Doors taller than people (38 px opening) | `iso-iwall-door-x`: ~26 px opening, people would duck |
| `iso-round-pod-back`: clear floor disc + glass arc | `iso-round-pod-front`: thin lines over the scene read as noise; use a lower rail + a few mullions |

General do: big simple shapes first; one accent; light from top-left; status in reserved colours only.
General don't: pillow shading, gradients, outlines on floors, decoration in status colours, text in
sprites, 1 px wide poles, extra hues for one-off props.

---

## 14. Originality

- All art is drawn for Bullpen. **Do not copy, trace, recolour or closely imitate** any existing game
  or asset pack, in particular Habbo Hotel, Kairosoft games, LimeZu, Kenney packs or Pixel Agents.
  General inspiration from the isometric-office genre is fine; specific sprites, layouts, characters,
  UI chrome and palettes are not.
- **No brands or logos**: no real console, computer, phone, drink, snack or car brands; vending
  snacks, arcade games, taxis and the courier van carry invented marks only (shapes, not words).
- No recognisable real people or existing characters.
- Record provenance (author, date, "original") for each set in `ASSETS.md`.

---

## 15. Decisions (approved by the maintainer on 2026-12-12)

All four recommendations below were approved as written.

- **D1 Person height.** Recommended 34 px standing in a 24x36 frame (fits 40 px walls with 38 px
  doors). Alternative: keep walls and go 36 px (doors become lintel-less), or raise walls to 48 px
  (a game-code change to `iso-shell` and every wall sprite).
- **D2 People palette.** Recommended: a `PERSON_PALETTE` that shares `O o *` and the furni hues but
  keeps the recolour keys. Alternative: rename the recolour keys so people use `FURNI_PALETTE`
  directly (touches `body.ts` and every people sprite).
- **D3 Tall props.** Trim bookshelf/rack/fridge/vending/arcade to 36–40 px (recommended), or keep
  them as stylised "chunky" pieces.
- **D4 Status hues.** Amber `#ffa31a`, green `#55d68a`, red `#e05d5d`. Amber is close to mustard `y`;
  the rule above (status blinks, sits on dark) is what separates them. Approve, or ask for a
  more orange amber.

---

## 16. Polish pass (2026-12-12)

Changes from the polish pass ([POLISH.md](POLISH.md)); genre traits only, nothing copied.

- **Scale.** 1 tile = 0.5 m across, 20 px per metre up; the full table and its test are in
  POLISH.md, "Scale". Back walls are now **54 px (2.7 m)**, not 40; doors stay 2 tiles wide.
  Vehicles, the bus shelter and the meeting tables are generated from boxes in metres by
  `scripts/gen-scale-sprites.ts` (true 2:1 stairs, exact footprints).
- **Cut-away walls** are code-drawn, not sprites: thin planes (0.18 tile) 26 px high (1.3 m), an `O`
  outlined light cap, faces in the room paint (lit / ×0.86 shade) with a 2 px darker base, one run per
  straight wall, meeting crossing walls at T-junctions. They turn see-through where someone stands
  just behind them. **Doorways**: the wall end thickens into a frame in the wall's own colours (steel
  grey on glass), cap height, outlined on the doorway side, plus a faint threshold strip on the floor.
  No posts above the cap.
- **Contact shadows** (section 4's `*`) are drawn by code for everything that stands on the floor:
  footprint pushed toward +x/+y, round under pots and poles, a strip on the +x/+y side of walls, a
  shaded band at the foot of the back walls, an ellipse under people and the dog. One layer, one
  opacity (overlaps never darken twice). Sprites need not paint their own `*` any more.
- **Floors** (section 11, tightened): one base value, a one-step seam on the two back edges, at most
  three one-step flecks, never a second hue. New additive keys for calm carpets: `+ =` sage
  (`#bdcca5 #afbe97`), `~ ^` library teal (`#5f8a7f #557d72`).
- **Night** (section 9): the city outside takes the full tint (0.52), the office only a light one
  (0.12), so the building reads lit.
- **Scene edge**: ground tiles run past every canvas edge, a haze band blends the ground into the sky,
  a light veil sits the lawn back, and a vignette with feathered edges melts the picture into the page.
- **Crisp code-drawn shapes**: anything drawn in code on the iso canvas (walls, shadows, masks) is
  filled in whole pixels column by column (`iso-pixel.ts`), never with anti-aliased paths.

## 17. Judge fixes, Stream A (2026-12-12)

These rules replace the scale and wall-cap notes in section 16 wherever they conflict.

- **One scale sheet** (`src/web/scale-spec.ts`, tested in `test/scale.test.ts`):
  - **Across:** 1 tile reads as 1 m.
  - **Height, interiors:** 20 px per metre.
  - **Height, street:** calibrated to the person on screen, 28 px = 1.75 m (16 px per metre).
  - **Street objects in person heights:**
    - bus 12 x 2.5 x 3.2 m (about 7.7 persons long);
    - car 4.5 x 1.8 x 1.5 m;
    - van 5.5 x 2 x 2.4 m;
    - bus shelter 1.35 persons;
    - street lamp 4.6 persons;
    - bin 0.5 persons;
    - street trees about 3.9 persons.
- **Generated art.** `scripts/iso-model.ts` is the shared modeller.
  - It draws boxes in tile units on exact 2:1 stairs, with one `O` outline and three-tone faces.
  - The generators are:
    - `gen-street-sprites.ts`: vehicles, shelter, lamps, trees, bins, tree pits;
    - `gen-interior-sprites.ts`: the refurnished rooms' pieces;
    - `gen-entrance-sprites.ts`: the sign and forecourt paving;
    - `gen-scale-sprites.ts`: meeting tables.
  - Wheels are circles in the wheel's own plane, so they project as leaning 2:1 ellipses.
- **Wall caps.** The cap is solid `#fffaf2`. Its camera-facing edge is a `#8c7a66` under-edge. Ink (`#3a2f2a`) goes only on the back silhouette edge. No ink-and-white zipper.
- **Facade.** The cut-away outer walls (the front, +y, and the right, +x) have the same 26 px sill as the partitions.
  - They run on a 4-tile bay grid: the middle two tiles of each bay are windows (a 9 px sill, glass above with a mullion and a 1 px glint).
  - The lobby is a full-height glazed shop front, with the revolving door set into it.
  - A bay of the tall back walls is left solid only when a tall piece stands against it.
- **Red is reserved for errors.**
  - The old coral ramp (`u v w`) is terracotta: `#f2a37a`, `#d8693c`, `#a84a2a`.
  - Honey wood, teal and the library floor follow the colour judge's ramps.
- **Street sort.** Street items sort by foot y, then x. Items in front of the building are drawn after it. Lamp pools are stepped 2:1 ellipses on the ground.
- **One chair family per room** (`src/web/iso-furniture.ts`): executive chairs in the boardroom, meeting chairs in the lobby pod, wooden chairs in the studio and outdoors, task chairs elsewhere.
