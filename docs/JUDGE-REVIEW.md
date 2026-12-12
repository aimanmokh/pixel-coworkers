# Judge review: 12 December 2026

Six independent expert judges reviewed the isometric office after the polish pass. They saw screenshots and sprite sheets only, never the code or the polish report. They were briefed to be OCD perfectionists, and the client's own findings were passed to them as calibration (boardroom, huddle pod, game lounge, lobby). Full reports are in `docs/review/`.

## Scores (1–10)

| Judge | Overall | Lowest sub-score |
|---|---|---|
| Game art director | 5 | readability 4, hierarchy 4, UI integration 4 |
| Pixel-art technique | 5 | style consistency 4 |
| Isometric and scale | 4 | scale consistency 3 |
| Colour and lighting | 5 | lighting 4, day and night 4 |
| Interior design | 4 | room function 3 |
| Architecture | 4 | entrance 2, façade 3, street 3 |

**Consensus:** the interior furniture kit is close to shippable (pixel judge: about 7/10). The rest is not: room function, the building shell, the street layer, scale, lighting, and the readability of the people.

## Issues raised by several judges (fix first)

1. **The street layer is in a different style and scale.** Raised by all six judges. Bus, van and taxi are flat, unoutlined boxes; the bus is about 28 m long and parked on the pavement; the bus shelter is about three people tall and differs between day and night; lamps are drawn on the bus roof; trees are lollipops in planters on grass; bins are too tall; lamp spacing and kerb offsets are random.
2. **Room function.** Raised by interior, iso and art direction. The boardroom is set like a canteen; the huddle pod has about 10 chairs clipping its glass, no door, and a side table that reads as a person; the server room has a desk inside and no enclosure; the library is a meeting room; the archive is empty; the game lounge has a work table and no ping-pong run-off; mail & print has a meeting table; the studio blocks its windows.
3. **Walls, doors and entrance.** Raised by architecture, interior, iso and pixel. No room has a readable door, only gappy partitions with floating stubs and lone glass panes. The wall caps read as "marching ants". The entrance is a booth on the lawn with no path, canopy, frontage or sign, and reception does not face the door.
4. **Lighting.** Raised by colour, pixel and art direction. Night is a dusty multiply, with no indoor light, window spill or real lamp pools. The light uses smooth gradients, which are mixed media in pixel art. A dark vignette shows by day. The moon and sun are muddy.
5. **Clipping and placement.** Raised by iso, interior and the client's examples. Props hang off the slab, a lamp and a plant collide, a deck chair passes through the rail, a cooler and a plant sit in glass, racks overrun a partition, people overlap inside chairs, benches are detached, and the clock sits on the wall cap.
6. **Readability of people and status.** Raised by art direction and colour. People are specks at fit zoom. "Needs you" shows only in the sidebar. Red is overused on props and the sidebar uses red for "thinking". Bubbles overlap and clip. Name tags are illegible. Room labels compete with people. Every hire wears the same lavender.
7. **Façade and site.** Raised by architecture. Engineering has no windows. The window rhythm is random. The footprint is a sawtooth. There are no columns. The site is a lawn void with a floating skyline, and the terrace sits by the street corner.
8. **Pixel consistency.** Raised by the pixel judge. There are two plant styles, the lockers are unoutlined, the reception curve shows banding, the huddle glass ring is broken, faces cannot be read at 1x, the dog is drawn side-on, and pedestrians are drawn front-on.

## Fix plan

The work runs in two parallel streams that do not touch the same files. Every phase ends with screenshots, tests, build, and a re-check against the judges' items.

**Stream A: the world (building, rooms, street, sprites)**
- **A1. Shell and entrance.**
  - Glazed frontage, with the revolving door set into it.
  - A forecourt path to the pavement, a canopy and sign, and a zebra crossing.
  - One door frame per room facing the spine, and continuous walls with no stubs or lone panes.
  - Solid wall caps.
  - Windows on a bay grid on every outer wall, Engineering included.
  - A simplified footprint, and the terrace moved to the quiet side with its own access.
  - An enclosed server room swapped with the archive.
- **A2. Room function.** Refurnish every room to the interior judge's room-by-room fixes, adding sprites where needed: a 6×2 boardroom table, executive chairs, wall TV, credenza, lockers, a cooling cabinet, a sorting counter and wall art. Also:
  - a huddle pod with 4 seats, a door, and back and front glass drawn as separate layers;
  - one chair family per room;
  - no red on props (red is reserved for errors).
- **A3. Clearance validator.** A layout check that rejects:
  - footprints within 0.25 tile of walls, glass or the slab edge;
  - seating with less than 0.5 tile of room;
  - overlaps;
  - person spots that do not come from an anchor or are closer than 0.6 tile apart.

  The default layout must pass it.
