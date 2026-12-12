# Chibi v2: anime-style people for the 2x world (prototype for approval)

The proposal is bigger, more detailed people for a world that is being redrawn at 2x (iso tiles go
from 32x16 to 64x32), in an **anime-game chibi** style. It is a prototype only: nothing is
registered in the game, and the live v1 library ([CHARACTERS.md](CHARACTERS.md), [CHIBI.md](CHIBI.md))
is unchanged. All art is original and drawn natively at the new size. None of it is upscaled,
and no specific anime, game, character or sprite pack is copied.

- Art: `src/web/sprites/chibi2-proto.ts` (`CHIBI2_PROTO`, `CHIBI2_ANCHORS`) and
  `src/web/sprites/chibi2-proto/` (`kit.ts`, `head.ts` with the head and faces, `hair.ts` with hair,
  tudung, cap and glasses, `body.ts`, `tops.ts`)
- Sheet: `npx tsx scripts/chibi2-sheet.ts` writes `docs/art/chibi2-proto.png` and
  `docs/art/chibi2-proto.gif`, a 3 s loop of the office scene on 64x32 tiles

![chibi v2 sheet](art/chibi2-proto.png)

## 1. Proportions, frame and anchor

| | v2 (2x world) | v1 (today) |
|---|---|---|
| Frame | **48 x 56** | 24 x 32 |
| Anchor | **(24, 55)** = floor between the feet (row 55 is the shadow) | (12, 31) |
| Standing height | **~52 px** (hair top near row 2, sole on row 54) | 28 px |
| Heads tall | **~1.75** (head with hair about 30 px) | ~2.2 |
| Head box | **28 x 26**, top-left (10, 6) at rest | 14 x 12, (5, 5) |
| Neck point | head + **(14, 26)** = (24, 32) | head + (7, 12) |
| Hip point | **(24, 44)**, standing and seated | (12, 24) |
| Width with arms | 26 px (narrower than the 28 px head) | 14 |
| Eyes | **5 x 7**, iris in 2 tones, 2x2 highlight, pupil, lower glint | 2 x 3 |

Each character has about 4x as many pixels as in v1. In the 2x world its in-world size is about the
same as today: 52 px against v1's 28 px x 2 = 56 (sheet section 4). The extra pixels go to the face, eyes and hair.

## 2. What makes it read as anime

- **Eyes:** tall 5x7 eyes take about a third of the face height. They have a thick dark top lid
  with a flick at the outer corner, a coloured iris (dark `#` at the top, light `@` below; each look
  picks an iris colour), a 2x2 highlight top-left, a pupil, a small second highlight and a lower
  glint. Expressions change the eye shape as well as the mouth: happy eyes are upturned arcs,
  asleep eyes are soft downturned curves, focused eyes have half lids and flat brows, and worried
  raises the inner brows.
- **Face:** a one-pixel nose, a tiny 2 px mouth that opens into a small "D" shape, a soft 3-4 px
  blush, and a slightly pointed chin turned toward the facing side.
- **Hair:** angular clumps and spikes. A broken **shine band** of light pixels follows the crown,
  with highlight clumps above it. Pointed **bangs** fall onto the top lid, and **side locks** frame
  the face. A dark strand line runs down every bang and back clump. There are four tones plus the
  shine (`: ^ H h =`). Bold anime colours (pink, blue, silver, gold) sit alongside natural ones.
- **Tudung:** the same rendering: a clean drape over the shoulders, a shine band across the crown,
  soft fold lines and an inked face opening.
- **Body:** small and simple under the big head, cel-shaded in three tones (`T t +`, `P p ~`, skin
  `S s !`). Arms are 4 px and kept apart from the torso by ink, with crisp outlines. The composer adds
  a bold near-black outer outline round the whole silhouette.
- **Timing:** snappy. The walk squashes 2 px on contact (head 3) and rises 1 px on the passing frame.

## 3. Changes to the contract compared with v1

| | v1 | v2 |
|---|---|---|
| Body frame / anchor | 24x32 / (12, 31) | **48x56 / (24, 55)** |
| Head-layer crop | 18x18, anchor (2, 3) | **40x48, anchor (6, 8)** (room for spikes, long hair, the drape) |
| Torso-layer crop | 16x10, anchor (8, 2) | **28x16, anchor (14, 2)** |
| Lower-layer crop (skirts) | 16x8, anchor (8, 2) | about 28x14, anchor (14, 2) (not drawn yet) |
| `NECK_OFFSET` | (7, 12) | **(14, 26)** |
| Faces | 18x18 head-layer tables | **head-box tables (28x26)**, same expression keys; the composer adds the head point |
| Recolour keys | `S s H h T t P p B J j A Y Z` | the same, plus `: ^ = + ~ ! $ @ #` for the extra tones, the shine, glasses frames and the iris |
| Outline | inside each part | each part keeps its ink, and the **composer adds a final outer-outline pass** so the silhouette always reads |
| Headwear rule | cap over any hair | spiky styles switch to a flat variant under a cap (`short-flat`) |

