# Bullpen characters — design sheet (M2, for approval)

The people are the product: each one is an AI coding agent, and you should be able to tell at a glance
who is who, who is working, who is stuck and who needs you. This document defines the layered
character system the M3 redraw will follow. The prototype is in `src/web/sprites/char-proto.ts`
(not registered in the game), and the sheet `docs/art/characters.png` is rendered by
`npx tsx scripts/character-sheet.ts`.

![character sheet](art/characters.png)

## 1. Scale and proportions

| | Value | Why |
|---|---|---|
| Standing height | **34 px** (sole to top of head), **36 px** tall variant | Style bible §6: a 38 px doorway under a 40 px wall; furni desk top sits at hip height, plant at shoulder height (sheet §5) |
| Frame | **24 x 40**, anchor **(12, 39)** = floor between the feet | 5 rows of headroom for the tall variant, buns and curls, and later a raised hand. On-screen size is the same as a 24x36 frame; only the empty space differs |
| Head box | 12 x 10 px (outline included), top-left at **(6, 5)** at rest | Same head for every build, so hair, accessories and faces are shared |
| Proportions | ~3.4 heads (~3.1 with hair) | Shoulders wider than the head, legs longer than the torso: reads as adults |
| Widths | slim 15, average 16, broad 18 px across the shoulders | Silhouette differences that survive 1x |

**Why not 6.5–7 heads:** at 34 px a 7-head figure has a 5 px head. There is then no room for eyes,
brows and a mouth, and faces carry the most important state (focused, stuck, waiting on you).
About 3.4 heads gives adult proportions and a 9x8 face. The style bible asks for 3.1.

## 2. The layer stack

Every person is composed from layers drawn in this order (sheet §2):

| # | Layer | Crop / anchor | Examples |
|---|---|---|---|
| 1 | **Body base** (by build, by view, by animation frame) | 24x40, anchor (12, 39) = feet | skin, trousers `P p`, shoes `B`, a plain top `T t`, forearms `Y Z`. **No hair.** |
| 2 | **Lower outfit** | 24x20, anchor (12, 19) = feet | skirt / dress |
| 3 | **Torso outfit** | 24x16, anchor (12, 1) = neck point | collar and placket, hood and drawstrings, blazer V and lapels |
| 4 | **Torso accessories and cues** | same | lanyard, tie (boss), pocket pen (reviewer) |
| 5 | **Beard** | 16x18, anchor (2, 3) = head-box top-left | drawn under the hair so sideburns join |
| 6 | **Hair / headwear** | same | 8 styles plus tudung |
| 7 | **Glasses** | same | drawn *before* the face so the eyes sit on the lenses |
| 8 | **Face** (se only) | head-local pixel table | 10 expressions + blink |
| 9 | **Head accessories** | same | headphones, cap, pencil |

Layers never contain each other's pixels. The body is bald on purpose (the audit found short hair
baked under every hairstyle).

**Deformations are row operations on the composed frame**, so every layer follows the body for free:

- **breathe** (idle frame 1): delete the *waist row* 24 and add an empty row on top. The upper
  body settles 1 px into the hips. Rule: in torso and lower layers row 24 equals row 25.
- **tall**: duplicate the *stretch row* 33 twice and drop the two top rows. Legs get 2 px longer.
  Rule: row 33 equals row 32 in every layer, and skirts end above it, so tall people show more leg.

## 3. Body base

- **Builds:** `slim`, `average`, `broad`. Same head, same neck point (12, 15), same feet anchor.
  Torso widths 7 / 8 / 10 px between the arms, legs 3+3 / 3+4 / 4+5 px.
- **Height:** `short` (34 px, the drawn base) or `tall` (36 px, from the stretch-row rule). In M3
  the tall variant is baked at atlas load, so no extra art is drawn.
- **Rows at rest:** head 5–14 · shoulders 15 · sleeves 16–19 · forearms 20–23 (row 23 = hem of
  the top) · hands and hips 24–25 · 26 hand outline · 27 crotch · legs 28–35 · shoes 36–37 · 38
  sole outline · 39 shadow.
- **Views:** `se` (3/4 front, facing screen down-right) and `ne` (3/4 back, facing up-right). The
  game mirrors them for sw and nw. In se the ear and the side of the body are on screen-left and
  the face is pushed right. In ne the ear and a sliver of cheek are on screen-right.
- **Feet:** staggered by one row (near foot lower), and the toes point the way the person faces.

## 4. Outfits

