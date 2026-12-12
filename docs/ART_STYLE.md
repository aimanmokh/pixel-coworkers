# Bullpen art style

Bullpen is a cosy, lived-in pixel office. All art is original, drawn as text sprites
(`src/web/sprites/*.ts`, format in `format.ts`, colours in `palette.ts`). Reference
sprites: `src/web/sprites/style-demo.ts` (mug, plant, crate). Render any file with
`npx tsx scripts/render-sprites.ts <file>` and look at `assets-preview/<file>.png`.

Do not copy, trace or recreate any existing game, tileset or asset pack, and do not
reproduce a recognisable existing character. General inspiration only.

> **Current projection: 2:1 isometric.** Tiles are 32x16 diamonds; +x runs screen down-right, +y
> down-left; light comes from the top-left, so tops are lightest, the left (+y) face mid and the right
> (+x) face darkest. A sprite's anchor is the top (north) corner of its footprint's floor diamond; a
> w x h footprint is (w+h)*16 px wide with anchor x = h*16. The live art uses the furni palette
> (`furni-palette.ts`). Sections below describe the older top-down sets and will be replaced by the
> full style bible (roadmap M2).

## 1. Grid and perspective (older top-down sets)

- Tile = **16x16 px**. Sprites are drawn at 1x; the game scales up with nearest-neighbour.
- Perspective: **top-down 3/4**. You see the top face *and* the front face. No side faces
  except a 1-2 px shaded sliver on the right of tall, deep objects.
- A footprint of N tiles deep (y) shows a **top face of about 12 px per tile deep**, minus
  1 px; the rest of the sprite height is the front face.
- Front-face heights (outline included):

| Object | Top face | Front face | Total height |
|---|---|---|---|
| Floor rug / mat | whole footprint | 1 px edge | footprint |
| Desk, table, counter | 12 px | 14 px (4 px apron + legs) | 26-28 px |
| Sofa / bench seat | 8 px seat + 6 px back cushion | 8 px | 24 px |
| Low cabinet / crate / printer | 5-6 px | 8-10 px | 16 px |
| Tall cabinet, bookshelf, fridge, rack | 4 px | 24-34 px | 28-38 px |
| Back wall | 3 px cap (lit, `A`) | 29 px wall face | 32 px (2 tiles) |
| Wall decor (frames, clock, shelf) | none | flat, sits on wall face | as listed |

- Overlap is fine and expected: tall things extend **upwards** past their footprint.
- Everything on the floor gets a 1 px ground shadow `*` under the bottom outline,
  extending 1 px to the right (light is top-left).

## 2. Outline

- Every object has a **1 px outline `O`** on its silhouette. No double outlines.
- Corners of round things (mugs, pots, heads) are cut: the outline steps diagonally,
  never a full square corner.
- Inside an object, separate parts with a shade of the object's own ramp (e.g. `u` for
  wood gaps, `e` between leaf clumps, `i` on paper), **not** `O`. Use `O` inside only for
  hard structural breaks (rim of a pot, gap under a lid, a screen bezel).
- Selective outline: on dark objects (monitors, sofas in `J`/`j`) the top-left lit edge
  of the silhouette may use `o` instead of `O` so it does not look heavy.

## 3. Light and shading

- Light comes from the **top-left**. Top faces are the lightest values of the ramp.
- Front faces: one step darker than the top. Right edges/right-facing sides: one more step.
- Use **3 values per material** (light / mid / dark), a 4th only for grain or deep creases.
- One highlight pixel cluster per object (`w`, `M`, `G`, `Y` ...), placed top-left.
- No pillow shading (do not shade every edge darker). No gradients, no dithering except
  carpet fleck and very large flat areas (every-other-pixel, max 1 step).
- Glowing things (screens `D d b`, lamps `Y y`) do not get shadows on their lit side.

## 4. Materials

- **Wood** (`W V U u`): top face `W`, planks separated by single `V` lines running along
  the longest axis; front face `V` with `U` plank gaps; `u` only for the darkest seams and
  under-overhang shadows. Grain = an occasional 2-3 px `V` dash on `W`, never a pattern.
  Nails/screws: single `n` pixels.