The anchor tables are still generated from the same frame specs as the bodies, so the "glued by
construction" property carries over.

## 4. Scale in the 2x world, and what else must change

The 2x furniture does not exist yet. In sections 4 and 5 of the sheet, today's door, chair, desk,
plant, sofa and bookshelf are drawn **nearest-neighbour 2x as stand-ins** (marked "1x art shown at
2x (stand-in)"), and so is today's v1 chibi.

- **Furniture:** at 2x a v2 person stands in the same relation to every piece as v1 does today. The
  desk reaches the chest, the plant comes to about shoulder height, and the bookshelf is taller than a person.
  Nothing needs resizing beyond the 2x redraw itself.
- **Doors:** today's doorway opening is 26 px, 52 px at 2x, which is exactly a v2's height and
  already shorter than v1 (28). The 2x doors should get the style bible's 38 px opening, which is
  **76 px at 2x**.
- **Seated people:** keep the v1 rule. The hips stay at the standing hip row, 11 px above the floor
  point in the 48x56 frame (v1: 7 px; the v2 legs are proportionally longer). The chair cushion of a
  2x chair should sit at that height, and `SEAT_OFFSET` stays (0, 0) unless the new chairs differ.
  In the scene the seated worker's head and shoulders show above the 2x chair back, as they do today.
- **Camera and hit box** (`main.ts`): `FIGURE_MID` 16 → **28** and `FIGURE_TOP` 30 → **54**.
  The hit-box half width grows from 9 to about 16.
- **Bubbles and effects** (`overlay.ts`): `HEAD_LIFT` 30 → **54** (standing and seated) and
  `EFFECT_LIFT` 31 → **56**. These are screen offsets from the feet, so they scale with the
  projection.
- **Projection** (`iso-proj.ts`): the tile size doubles. People stay anchored at their feet, so the only
  people-side change is the bigger frame. `projectWorld` gives the feet, and the composer still puts
  `FEET` on them.
- **Cache:** composed canvases are 2.8x larger (48x56 against 24x32). The 2,000-entry LRU uses
  about 21 MB of RGBA instead of 6 MB, so drop it to 1,000 entries if memory matters.

## 5. Estimate for the full redraw

The machinery is reusable: frame specs, generated anchor tables, the limb renderer, the legs, and
now a shape-and-shade hair engine. The v2 work is mostly art:

| Work | Size |
|---|---|
| Port the contract (frame, crops, neck offset, faces as head-box tables, outer-outline pass in `compose.ts`, new keys in `look.ts` ramps incl. iris colours); tests | ~1.5 days |
| Bodies: slim and broad builds, all 29 poses re-posed at 2x (arm offsets scale x2 plus hand-tuning), props redrawn at 2x | ~3 days |
| Hair: 10 styles + tudung in both views on the engine, hand-tuned (bob, ponytail, swept still to do) | ~2 days |
| Tops (blazer, skirt and dress layers), accessories (beard, headphones, pencil, lanyard, tie, pen) at 2x | ~1.5 days |
| Faces: the 5 remaining expressions (thinking, frustrated, surprised, tired, yawn) | ~0.5 day |
| Runtime constants (camera, bubbles, hit box, seat height vs the new chairs) after the 2x world lands | ~0.5 day |
| **Total** | **~9 working days**, after the 2x furniture has fixed chair and desk heights |

## 6. Open questions for the user

1. Is the anime direction right? Tall coloured eyes, a shine band, pointed bangs and side locks,
   and bold hair colours (pink, blue, silver, gold) mixed with natural ones. How often should the
   bold colours appear?
2. Should iris colour be its own trait (any colour), or follow the hair colour?
3. Proportions: about 1.75 heads at 52 px in a 48x56 frame, or an even bigger head?
4. Should the tudung drape over the shoulders and upper arms as shown, or be shorter so more of
   the top shows?
5. Spiky hair loses its spikes under a cap (a flat variant). Is that acceptable?
6. Door openings in the 2x world: 76 px (the style bible's 38 x 2)?
