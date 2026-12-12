# Bullpen characters

The people are the product: each one is an AI coding agent, and you should be able to tell at a
glance who is who, who is working, who is stuck and who needs you. This document describes the
layered character system the game draws today. The people are **chibi** characters, a redesign
approved on 2026-12-12; [CHIBI.md](CHIBI.md) records that decision and the move from the earlier
34 px adults.

- Art: `src/web/sprites/people/*.ts` (the production library, registered in `sprites/index.ts`)
- Runtime: `src/web/people/` (look, poses, anchors, compose, faces, draw)
- Sheet: `npx tsx scripts/people-sheet.ts` writes `docs/art/people.png` and `docs/art/people.gif`
  with the real composer

![people sheet](art/people.png)

## 1. Scale and proportions

| | Value | Why |
|---|---|---|
| Standing height | **26 px** body, **28 px** with hair | Chibi: big readable heads, small round bodies |
| Frame | **24 x 32**, anchor **(12, 31)** = floor between the feet | Row 31 holds the ground shadow; rows 0–2 are headroom for the walk's up frame, caps and buns |
| Head box | **14 x 12** (outline included), top-left at **(5, 5)** at rest | The same head for every build, so hair, accessories and faces are shared |
| Proportions | ~2.2 heads | Room for 2x3 eyes with a glint, blush and a mouth |
| Widths with arms | slim 13, average 14 (equal to the head), broad 16 | Silhouette differences that survive 1x |

There is no tall variant (decision 4 in CHIBI.md): chibis read as the same height.

## 2. The layer stack

Every person is composed from layers drawn in this order:

| # | Layer | Crop / anchor | Examples |
|---|---|---|---|
| 1 | **Body** (by build, view, animation frame) | 24x32, anchor (12, 31) = feet | bald head, top `T t`, trousers `P p`, shoes `B`, arms (`T t` upper, `Y Z` forearm, `S s` hand), held props |
| 2 | **Lower outfit** | 16x8, anchor (8, 2) = hip point | skirt / dress |
| 3 | **Torso outfit** | 16x10, anchor (8, 2) = neck point | tee neckline, shirt collar and buttons, hoodie hood and pocket, blazer V and lapels |
| 4 | **Torso accessories and cues** | same | lanyard + ID card, tie (boss), pocket pen (reviewer) |
| 5 | **Front** (`<body>-front`) | 24x32, anchor (12, 31) | the near arm and what it holds, drawn again over the torso layers (or over the face) |
| 6 | **Beard** | 18x18, anchor (2, 3) = head-box top-left | drawn under the hair |
| 7 | **Hair / headwear** | same | 9 styles plus the tudung |
| 8 | **Glasses** | same | drawn *before* the face so the eyes sit on the lenses |
| 9 | **Face** (se only; marks in both views) | head-layer pixel table | 11 expressions + blink |
| 10 | **Head accessories** | same | headphones, cap, pencil |

Layers never contain each other's pixels. The body is bald on purpose. A sleeping head lies over the
chest, so the composer skips the torso layers for `sit-sleep`. Mirroring for sw / nw happens at draw
time, on the composed frame.

## 3. Bodies

- **Generated, not hand-placed.** `specs.ts` describes every frame of every animation: the head,
  neck and hip points, what each arm does (an elbow and a hand offset from the shoulder, see
  `arms.ts`), the feet, and any props. `bodies.ts` draws every build, animation and view from those
  specs (29 animations x 3 builds x 2 views). `anchors.ts` builds the anchor tables from the same
  specs, so art and contract cannot drift apart.
- **Legs** (`legs.ts`) are generated to reach the floor from any hip height. The walk bob, a squat
  and a jump need no extra art. Seated, the hips stay at their standing height (row 24, 7 px
  above the floor, where chairs expect a seat). The legs come toward the viewer in se and hide
  behind the hips in ne.
- **Arms** are 2 px chunky limbs with an ink outline. The near arm (screen-left in se) is drawn in
  front of the torso. In ne both arms are behind the back, except a hand raised to the visible
  ear.
- **Props** use furni colours: folder, paper, mug, sandwich, phone, box, ID card, marker and paddle.
- **Views:** `se` (3/4 front, facing down-right) and `ne` (3/4 back, facing up-right); the game mirrors
  them for sw and nw. In se the ear is on screen-left and the face is pushed right.

## 4. Outfits

An outfit is **one overlay plus a recolour rule for the body** (the composer applies the recolour).

