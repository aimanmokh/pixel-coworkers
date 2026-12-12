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

Filled in as each step lands (see the commit list in the final section).