- **A4. Street.**
  - One scale sheet: a person is 1.75 m. Bus 12×2.5×3.2 m, car 4.5×1.8×1.5 m, van 5.5×2×2.4 m. The shelter is 1.35 people tall, lamps 4–5 people, bins 0.5 people.
  - Every vehicle, the shelter, the trees and the lamps redrawn in the furniture style.
  - Vehicles centred in their lanes, and everything sorted by foot y.
  - A street-furniture strip 0.5 tile from the kerb.
  - Trees planted in grass or pavement pits.
  - The same assets by day and by night.
- **A5. Pixel consistency.**
  - One plant style.
  - Lockers, reception desk, huddle ring and faucet fixed.
  - Faces readable at 1x, the dog in 3/4 view, pedestrians using the agents' face rules.

**Stream B: presentation (light, colour, UI, camera)**
- **B1. Night lighting pass.**
  - A cool ambient multiply.
  - Warm pools stepped or dithered rather than gradients, at ceilings, desks, monitors and lamps.
  - Window panes and the light they spill on the ground.
  - Sodium-lamp ellipses on the ground plane.
  - No vignette by day; a crisp moon and sun.
  - A full-width sky with stars and haze, and a hard horizon line.
- **B2. Palette.** Adopt the colour judge's ramps: three floor families, a lifted teal, desaturated planks, no confetti, hue-shifted shadows, and the grass colours.
- **B3. Readability.**
  - A constant-size "needs you" beacon (floor ring and raised-hand icon).
  - Each agent's colour shared between the scene and the UI, with the team shown by lanyard or dot.
  - One pixel-framed bubble family with collision layout and a cap of 2–3.
  - Name tags shown according to zoom, room names as floor decals, and "thinking" shown in violet.
- **B4. Framing and UI chrome.**
  - Fit to the building plus one tile of pavement.
  - Real toggles, hires collapsed under their leads, and a collapsible sidebar.

**Then:** the same six judges re-review fresh screenshots against their own lists.

## Stream A progress

### Plan
The building keeps its concept: one storey on a street, cut away, seen in 2:1 isometric. Everything else in Stream A is rebuilt in this order.
- **A1, shell.**
  - The footprint is a plain 40 x 27 rectangle with one deliberate move: the terrace is carved out of the quiet back-right corner, off the canteen.
  - A two-wide corridor is the spine, and every room has one door frame onto it, or onto the lobby.
  - The cut-away front and right walls are sill height, with windows on a 4-tile bay grid.
  - The lobby has a glazed shop front with the revolving door set into it, then a forecourt, the pavement and a zebra crossing.
  - The server room is enclosed in Engineering's corner; the archive sits behind the library.
- **A2, rooms.** Each room is refurnished to `report-interior.md`, using new generated pieces, with one chair family per room.
- **A3, validator.** `src/core/clearance.ts` checks clearances, and `checkLayout` runs it.
- **A4, street.** One scale sheet (`scale-spec.ts`): 1 tile = 1 m across, and a person 28 px = 1.75 m. `street-layout.ts` holds the plan of the street.
- **A5, pixels.** The world sprites are fixed.

```
 x: 1              16 17 18    23 24 25   29 30 31          36 37    40
y 2  +----------------+--------+--------+-----------------+--------+
     | ENGINEERING     |LIBRARY |ARCHIVE | CANTEEN kitchen | TERRACE|  <- carved corner, rails,
     | wb  pods x3     |shelves |rows +  | fridge counter  | bistro |     glass door from canteen
     | lockers cabinet |study   |checkout|-----------------+--glass-+
     |        +--------+desks   |--------| tables 2x1 x3, benches   |
     |        | SERVER |nook    | BOSS   |                          |
y 13 |  term  | racks  |        |credenza|                          |
y 14 +==door==+========+==door==+==door==+=========door=============+
y15-16                 CORRIDOR (spine)
y 17 +==door==+==door==+==mouth==+=====================================+
     | GAME    | MAIL & |                  |frosted | BOARDROOM        |
     | LOUNGE  | PRINT  |  LOBBY  (pod)    | glass  | table 6x2, 12    |
     | arcades +--------+  huddle pod 5x5  |  door  | exec chairs, TV  |
     | TV sofa |  logo wall  reception kiosk|--------+------------------+
     | pingpong|  waiting   coat racks      |  door  | STUDIO table x6  |
y 28 +-windows-+====== shop front  [ revolving door ] =+--windows---------+
y29-31   apron       FORECOURT (paving, sign)          lawn
y32-33   pavement (walkers)        shelter at x 3..5
y 34     kerb + furniture strip: lamps every 8, bins, bike racks, tree pits
y35-40   road: two 3 m lanes, zebra crossing x 19..22
y41-43   far pavement, hedge; tree line beyond
```