| Outfit | Overlay | Body recolour |
|---|---|---|
| Tee | soft round neckline | short sleeves: `Y Z` = skin |
| Collared shirt | white collar points, buttons, pocket | long sleeves: `Y Z` = `T t` |
| Hoodie | hood bunched round the neck (se) / lying on the back (ne), drawstrings, pocket | long sleeves |
| Blazer | shirt V (`T`), lapels `j`, buttons | `T t Y Z` → `J j J j` (jacket colour) |
| Skirt | A-line skirt `J j` from the waist to above the knee, on the hip point | `P p` = tights or skin |
| Dress | the skirt layer with `J j` = the top colour | `P p` = tights or skin |

## 5. Hair and headwear

Hair styles: short, swept, buzz, curly, bob, long, bun and ponytail, plus the **tudung**. A *bald*
person simply gets no hair layer. Hair never covers the se face zone (head-layer cols 6–14,
rows 8–13). Short styles leave the ear showing.

The **tudung** lives in the hair layer, not the outfit layer. It replaces the hair completely, wraps the
neck and drapes over the shoulders, while any outfit can still be worn underneath. Its colour is the
hair key `H h`, chosen from a scarf ramp. Beards and caps are never picked with it.

## 6. Accessories

| Accessory | Layer | Colour | Notes |
|---|---|---|---|
| Glasses | 8, before the face | frames `f` | the eyes sit inside the frames. From behind they are hidden under tudung, long, bob and curly hair |
| Beard | 6 | `H h` | the mouth stays clear |
| Headphones | 10 | band `k l`, cup `A` | on the visible ear |
| Cap | 10 | `A` | the brim points the way the person faces; never with tudung or bun |
| Pencil | 10 | mustard | behind the visible ear (Plan cue) |
| Lanyard + ID card | 4 | strap `A` = team strap colour | leads and hires |
| Tie / pen | 4 (se only) | `A` / coral | boss / reviewer |

## 7. Recolour keys

People keep the runtime keys plus `J j A Y Z`. These override the furni letters of the same name
in `PERSON_PALETTE` (`sprites/people/palette.ts`). Every other key is a fixed furni colour.

| Key | Meaning |
|---|---|
| `S s` | skin light / shade |
| `H h` | hair, or the scarf colour for the tudung |
| `T t` | top (tee, shirt, hoodie, dress; the shirt under a blazer) |
| `P p` | trousers, or tights / bare legs under a skirt |
| `B` | shoes |
| `J j` | blazer, or the skirt |
| `A` | accent: cap, headphone cups, tie, lanyard strap (team colour) |
| `Y Z` | forearm: skin for short sleeves, the sleeve colour otherwise |

The shades are hand-picked pairs (`src/web/people/look.ts`: `SKINS`, `HAIRS`, `SCARVES`, `TOPS`,
`BOTTOMS`, `OUTERS`, `TEAM_HUES`).

## 8. Deterministic choice per session

`lookFor(sid, role)` gives each trait its own salted hash, so adding an option to one table
reshuffles only that trait.

| Trait | Weights |
|---|---|
| Build | slim 35 · average 45 · broad 20 |
| Outfit | tee 26 · shirt 22 · hoodie 20 · skirt 14 · dress 10 · blazer 8 |
| Hair | short 18 · tudung 12 · long 12 · curly 11 · bob 11 · bun 9 · buzz 9 · ponytail 8 · swept 6 · bald 4 |
| Glasses | 28 % |
| Beard | 18 %, never with tudung |
| Headphones / cap | 10 % / 8 % (exclusive; no cap with tudung or bun) |

Gender is not modelled: every combination is allowed except the exclusions above.

## 9. Role looks

| Role | Look |
|---|---|
| **Boss** (you) | walnut blazer, white shirt, **mustard tie**, silver short hair, brown shoes |
| **Lead** (main session) | own look + **lanyard**, top in the team hue |
| **Hires** (subagents) | own build, skin and hair; top = a lighter step of the lead's hue; **lanyard** in the team strap colour; plus one type cue |
| ↳ `Explore` | cap in the team colour |
| ↳ `Plan` | pencil behind the ear |
| ↳ `*-reviewer` | glasses + red pen in the breast pocket |
| ↳ other types | no cue |

## 10. Faces (code-drawn, `src/web/people/faces3q.ts`)

Coordinates are head-layer coordinates: the 18x18 crop in which the head box starts at (2, 3).
**Eyes are 2x3** with a white glint top-left, at x 8–9 and 12–13, rows 8–10. Brows sit on row 7, over
the fringe. The blush is on row 11 (x 6–7 and 14) and the mouth at (11, 12). **Every calm face
blushes**: neutral, focused, thinking, happy, talking, tired, yawn and asleep.