An outfit is **one overlay plus a recolour rule for the body**. The overlays are centred on the
neck point, so they work on every build without per-build art.

| Outfit | Overlay | Body recolour |
|---|---|---|
| Tee | crew neckline | short sleeves: `Y Z` = skin |
| Collared shirt | white collar points, placket, buttons, breast pocket | long sleeves: `Y Z` = `T t` |
| Hoodie | hood bunched behind the neck (se) / lying on the back (ne), drawstrings, kangaroo pocket | long sleeves |
| Blazer | shirt V (`T`), lapels and pocket flaps (`j`), buttons | body `T t Y Z` → `J j J j` (jacket colour); the overlay's `T` = shirt |
| Skirt | A-line skirt `J j` from the waist row to above the knee | `P p` = tights or skin |
| Dress | the skirt layer with `J j` = the top colour | `P p` = tights or skin |

Planned for M3 (same mechanism): cardigan (open `J` over a tee), polo, overalls, sweater vest.

## 5. Hair and headwear (layer 6)

The prototype has short crop, long, bun, curls, bob, buzz, tudung, plus *bald* (no layer). M3 adds
**ponytail** and **side-swept / quiff**, which makes 8 hair styles plus the tudung.

Rules: hair never covers the face zone (head-layer x 6–12, y 6–11) except a strand at x 12 on the far
cheek in 3/4. It may add 1–2 px of volume outside the head outline and must cover the head's own
outline where it overlaps.

**Tudung** lives in the hair layer, not the outfit layer. It replaces hair completely, wraps the
neck and drapes over the shoulders, while any outfit can still be worn underneath. Its colour is the
hair key `H h`, chosen from a scarf ramp instead of hair colours. Beards and caps are never picked
with it.

## 6. Accessories

| Accessory | Layer | Colour | Notes |
|---|---|---|---|
| Glasses | 7, before the face | rims `k`, lenses `U` | The eye pixels sit on light lenses. Dark rims next to dark eyes read as sunglasses (tried and rejected) |
| Beard | 5 | `H h` | the face draws the mouth on top |
| Headphones | 9 | band `k l`, cups `A` | |
| Cap | 9 | `A` | brim points the way the person faces; never with tudung or bun |
| Lanyard + ID card | 4 | strap `A`, card `W g i` | the lead's mark |

## 7. Recolour keys

People keep the runtime keys and add four. They override furni letters in the people palette
(style bible decision D2: `PERSON_PALETTE` = furni `O o *` and accents + these keys).

| Key | Meaning | Default source |
|---|---|---|
| `S s` | skin light / shade | skin ramp (6) |
| `H h` | hair, or scarf for tudung | hair ramp (6 natural + 2 dyed, rare) / scarf ramp (7) |
| `T t` | top (tee, shirt, hoodie, dress; the shirt under a blazer) | top ramp (10) |
| `P p` | trousers, or tights / bare legs under a skirt | bottoms ramp (6) |
| `B` | shoes | 4 |
| `J j` | **new**: outer layer (blazer) or skirt | outer ramp (6) / bottoms ramp |
| `A` | **new**: accent (lanyard, cap, headphone cups, boss tie) = team colour for leads | accent ramp (7) |
| `Y Z` | **new**: forearm (skin for short sleeves, the sleeve colour for long sleeves) | set by the outfit |

Shades are **hand-picked pairs** in the furni hues (see `scripts/character-sheet.ts`: `SKINS`,
`HAIRS`, `SCARVES`, `TOPS`, `BOTTOMS`, `OUTERS`, `ACCENTS`). They replace `shade(hex, 0.78)`, whose
muddy darks were part of the "two palettes on screen" complaint.

## 8. Deterministic choice per session

`lookFor(sid)` (implemented in the sheet script, sheet §6) gives each trait its own salted hash,
`hash(sid + ':build')`, `hash(sid + ':hair')` and so on. Adding an option to one table therefore
reshuffles only that trait, never the whole person.

| Trait | Weights |
|---|---|
| Build | slim 35 · average 45 · broad 20; tall 30 % |
| Outfit | tee 26 · shirt 22 · hoodie 20 · skirt 14 · dress 10 · blazer 8 (the boss always wears one) |
| Hair | short 20 · long 14 · curly 12 · bob 12 · tudung 12 · bun 10 · buzz 10 · bald 4 |
| Glasses | 28 % |
| Beard | 18 %, never with tudung |
| Headphones / cap | 10 % / 8 % (exclusive; no cap with tudung or bun) |
| Colours | one pick per ramp; dyed hair 8 % |

