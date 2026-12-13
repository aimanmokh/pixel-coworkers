# The office

Bullpen is one storey: an irregular floor seen in 2:1 isometric, with the street in front.

- **Shell**: `src/core/floors/main.ts` — `MAIN_SHELL`, the fixed building: footprint (`outline`, the
  union of rects; notches and wings are fine), rooms (a room can be L-shaped through `more`; `outdoor`
  rooms get decking and railings), interior wall runs and doorways, windows, free standing spots and
  the `entrance` (where people arrive; a street door today, but any open tile works).
- **Furniture**: `DEFAULT_PIECES` in the same file, a list of placed pieces (`{ kind, x, y }`, plus
  `w`/`h` and `chairs` for tables). `src/core/pieces.ts` says what each kind owns, relative to its own
  corner: station slots (where people stand to use it, favourite first), hire chairs round tables,
  the seat in front of a desk, the boss chair behind the boss desk. The whiteboard is a walk-through
  `whiteboard` spot against the back wall; the board itself hangs on the wall above it.
- **Plan**: `src/core/plan-derive.ts` (`planFromPieces`) joins shell and pieces into a `FloorPlan`:
  desks numbered in order, each station's slots interleaved across its pieces, hire seats meeting
  tables first, standing spots that furniture covers dropped. `MAIN` is the shipped plan.
- **Grid**: `src/core/building.ts` turns the plan into the walkable grid (`GRID`), the station slots,
  desks, seats, the door, the boss seat, the whiteboard stretch and the room signs. These are live
  bindings: `applyPlan(plan)` swaps in another plan (a saved layout) and recomputes all of them.
- **Drawing**: `src/web/iso.ts` composes the scene; `iso-shell.ts` draws floors, the tall back walls,
  low interior walls and glass, and the floor's front edge; `iso-outside.ts` the sky, street and trees;
  `iso-person.ts` the people.
- **Layouts**: `src/core/layout-file.ts` is the saved layout (`~/.bullpen/layout.json`, version 2, naming the building it was made for:
  `furniture` and room `floors`), validated strictly on the server and the page. A version 1 file
  (made for the building before it was turned to face the street with its short side) or one for
  another building is read as outdated: the page shows the office as shipped and says so.
  `src/core/layout-check.ts` refuses furniture outside the outline, on walls, doorways or the
  entrance, overlapping pieces (a table may stand inside the glass pod, anything on a rug),
  clearance problems (`src/core/clearance.ts`: a piece's drawn body within 0.25 tile of a wall,
  glass or the slab edge unless it is made to back onto a wall, a chair with less than half a tile
  behind it, chairs within 0.35 tile of a pod's glass, person spots in doorways, inside furniture or
  on each other), fewer than 4 desks, missing
  work stations (break spots are optional), and any desk seat, chair or station slot not reachable
  from the entrance. The editor is `src/web/layout-editor.ts` on the editor core
  (`src/core/editor/`, `src/web/editor/`, see docs/EDITOR.md) with `layout-panel.ts` and `layout-io.ts`; `src/web/office-reset.ts` re-seats everyone when a layout is
  applied while people are in. The editor only meets the screen through a `LayoutProjection`
  (`src/web/layout-projection.ts`: canvas pixel to tile, tile block to canvas polygon, and how far a
  tall sprite reaches above its tiles for picking). `ISO_PROJECTION` is the iso view's; another view
  passes its own to `new LayoutEditor({ projection, toCanvas, ... })`.
- **Tests**: `test/building.test.ts` checks that every desk, station, seat and standing spot is
  reachable from the street door, that everyday tools stay a short walk from every desk, and that the
  footprint is not a plain box.

## Layout at a glance

The footprint is one 28 x 42 rectangle (COLS 30, ROWS 48) with its short, glazed side to the street
and the revolving door centred on it. One deliberate move: the open-air terrace is carved out of the
quiet back-right corner, off the canteen.

- **Spine:** a two-wide corridor runs from the lobby straight to the back wall (a window ends it).
  Every room has one door frame onto it, or onto the lobby.
- **Left wing**, back to front:
  - the archive (reached through the library: its filing rows in an L against the back and left
    walls, the check-out desk by the door) and the boss's office;
  - the library, with a door through to Engineering;
  - Engineering: three back-to-back pods, the planning wall (whiteboard, build light, file wall)
    on the tall left wall over the planning spot, file cabinet, terminal and an enclosed server
    room (four racks and the cooling) in its back corner by the spine, nothing tall before it.
- **Right wing**, back to front: the canteen with the terrace, the studio, the boardroom (its screen
  on the short wall by the spine).
- **Front band:** mail & print (the staff lockers on its tall left wall, the parcel lockers by the
  door); the lobby (reception on the door axis with a lane either side, the
  waiting sofa facing it, the huddle pod and the check-in kiosks off the walk); the game lounge.
- **Outside:** the forecourt, pavement, kerb strip, road, crossing, bus stop and lamps are laid out
  in `src/web/street-layout.ts`, worked out from the footprint and the street door; the garden on
  the open site beside the building is `src/web/site-garden.ts`.
- **Clearances:** `src/core/clearance.ts` checks them on top of the tile rules (see below).

## Changing the layout

For furniture, use **Edit office** in the page, or edit `DEFAULT_PIECES` to change what ships. For
the building itself, edit `MAIN_SHELL`. Then run `npm test`: the building and layout tests catch
unreachable seats, slots on furniture and doorways that lead nowhere (layout tests run on a small
synthetic office in `test/helpers/tiny-office.ts`, plus a check that the shipped office validates).
A new furniture kind needs a `PIECES` entry (label, palette sprite, sizes, and its slots or seats). Keep tall items against back walls, and items with a front (kiosk,
printer, easel, counters) facing the room so people stand in front of them.

## The editor

The office editor, the version 3 layout document (the whole building, per project) and how its
builders divide the work are in `docs/EDITOR.md`.