| Expression | Recipe | Driven by |
|---|---|---|
| neutral | 2x3 eyes, 1 px mouth | idle |
| focused | brows down, half-closed eyes, flat mouth | working, typing |
| thinking | eyes up and to the right, raised brow, mouth to one side | `think` |
| happy | ^ ^ eyes, open smile | success reaction, wave, cheer, stretch |
| **worried** | raised inner brows, wavy mouth, **blue sweat drop** outside the head | waiting on you, raised hand |
| frustrated | brows down into the eyes, down-turned mouth, **red anger mark** | fail streak, facepalm |
| surprised | brows up, round open mouth | surprise reaction |
| tired / yawn | heavy lids / closed eyes and an open yawn | late or long session |
| asleep | closed lids; the game draws Zz | asleep |
| talking | 2 frames: small mouth / open mouth | handover, chat, phone |

A **blink** makes the eyes 2x1 on row 10 for 120 ms. Faces with closed eyes ignore it. From behind
(ne) only the marks show.

## 11. The anchor contract (`src/web/sprites/people/anchors.ts`)

| Table | Meaning | Rest |
|---|---|---|
| `HEAD[name][frame]` | head-box top-left; head layers and the face go here | (5, 5), standing and seated |
| `NECK[name][frame]` | neck point; torso layers go here | head + (7, 12) = (12, 17); the nod, bow and sleep move the head alone |
| `HIP[name][frame]` | hip point; skirts go here | (12, 24); follows the walk bob, squats and jumps |
| `markerAt()` | top of the raised hand (needs-you marker) | |

- **Mirror (sw, nw):** compose unmirrored, then flip the canvas (x' = 23 − x for single pixels).
- **Seat offset:** `SEAT_OFFSET` in `src/web/people/anchors.ts` moves seated sprites relative to
  the seat point. The x mirrors with the sprite. It is (0, 0) because the art already puts the hips
  at chair height. It is a hook for seats that need a nudge.
- A test checks that every body sprite has one `HEAD`, `NECK` and `HIP` entry per frame.

## 12. Animations (every build, se and ne)

| Animation | Frames | fps | Notes |
|---|---|---|---|
| idle | 4 | 4 | breathe out, the head sways 1 px, breathe in, sway back |
| walk | 8 | 12 | contact, **squash** (body down 1, head down 2), passing, **up**; advanced by distance walked (one frame per 6 world px) so feet never slide |
| carry-box | 8 | 12 | the walk holding a box; from behind it peeks out beside the body |
| sit | 2 | 2 | hands in the lap |
| sit-type, stand-type | 4 | 8 | hands alternate; from behind only the elbows move |
| read | 2 | 3 | open folder, page turn |
| write-board | 3 | 4 | marker on a board to the facing side |
| point | 2 | 3 | |
| phone | 2 | 3 | phone at the visible ear (both views) |
| drink / eat | 3 | 4 | mug / sandwich to the mouth |
| stretch | 3 | 3 | arms up, onto the toes |
| wave | 2 | 4 | |
| cheer | 3 | 6 | squat, jump with both arms up, land |
| facepalm | 2 | 3 | hand over the eyes, head drops 1 px |
| think | 2 | 2 | hand on the chin |
| hold-paper | 2 | 2 | |
| raise-hand / sit-raise-hand | 2 | 4 | the hand above the head: the strongest pose, with the amber marker |
| sit-talk / talk | 2 | 3 | open-palm gesture |
| sit-sleep | 2 | 1 | head down on folded arms |
| pingpong | 3 | 6 | ready crouch and a paddle swing |
| nod / bow | 2 | 2 | the head alone / head and shoulders (bow plays once) |
| hand-give / hand-receive | 3 | 4 | the ID card changes hands (once) |
| high-five | 3 | 6 | (once) |

Seated wishes the art does not draw (`sit-read`, `sit-phone`, `hang-coat`, ...) fall back along
`poses.ts` chains in the same posture.

## 13. Runtime

- `Character` carries `look: Look` (`lookFor(sid, role)`). `iso-person.ts`'s `Figure` interface is
  unchanged. `drawIsoPerson` draws the layered person and uses the top-down sprite only if a body
  were missing.
- `draw.ts` resolves the body for the pose, composes it (an LRU of 2,000 cached canvases per look,
  body and frame), mirrors it, applies the seat offset, and draws the live face between the under
  and over grids.
- Bubbles and effects sit 30 px above the feet; the camera centres on 16 px.