Gender is not modelled. Every combination is allowed except the exclusions above, which keeps the
code simple and the office varied.

## 9. Role looks

| Role | Look | Reads as |
|---|---|---|
| **Boss** (you) | fixed look: tall, blazer in walnut `J`, white shirt, **mustard tie** (`A`), silver short hair, brown shoes | the only blazer-and-tie person in the room, next to the walnut desk |
| **Lead** (main session) | own look + **lanyard in the team colour** (`A` = team), top in the team hue | "has a badge" |
| **Hires** (subagents) | own build, skin and hair; **top = a lighter step of the lead's hue** (style bible §7); plus one type cue | "same team, junior" |
| ↳ `Explore` | cap in the team colour | scout |
| ↳ `Plan` | yellow pencil behind the ear | planner |
| ↳ `code-reviewer` (and other `*-reviewer` types) | glasses + red pen in the breast pocket | reviewer |
| ↳ `general-purpose` / unknown | no cue | baseline |
| ↳ later | `*-build-resolver` gets a wrench in the back pocket; `doc-updater` gets a book under the arm | one small prop each |

## 10. Faces at 3/4 (se only; ne shows no face)

Coordinates below are **head-layer coordinates**: the 16x18 crop in which the head box starts at
(2, 3). Subtract (2, 3) for coordinates relative to the head box. **Eyes are at x 8 and x 11**, rows 7–8
(1x2). The near eye sits 3 px from the ear and the far eye 1 px from the far cheek, which is what
makes the head read as turned. Brows are on row 6, the mouth on row 10 at x 9–10, cheeks on row 9 at
x 7 and 12. Ink is `O`, a soft mouth is skin shade `s`, the open mouth inside is `w`, blush is `u`.

| Expression | Recipe (sheet §4) | Driven by (`mood.ts`) |
|---|---|---|
| neutral | 1x2 eyes, 2 px soft mouth `s` | idle |
| focused | lids down (eyes 1 px on row 8), flat brows, firm mouth | working |
| thinking | eyes up and to the right, one raised brow, mouth pulled aside | `think` |
| happy | closed smiling eyes (^ ^), open smile, blush | success reaction |
| **worried** | raised inner brows, small "o" mouth, **blue sweat drop** outside the head | **waiting on you** (new: the audit found no worried look) |
| frustrated | brows angled into the eyes, down-turned mouth, **red anger mark** on the hair | fail streak |
| surprised | tall eyes, brows up, round open mouth | surprise reaction |
| tired | heavy lids `s`, eye bags, flat mouth | late or long session |
| asleep | closed eye lines, small mouth; "Zz" drawn in code | asleep (replaces the face-less head-down sprite) |
| talking | 2 frames: closed `s` / open `O` + `w` | handover, chat, and the waiting-on-you call-out |

Each expression has a **blink**: the 1x2 eyes become 1 px on row 8 for 120 ms (the existing
`blinking()`). Expressions that already show closed eyes ignore blink. At 1x the sweat drop and the
anger mark carry the meaning, and the brows confirm it. Faces stay code-drawn pixel tables in
`face.ts` (`isoFace(face, blink)`, head-local), so expressions remain live.

## 11. Per-frame head anchor table (replaces `FACE_BOB` and `ISO_HAIR_OFFSET`)

One table per body sprite gives the **head-box top-left for each frame**. Hair, headwear,
glasses, beard, face and head accessories are all drawn at that point. Torso layers follow the
**neck point**, which is head + (6, 10) unless the pose overrides it. The table takes the place of two
hand-kept lists that drifted apart, and gives one value per pose instead of a face bob plus a hair
offset.

```ts
// src/web/sprites/people-anchors.ts (M3)
export const HEAD: Record<string, readonly (readonly [x: number, y: number])[]> = {
  'person-idle-se':      [[6, 5], [6, 6]],          // breathe
  'person-walk-se':      [[6, 5], [6, 4], [6, 5], [6, 4]], // passing frames rise 1 px
  'person-sit-se':       [[6, 13], [6, 14]],        // seated: head 8 px lower
  'person-sit-type-se':  [[6, 13], [6, 13]],
  'person-sleep-desk-se':[[8, 17], [8, 17]],        // head down on the arms: face 'asleep', no brows
  'person-cheer-se':     [[6, 6], [6, 4], [6, 4]],  // squat, jump, hold
  // ...one row per sprite; ne uses the same numbers unless the head turns
};
export const NECK_OFFSET = [6, 10] as const;
```