- **Fabric** (sofas, chairs, rugs; blues `L l J j`, reds `R r Q`, purple `5 6`): soft
  shapes, cushions separated by a 1 px darker seam, one `L`/`R` highlight on the top-left
  of each cushion, a darker crease row where seat meets back.
- **Metal** (`M m N n`): crisp. Top `m`, front `N`, a 1 px `M` specular line on the top
  edge, `n` on the right edge and under lips. Legs are 1-2 px wide `N` with `n`.
- **Glass / water** (`L` + `w`): `L` fill, two diagonal `w` glints top-left, frame in metal
  or wood. Glass is opaque in the sprite (no alpha), only `*` is translucent.
- **Paper / ceramic** (`w q i`): `w` lit, `q` body, `i` right side / underside.
- **Plants** (`G g E e`): built from round leaf clumps; each clump has a `G` highlight
  top-left, `g` body, `E` lower-right; clumps separated by `e`. Pots in terracotta
  (`R r Q`) or ceramic (`w q i`) with an `O` line under the rim.
- **Screens** (`b d D`): `b` background, code lines as 1 px `d` dashes, cursor/glow `D`.

## 5. Palette rules

Use only `palette.ts` keys. Ramps (light -> dark):

| Ramp | Keys |
|---|---|
| Outline / ink | `O` outline, `o` soft inner line |
| Wood | `W V U u` |
| Wall paint | `A a z` |
| Carpet | `F f v` |
| Kitchen tile | light `K k`, dark `X x` |
| Metal | `M m N n` |
| Greens | `G g E e` |
| Reds / terracotta | `R r Q` |
| Blues / glass | `L l J j` |
| Yellows / brass / light | `Y y c` |
| Paper / ceramic | `w q i` |
| Screen | `D d b` |
| Fixed skin (posters, photos) | `1 2` light, `3 4` deep |
| Purple | `5 6` |
| Ground shadow (translucent) | `*` |
| **Reserved, characters only** | `S s` skin, `H h` hair, `T t` shirt, `P p` trousers, `B` shoes |

Reserved keys are recoloured per person at runtime. Never use them on furniture or decor.
Never use fixed skin `1-4` on characters.

## 6. Animation

- Keep loops short. Default timings (set `fps` on the sprite):

| Action | Frames | fps | Notes |
|---|---|---|---|
| Idle breathe (people) | 2 | 2 | body rises 1 px on frame 2, head follows |
| Walk (each direction) | 4 | 8 | contact, passing, contact (other leg), passing; 1 px bob on passing |
| Type (seated) | 2 | 6 | hands alternate 1 px; shoulders still |
| Write / reach / drink / phone | 2-3 | 4 | hold the key pose longest (repeat that frame) |
| Cheer | 3 | 6 | anticipation (arms down, squat 1 px) -> arms up -> hold |
| Plant / leaves sway | 4 | 2 | crown 0, +1, 0, -1 px; pot never moves |
| Screens, LEDs, lamps | 2-4 | 2-4 | colour swaps only, no movement |
| Pet walk | 4 | 8 | same rules as people |
| Pet sleep | 2 | 1 | 1 px body rise |

- Easing: hold extremes, move quickly through the middle (repeat key frames instead of
  adding in-betweens). Movement per frame is **max 1 px** for idle/secondary motion,
  max 2 px for walk/cheer.
- Squash and stretch: **subtle**, at most 1 px of height change, never change width
  of the head.
- Secondary motion: hair ends, ponytails, ties, leaf tips and tails lag the body by one
  frame. Nothing else moves.
- Every frame of a sprite has the same size and the same anchor. The anchor must stay
  on the same floor pixel; only the body moves above it.

## 7. Characters (16x24 frame)

- Frame 16 wide x 24 tall, anchor **(8, 23)** = between the feet on the floor.
- Proportions (front view, rows y):
  - **Head** skin/hair block x=4..11, y=1..8 (8x8); its outline ring is x=3 and x=12,
    y=0 and y=9.
  - Hair covers y=1..3 and may cover the side columns x=4 and x=11 below that. Hair may
    stick out above/around the outline by 1 px (buns, spikes) but not into the face.
  - **Face area x=5..10, y=4..8 must be plain `S`.** No eyes, mouth, blush or glasses on
    the sprite; the game draws the face in code. Side view: face area x=7..10 (facing
    right), y=4..8. Back view: hair only.
  - Neck hidden; torso `T t` y=10..16 (shirt), arms `T` with `S` hands (2x2), at x=3 and x=12.
  - Trousers `P p` y=17..21, shoes `B` y=22..23 (2 px each foot).
