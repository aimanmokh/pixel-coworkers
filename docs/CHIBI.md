# Chibi people (prototype for approval)

A proposal to redraw the people as cute chibi characters with smoother animation. All art is
original and drawn as text pixel maps like the rest of Bullpen. It keeps the approved layered system
from [CHARACTERS.md](CHARACTERS.md): builds, outfits, hair (tudung included), lanyards in the team
colour, type cues, faces with the sweat drop, and the recolour keys `S s H h T t P p B J j A Y Z`.

- Art: `src/web/sprites/chibi-proto.ts` (`CHIBI_PROTO`, not registered in the game) and
  `src/web/sprites/chibi-proto/` (`kit.ts`, `body.ts` and `layers.ts`)
- Sheet: `npx tsx scripts/chibi-sheet.ts` writes `docs/art/chibi-proto.png` and
  `docs/art/chibi-proto.gif`, an animated 4 s loop of the scale scene at 2x
- Contact sheet: `npx tsx scripts/render-sprites.ts chibi-proto`

![chibi sheet](art/chibi-proto.png)

## 1. Proportions

| | Chibi | Today |
|---|---|---|
| Standing height | **26 px** body (rows 5–30), **28 px** with hair | 34 px (36 tall) |
| Head box | **14 x 12** (outline included) | 12 x 10 |
| Heads tall | ~2.2 (2.0 counting the hair) | ~3.4 |
| Face | eyes **2x3** with a glint pixel, 2+1 px blush, 1 px mouth (2x2 when open) | 1x2 eyes |
| Body | 5 rows of top, 2 rows of trousers, 3 px stubby legs, 2-row shoes with the toe toward the facing side | |
| Widths with arms | slim 13, average 14 (equal to the head), broad 16 | 15 / 16 / 18 |

The rows at rest are: hair volume 3–4, head 5–16, top 17–21, trousers 22–23, legs 24–27, shoes
28–29, sole outline 30 and shadow 31. The torso is narrower than the head on purpose. That is what
makes them read as chibi, and a small body keeps every build readable at 1x.

## 2. Frame and anchors

- **Frame 24 x 32, anchor (12, 31)** = the floor between the feet; the ground shadow is row 31.
  The frame keeps the 24 px width, so the runtime's x placement and mirroring (sw / nw) do not change.
  Rows 0–2 are headroom for the walk's up frame, the cap and buns.
- **Head box top-left at rest (5, 5).** Head layers (hair, headwear, glasses, face) use an
  **18 x 18 crop, anchor (2, 3)**, the same idea as today with a crop 2 px wider.
- **Neck point = head + (7, 12) = (12, 17).** Torso layers (tops, lanyard) use a
  **16 x 10 crop, anchor (8, 2)**.
- **Hip point (12, 24)** standing and (12, 27) seated. In the full redraw the skirt and dress layers
  hang from it.
- Per-frame tables `CHIBI_ANCHORS[name] = { head[], neck[], hip[] }` come from the same specs that
  build the bodies, so the layers are glued by construction. That is the anchors.ts contract.

### What changes in the anchor contract (people/anchors.ts)

| | Today | Chibi |
|---|---|---|
| Body frame / anchor | 24x40 / (12, 39) | **24x32 / (12, 31)** |
| `HEAD` at rest, seated | (6, 5), (6, 13) | **(5, 5), (5, 8)** |
| Head box | 12x10 | **14x12** |
| `NECK_OFFSET` | (6, 10) → neck (12, 15) | **(7, 12)** → neck (12, 17) |
| Head-layer crop | 16x18, anchor (2, 3) | **18x18, anchor (2, 3)** |
| Torso-layer crop | 24x16, anchor (12, 1) | **16x10, anchor (8, 2)** |
| `HIP` | feet (12, 39); overrides for jumps | **hip point (12, 24)**, follows the walk bob |
| Tall variant | duplicate row 33 twice (+2 px) | duplicate one leg row (+1 px), or drop it: chibis read as the same height |
| Faces | 1x2 eyes at x 8 / 11 (16x18 crop) | 2x3 eyes at head (6–7, 5–7) and (10–11, 5–7), blush row 8, mouth (9, 9) |
| Seated position | sprite anchor on the chair tile centre | anchor at **tile centre + (3, −8)** for a desk chair seen from behind (mirrored for front chairs): seated chibis are 23 px tall and would otherwise vanish behind the 28 px chair back |