- **Tall:** subtract 2 from y for every row above the stretch row (heads and necks always are).
- **Mirror (sw, nw):** x' = 24 − x − 12. Layers are mirrored together with the body.
- **Seated reactions** move only the head and arms (the anchor table), never the seat pixel.
- The table is validated in a test: every body sprite has an entry with one value per frame.

## 12. Animation list for M3 (every pose in se and ne)

| Animation | Frames | fps | Notes |
|---|---|---|---|
| idle (breathe) | 2 | 2 | waist-row rule |
| walk | 4 | 8 | contact, passing, contact, passing; 1 px rise on passing |
| carry walk (box / folder) | 4 | 8 | the box stays in front in ne too (the audit found it vanishes) |
| sit idle | 2 | 2 | |
| sit type | 2 | 6 | hands alternate 1 px |
| read (standing / seated, paper or file) | 2 | 3 | page turn on frame 2 |
| write on board | 3 | 4 | reach, write, write |
| phone | 2 | 3 | |
| drink | 3 | 4 | hold, sip, sip |
| eat | 3 | 4 | |
| stretch | 3 | 3 | |
| wave | 2 | 4 | |
| point (plan / design / browse at a screen or board) | 2 | 3 | replaces "pointing at the sky" |
| cheer | 3 | 6 | squat, arms up + jump, hold |
| think (hand on chin) | 2 | 2 | |
| facepalm | 2 | 3 | hand stays off the face zone on frame 1 |
| hold paper / report | 2 | 2 | |
| **raise hand — needs you** (standing and seated) | 2 | 4 | strongest pose in the game; with the amber marker |
| sleep at desk | 2 | 1 | face `asleep` |
| ping-pong swing | 3 | 6 | |
| hang coat | 2 | 3 | |
| **pairs:** handover | 3 | 4 | two people lined up 1 tile apart |
| **pairs:** high-five | 3 | 6 | |
| **pairs:** face-to-face chat with nod | 2 | 2 | talking face on the speaker |

That is 22 single poses x 2 views (about 120 body frames per build). Builds share every overlay, so
the body art is the only thing drawn three times. The alternative is to draw the body once and make
the slim and broad builds as column operations; it would save art, but the prototype shows that
broad needs real shape (wider arms and legs). **Recommendation: draw 3 builds for idle, walk, sit
and type, and use average plus a column stretch for the rarer poses.**

## 13. Runtime (M3 notes)

- `Figure` gains `look: Look` (from `lookFor(sid)`, the role and the team). `paletteFor` and
  `teamPalette` become the colour part of `lookFor`.
- The atlas composes and caches **one canvas per (look, body sprite, frame)**: draw the layers
  with per-layer recolours, then apply the row operations. Cache it with an LRU of about 2,000
  frames. Faces are drawn live on top from the head table.
- `iso-person.ts` loses `FACE_DY`, `FACE_BOB`, `HAIR_STYLES`, `drawRaisedHand` and `drawBadge`. They
  become sprites, layers and the anchor table.

## 14. Decisions (approved by the maintainer on 2026-12-12)

Approved: 34/36 px in a 24x40 frame; tudung in the hair layer at 12 %; **hires also wear the
lanyard** in the team colour (plus the lighter team hue and their type cue); keep the sweat drop and
anger mark; new keys `J j A Y Z` with hand-picked pairs; 3 builds for idle/walk/sit/type only;
independent traits with no gender model. The questions as they were asked:


1. **Scale:** 34 px standing (36 tall) in a 24x40 frame, about 3.4 heads instead of 6.5–7, so faces
   stay readable. Approve, or ask for slimmer heads (3.8 heads gives an 8x7 face).
2. **Tudung in the hair layer** (scarf colour via `H h`), so it combines with any outfit. Rate 12 %.
3. **Team reading:** lead = lanyard plus team hue; hires = lighter team hue plus one type cue
   (Explore cap, Plan pencil, reviewer glasses and pen). Or should hires also wear the lanyard?
4. **Worried = sweat drop, frustrated = red anger mark:** small symbols outside the face. Keep them,
   or faces only?
5. **New keys** `J j A Y Z` and hand-picked colour pairs instead of the automatic 0.78 shade.
6. **3 builds drawn for core poses only** (idle, walk, sit, type); the rarer poses come from the
   average body.
7. **No gender model:** every trait is independent (beard and dress may combine), except the
   exclusions. Keep, or add a soft correlation?