- Characters face down (front), up (back), and right (side). Left is the mirrored right.
- Shading on characters: one step (`s`, `h`, `t`, `p`) on the right side and under the
  head/arms. Outline `O` around the whole figure.
- Seated poses keep the same anchor; the chair is a separate sprite drawn behind or in
  front depending on direction.

## 8. Anchors

- **Anchor = bottom-centre of the object's floor footprint**, in sprite pixels (the
  pixel row under the bottom outline, i.e. `y = height - 1` when the sprite ends with its
  shadow row). For an object whose footprint is W tiles wide, anchor x = `W*16/2` if the
  sprite is exactly the footprint wide.
- Wall decor: anchor = bottom-centre of the item; the game places it on the wall face.
- Desk props (mug, monitor, lamp): anchor = bottom-centre; placed on the desk top.

## 9. Sprite list per artist

Sizes are W x H in pixels. Names are kebab-case and unique across all files.

### Furniture artist (`furniture.ts`)

| Name | Size | Frames | Notes |
|---|---|---|---|
| `desk` | 48x28 | 1 | 3x1 tiles, wood top, metal legs |
| `monitor` | 16x14 | 1 | desk prop, screen area x=2..13, y=2..9 left `b` for code to draw on |
| `monitor-on` | 16x14 | 3 | scrolling `d` code lines, fps 3 |
| `keyboard` | 12x4 | 1 | desk prop |
| `office-chair-back` | 14x18 | 1 | seen from behind (person sits facing up) |
| `office-chair-front` | 14x18 | 1 | seen from the front |
| `boss-desk` | 48x30 | 1 | 3x1, dark wood, drawers, a little paper stack |
| `boss-chair` | 16x22 | 1 | tall leather (`Q`/`r`) chair |
| `bookshelf` | 64x38 | 1 | 4x1 wall shelf unit, books in reds/blues/purples/yellows |
| `cabinet-tall` | 16x64 | 2 | 1x4 filing cabinet; frame 2 = a drawer pulled out |
| `archive-box-shelf` | 48x30 | 1 | 3x1 archive shelf with boxes |
| `server-rack` | 16x38 | 4 | 1x2, blinking LEDs `G`/`y`, fps 4 |
| `terminal` | 16x38 | 2 | 1x2 standing console, screen glow |
| `printer` | 32x20 | 3 | 2x1, paper slides out, fps 4 |
| `kiosk` | 48x30 | 2 | 3x1 help desk |
| `mailbox` | 32x24 | 2 | 2x1 pigeon holes; frame 2 = letter arrives |
| `easel` | 48x36 | 1 | 3x1 art easel with blank canvas (code paints on it) |
| `meeting-table` | 48x40 | 1 | 3x2 round-cornered wooden table |
| `glass-wall` | 16x64 | 1 | 1x4 glass partition with frame |
| `whiteboard` | 48x30 | 1 | wall item, blank `w` area for code |

### Decor artist (`decor.ts`)

| Name | Size | Frames | Notes |
|---|---|---|---|
| `plant-bush` | 16x24 | 4 | sway, terracotta pot |
| `plant-tall` | 16x32 | 4 | tall leafy floor plant, ceramic pot |
| `plant-small` | 10x12 | 2 | desk/shelf succulent |
| `plant-hanging` | 16x20 | 4 | wall/ceiling hanging pot, anchor top-centre |
| `frame-landscape` | 20x14 | 1 | wall picture (original abstract landscape) |
| `frame-portrait` | 12x16 | 1 | wall picture, abstract/pet, no real person |
| `wall-clock` | 14x14 | 1 | face blank-ish; code draws hands |
| `wall-shelf` | 32x12 | 1 | shelf with books and a small plant |
| `window` | 32x28 | 2 | wall window, frame 2 = night |
| `notice-board` | 32x22 | 1 | cork board `c`/`y` with pinned notes |
| `coat-rack` | 16x32 | 1 | metal stand |
| `floor-lamp` | 12x32 | 2 | frame 2 = on (`Y` glow) |
| `mug` | 11x12 | 2 | frame 2 = steam |
| `paper-stack` | 10x8 | 1 | desk prop |
| `trash-bin` | 10x12 | 1 | metal mesh bin |
| `water-cooler` | 14x30 | 2 | bubble animation |
| `build-light` | 8x8 | 3 | green / yellow / red lamp |