`MARKER` and `PAIR_POINT` move with the new arm art. `HIDDEN_BY_HAIR` stays (the glasses temple
is hidden in ne under the tudung and long hair).

## 3. Animation

| Anim | Frames | fps | Motion |
|---|---|---|---|
| idle | **4** (was 2) | 4 | breathe out (shoulders and head down 1 px), the head sways 1 px toward the face, breathe in, sway back: the head traces a small loop |
| walk | **8** (was 4) | 12 | contact, **squash** (body down 1, head down 2 so the chin sinks into the shoulders), passing (the back foot lifts 2), **up** (body up 1), then the other foot. Arms swing against the legs; the near arm crosses the belly |
| sit | 2 | 2 | breathe |
| sit-type | **4** (was 2) | 8 | hand up / both down / other hand up / both down. In ne only the elbows show, the way you see a typist from behind |

At 12 fps, eight walk frames cover one stride in 0.67 s. That is about 1.5 tiles per second at
the current walk speed. The runtime should advance the walk frame by distance walked (one frame per
2 px) rather than by time, so feet never slide. Blinks stay code-driven (120 ms, eyes become 2x1 on
row 7).

## 4. Faces

The sheet draws faces as sprites (`chibi-face-*`) only to show the look. In the game they stay
**code-drawn pixel tables**. `CHIBI_FACE_PIXELS` in `layers.ts` holds them in head-box coordinates,
ready to replace the tables in `src/web/people/faces3q.ts` with the same `Expression` keys. The
prototype has neutral, blink, happy (^ ^ and an open smile), worried (raised brows, wavy mouth, **sweat
drop**), focused (brows down, half lids, flat mouth), asleep (closed lids and a small "z"; the game
keeps drawing Zz) and talking (2 frames). The rest (thinking, frustrated with the anger mark,
surprised, tired, yawn) map one to one. In the ne view only the marks outside the head show.

## 5. Scale check (sheet section 6)

- Next to today's furni, a chibi's shoulders reach the desk top (today it is hip height) and the
  fern is taller than a chibi. It reads as "small cute people in a real office", which suits the
  sims look. **No furniture change is needed.** If we want hip-height desks later, scale the desk
  height by about −4 px. It is optional.
- Seated chibis need the seat offset above, or the chair back hides them (sheet section 6, the desk worker).
- Doors (38 px) and walls (40 px) now dwarf people slightly more, which helps readability.

## 6. Estimate for the full redraw

The prototype already has the machinery: parametric legs that always reach the floor (walk bob
for free), arm states, generated anchor tables and the sheet. What remains:

| Work | Size |
|---|---|
| Port the contract (new anchors, crops and seat offset in the composer; faces3q tables; tests) | ~1 day |
| Core anims for slim and broad (walk, sit, sit-type), seated lower body per build, ne arm variants | ~1 day |
| Hair: 6 more styles (curly, bob, bun, buzz, ponytail, swept) x 2 views | ~1 day |
| Outfits: shirt, blazer, skirt, dress (hip layer); accessories: headphones, pencil, pen, tie, beard | ~1 day |
| The 25 other poses (gestures, props, seated reactions, pairs) as arm and leg states | ~2–3 days |
| **Total** | **~6–7 working days**, about 200 body frames for the average build plus ~60 for slim and broad |

## 7. Questions for approval

1. Proportions: 2.2 heads, 14x12 head, 28 px with hair in a 24x32 frame?
2. Smoother motion: 4-frame idle, 8-frame walk with squash and bounce at 12 fps, 4-frame typing?
3. Keep today's furniture size, with desks at chest height and a seat offset for seated chibis?
4. Drop the tall variant, or keep it at +1 px?
5. Blush on every calm face (cuter), or only on happy?
