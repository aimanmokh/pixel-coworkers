# Polish pass: defect audit

Audit of the isometric office on 2026-12-12 (branch `feat/m1-trust-readability`), taken from the
demo (`--demo`) at fit zoom and at 3x, by day and by night. Direction: keep the 2:1 isometric office
as it is and push it toward the clean, toy-like feel of the isometric room-builder genre (floor slab
in a void, thin back walls with a clean cap, crisp outlined furni, quiet tiled floors, soft contact
shadows, light from the top-left). **Genre traits only**: no sprite, layout, palette, UI or name is
taken from any existing game (see ART_STYLE.md section 14).

Priority: **P1** breaks the read of the scene, **P2** clearly looks wrong or cheap, **P3** finish.

| # | P | Where | What is wrong | Fix |
|---|---|---|---|---|
| 1 | P1 | `iso-shell.ts` `drawLowWall` | Interior walls are 15 px tall and ~4 px thick with a white top and a wood skirting: they read as kitchen counters, not walls. Runs also break wherever the room paint changes, so a wall is a row of loose blocks. | Thin wall planes (2 px cap), taller (24 px, still below a person's head), a dark cut-cap like a cut-away wall, one paint per run, and the face shaded by the room. New `iso-walls.ts`. |
| 2 | P1 | interior doorways | A doorway is just a missing block; nothing says "door". | Door jambs: a taller frame post at both sides of every doorway, plus a threshold strip on the floor. |
| 3 | P1 | whole scene | No shadows anywhere: furniture and people float on the floor. | Soft contact shadows (translucent ink, offset to the lower right, light from top-left) under every piece, under the walls, and an ellipse under people and the dog. New `iso-shadows.ts`. |
| 4 | P1 | `furni-shell.ts` floors | Engineering carpet is loud lime with teal flecks (the style bible's own anti-model); library/archive carpet is saturated teal with flecks; lobby/canteen terrazzo is confetti (coral, mustard, sky, teal chips); vinyl and oak have white/mustard specks. At fit zoom the floors shimmer. | Redraw every floor as a clean tile: one base value, a 1-step darker seam on the two back edges, at most 3 one-step flecks, no second hue. Calm the carpets with new muted keys. |
| 5 | P1 | night (`iso.ts`) | Night is one flat navy tint over everything: the lit office is as dark as the street, contrast is mud. | Night tint outside the building only at full strength; the office interior gets a light tint so it reads as lit rooms in a dark city. |
| 6 | P1 | scene edge (`iso-outside.ts`) | The sky ends in a hard horizontal line on a flat olive rectangle; the ground diamond stops dead so the road and pavement are cut off in a diagonal; the canvas reads as a pasted rectangle in the dark page. | Extend the ground tiles (grass, pavement, road) to the canvas edges, a horizon haze band where sky meets ground, and a soft vignette into the page colour. |
| 7 | P2 | Engineering | Twelve identical desks in a grid, all with the same dark monitor, same chair. | Vary desks per seat (personal item always on: lamp, plant, photo, books) and break the grid with plants and a shared shelf at the column ends. |
| 8 | P2 | Boss office (`iso-dog-bed`) | The red round dog bed reads as a lifebuoy. | Re-colour the bed to a soft cushion (lavender), not a red ring. |
| 9 | P2 | Server room (`iso-terminal`) | A lone high table and stool at the server room door, no reason to be there. | Draw it as a proper low admin desk with a monitor, so it reads as the rack console. |
| 10 | P2 | Studio, Library | Tables with laptops but no chairs (`table` 34,6 and 5,7) read as abandoned. | Give them chairs (the piece's `chairs` flag), or let the editor keep its choice; default layout gets chairs. |
| 11 | P2 | labels | Name tags stack and overlap when people gather (lobby, boss desk); room labels collide with tags. | Nudge overlapping name tags apart vertically before drawing. |
| 12 | P2 | street | The street is empty apart from a car now and then. | Pedestrians walking along the pavement (people sprites, no tags), more street furniture. |
| 13 | P2 | people at fit zoom | People are ~25 px tall at fit (0.875x), hard to see. | Shadows and floor calm help; fit zoom is a camera choice and stays (decision for the user, see below). |
| 14 | P3 | glass partitions | Glass runs are almost invisible (pale fill, thin grey cap); the boss/engineering glass wall is a faint line. | Glass gets the same cap height as walls, a visible frame cap and mullions, light tint. |
| 15 | P3 | bubbles | Big bubbles at fit zoom. | Already fixed (dots). |

## Not defects (checked)

- Depth sorting of people against desks, shelves and walls holds at all doorways tried.
- The east and south edges have no walls on purpose (back walls only, as in the genre).
- The revolving door, bus stop and bike racks sit on their tiles.

## Fix log

| # | Status | Commit |
|---|---|---|
| 1, 2 | fixed: thin capped walls, joined runs, door frames in the wall colours + threshold (first jambs were dark posts; redone) | `f9d7945`, `556308a` |
| 3 | fixed: contact shadows | `d07f4c4` |
| 4 | fixed: quiet floors, engineering carpet calmed | `9a971d3` |
| 5, 6 | fixed: night lighting, scene edge | `2e43f4a` |
| 7 | fixed: desk finishes, owner touches, aisle-end decor | `5caa9f6` |
| 8, 9, 10 | fixed: dog bed, console desk, tables with chairs, fridge moved | `3563cf3` |
| sort | fixed: walls drawn over the desk and racks in the server room (painter sort) | `31b3737` |
| 11 | fixed: name tags stack | `a35069c` |
| 12 | fixed: passers-by | `8ae2615` |
| scale | fixed: one true scale (walls, furniture, street, vehicles), tested | `9a952bd` |
| 13 | open: people at fit zoom (camera choice, see Decisions) | |
| 14 | fixed with 1, 2: glass runs have a frame cap, mullions and a tint | `f9d7945` |

## Decisions for the maintainer

- **People height.** The approved chibi people are 28 px; on the 20 px per metre scale that is about
  1.4 m. A 1.7 m adult would be 34 px. Options: keep the chibi look (current), or grow the people to
  34 px (redraw of the people sheets).
- **Tile size.** The scale keeps 1 tile = 0.5 m because the whole floor and every footprint are built on
  it. A 0.9 m tile would mean redrawing all furniture and the layout.
- **Street width.** True-scale lanes make the road 13 rows wide; the picture is framed on the near lane
  so the office stays as large as before at fit zoom. The far lane fades out at the edge.

## Scale

Added after the user asked for true perspective and sizes (taxi far too small, walls too low,
furniture inconsistent). Everything placed in the scene is now held to one scale, checked by
`test/scale.test.ts` (with `src/web/scale-spec.ts` and `scale-measure.ts`); print the table with
`npx tsx scripts/scale-audit.ts`.

### The numbers

| Axis | Value | Why |
|---|---|---|
| Across (x and y) | **1 tile = 0.5 m** | The office grid already works at this size: a person and a chair take one tile, a desk is 3 x 1 tiles (1.5 x 0.5 m), a doorway 2 tiles (1.0 m), a meeting table 2 x 2 (1 x 1 m). A 0.9 m tile would make every desk 2.7 m wide and need a redraw and relayout of the whole floor. |
| Up | **20 px per metre** | The approved style bible's height table (desk top 15 px = 0.75 m, chair seat 9 px, wall 54 px = 2.7 m). |
| People | 28 px (chibi) | The approved chibi people (CHIBI.md) are the one stylised exception: on the furniture scale a 28 px chibi stands about 1.4 m, with a big head. A 1.7 m adult would be 34 px; see "Decisions" below. |
| Slope | 2 across : 1 down | Every edge; vertical edges are straight columns. The generated sprites are rasterised on that grid exactly. |

The up-scale is compressed against a strict orthographic camera (which would give about 39 px per
metre for a 0.5 m tile). That is deliberate and common to the genre: it keeps rooms low and readable
from above. It is applied the same way to every object, so sizes stay consistent with each other.

### Real sizes, footprints and heights

Height is the top of the sprite above the floor (`px`), measured at the north corner for boxes and
at the footprint centre for round things (which adds their own depth, up to 8 px).

| Thing | Real size | Footprint (tiles) | Height px | Now |
|---|---|---|---|---|
| Back (outer) wall | 2.7 m | edge | 54 | 55 (was 41) |
| Cut-away interior wall / glass | cut at 1.3 m | 0.18 thick | 26 | 26 (was 21), turns see-through where someone stands behind it |
| Door opening | 2.1 m x 0.9–1.0 m | 2 tiles wide | 42 | doorways are 2 tiles; no lintels (cut-away), so headroom is open |
| Desk | 1.5 x 0.5 m, top 0.75 m | 3 x 1 | 15 top, 25 with monitor | 25 |
| Office chair | seat 0.45 m, back 1.05 m | 1 x 1 | 9 / 21 | 22 |
| Meeting table | 1 x 1 m or 1.5 x 0.5 m, 0.75 m | 2 x 2 or 3 x 1 | 15 | 13–15 (one sprite per footprint; was one 3 x 2 sprite stretched over both) |
| Canteen table / bench | 0.75 m / seat 0.45 m | 3 x 1 | 17 / 9 | 18 / 10 |
| Sofa / armchair | back 0.95–1.0 m | 3 x 1 / 1 x 1 | 19 / 20 | 21 / 21 |
| Bookshelf | 2.5 x 0.5 x 1.9 m | 5 x 1 | 38 | 38 |
| Filing cabinet | 1.4 m | 1 x 2 per unit | 28 | 29 |
| Server rack | 2.0 m | 1 x 2 | 40 | 39 |
| Vending machine / fridge | 1.85 m | 1 x 1 | 37 | 38 / 37 |
| Water cooler | 1.3 m with bottle | 1 x 1 | 26 (+depth) | 32 (was 41: the bottle was half its height) |
| Floor plant | 1.4–1.8 m | 1 x 1 | 28–36 | 30–41 |
| Whiteboard on stand | 1.9 m | 3 x 1 | 38 | 38 |
| Ping-pong table | 0.76 m | 3 x 2 | 15 | 15 |
| Arcade cabinet | 1.9 m | 1 x 1 | 38 | 40 |
| Kiosk / reception counter | 1.1 / 1.05 m | 3 x 1 | 22 / 21 | 21 / 20 |
| Coat rack / floor lamp | 1.75 / 1.7 m | 1 x 1 | 35 / 34 | 35 / 36 |
| Car (taxi) | 4.5 x 1.8 x 1.5 m | 9 x 3.6 | 30 (beltline 17) | redrawn (was a 2 x 1 tile toy) |
| Courier van | 5 x 2 x 2.2 m | 10 x 4 | 44 | redrawn |
| City bus | 12 x 2.5 x 3.1 m | 24 x 5 | 62 | redrawn |
| Lane | 3.25 m | 6.5 rows | | road is 13 rows, two lanes and a centre line (was 2.5 rows for two lanes) |
| Pavement | 2 m | 4 rows | | 4 rows + kerb |
| Street lamp | 4.5 m | 1 x 1 | 90 | 89 (was 63) |
| Bus shelter | 3 x 1.5 x 2.5 m | 6 x 3 | 50 | redrawn (was 2 x 1) |
| Litter bin | 0.9 m | 1 x 1 | 18 | 16 |
| Street tree | 4.3 m (young) | 1 x 1 planter | 86 | 87 (was 57) |

Taxis and buses pull over in the near lane; vans and passing cars use the far lane. The picture is
framed on the building and the near lane; the far lane runs off the bottom-left edge into the fade.
Bike racks were removed (a bike is 1.8 m: they cannot sit on a 0.5 m tile).

### Checks

- `test/scale.test.ts`: every entry above stands at its height within tolerance, sits on its
  footprint (anchor at `h * 16`, no pixel more than 2 px outside the footprint's columns), and every
  furniture kind's palette sprite matches its `PIECES` default footprint.
- `scripts/gen-scale-sprites.ts` builds the vehicles, the shelter and the meeting tables from boxes in
  metres, so their slopes and footprints are exact.