### Lounge and kitchen artist (`lounge.ts`)

| Name | Size | Frames | Notes |
|---|---|---|---|
| `sofa` | 48x28 | 1 | 3x1, fabric, 3 cushions |
| `armchair` | 20x26 | 1 | matching fabric |
| `coffee-table` | 32x18 | 1 | low wooden table |
| `bench` | 48x20 | 1 | waiting bench (3 tiles; repeated for longer) |
| `rug-round` | 48x32 | 1 | lounge rug, flat |
| `kitchen-counter` | 64x34 | 1 | 4x1 counter with sink and cupboards |
| `coffee-machine` | 16x20 | 4 | counter prop, steam + drip when busy |
| `fridge` | 20x40 | 1 | tall metal fridge with magnets |
| `kitchen-table` | 32x26 | 1 | 2x1 small table |
| `kitchen-chair` | 12x18 | 1 | wooden chair |
| `snack-shelf` | 16x20 | 1 | jars and fruit |

### Tiles artist (`tiles.ts`) — all 16x16 unless noted, anchor (8, 16)

| Name | Frames | Notes |
|---|---|---|
| `floor-carpet` | 1 | seamless, subtle `F` fleck |
| `floor-carpet-b` | 1 | variant to break repetition |
| `floor-wood` | 1 | planks for boss office / lounge |
| `floor-tile-check` | 1 | kitchen checker, 2x2 checks of 8 px `K`/`X` |
| `wall` | 1 | 16x32, wall face with 3 px cap and `z` baseboard |
| `wall-corner-left`, `wall-corner-right` | 1 | 16x32 ends |
| `wall-divider` | 1 | 8x16 low partition (vertical run) |
| `door` | 2 | 16x32, frame 2 = open |
| `floor-shadow-edge` | 1 | 16x4 `*` strip under walls |

### People artist (`people.ts`) — all 16x24, anchor (8, 23), reserved keys only

| Name | Frames | Notes |
|---|---|---|
| `person-idle-down` / `-up` / `-side` | 2 | breathe |
| `person-walk-down` / `-up` / `-side` | 4 | walk cycle |
| `person-sit-type-up` | 2 | at desk, back view, hands on keyboard |
| `person-sit-idle-down` | 2 | seated facing viewer |
| `person-sit-side` | 2 | seated, side view |
| `person-write-up` | 3 | writing on whiteboard, arm raised |
| `person-reach-up` | 2 | reaching into a shelf/cabinet |
| `person-cup-down` | 3 | sip from mug |
| `person-phone-down` | 2 | phone at ear |
| `person-carry-box-down` / `-side` | 4 | walking holding a box |
| `person-hold-folder-down` | 2 | folder at chest |
| `person-cheer-down` | 3 | arms up |
| `person-chin-down` | 2 | thinking, hand on chin |
| `person-facepalm-down` | 2 | hand on face (keep face area x=5..10 free on frame 1) |
| `hair-*` overlays | 1-2 | optional 16x12 hair styles (`H h`) placed on the head: short, bob, bun, curly, ponytail, buzz |

### Pet artist (`pet.ts`) — office dog or cat, 16x16, anchor (8, 15)

| Name | Frames | Notes |
|---|---|---|
| `pet-idle-down` | 2 | tail wag / breathe |
| `pet-walk-down` / `-up` / `-side` | 4 | walk cycle |
| `pet-sit-side` | 2 | ear twitch |
| `pet-sleep` | 2 | curled up, 1 px rise, fps 1 |
| `pet-bed` | 1 | 20x12 round cushion |
| `pet-bowl` | 1 | 10x6 food bowl |

## 10. Checklist before handing in

1. `npx tsx scripts/render-sprites.ts <file>` prints `(valid)`.
2. Silhouette readable at 1x; no stray single pixels outside the outline.
3. Light top-left everywhere; ramps used in order; no reserved keys outside characters.
4. Animation: same size every frame, anchor fixed, max 1 px idle motion, loops cleanly.
5. Original work, no copied or traced art.
