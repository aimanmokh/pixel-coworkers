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
- **Layouts**: `src/core/layout-file.ts` is the saved layout (`~/.bullpen/layout.json`, version 1:
  `furniture` and room `floors`), validated strictly on the server and the page.
  `src/core/layout-check.ts` refuses furniture outside the outline, on walls, doorways or the
  entrance, overlapping pieces (a table may stand inside the glass pod), fewer than 4 desks, missing
  work stations (break spots are optional), and any desk seat, chair or station slot not reachable
  from the entrance. The editor is `src/web/layout-editor.ts` (with `layout-panel.ts`,
  `layout-overlay.ts`, `layout-io.ts`); `src/web/office-reset.ts` re-seats everyone when a layout is
  applied while people are in. The editor only meets the screen through a `LayoutProjection`
  (`src/web/layout-projection.ts`: canvas pixel to tile, tile block to canvas polygon, and how far a
  tall sprite reaches above its tiles for picking). `ISO_PROJECTION` is the iso view's; another view
  passes its own to `new LayoutEditor({ projection, toCanvas, ... })`.
- **Tests**: `test/building.test.ts` checks that every desk, station, seat and standing spot is
  reachable from the street door, that everyday tools stay a short walk from every desk, and that the
  footprint is not a plain box.

## Layout at a glance

The back half is the work block: library, engineering cubicles under the whiteboard wall, the boss's
glass office over the server room, the studio and the archive. A two-wide corridor runs the full
width. The front half breaks into wings along the street: canteen and game lounge, the lobby with a
recessed entrance plaza, mail & print, the glass boardroom, the round meeting pod, and an open-air
terrace in the corner.

## Changing the layout

For furniture, use **Edit office** in the page, or edit `DEFAULT_PIECES` to change what ships. For
the building itself, edit `MAIN_SHELL`. Then run `npm test`: the building and layout tests catch
unreachable seats, slots on furniture and doorways that lead nowhere (layout tests run on a small
synthetic office in `test/helpers/tiny-office.ts`, plus a check that the shipped office validates).
A new furniture kind needs a `PIECES` entry (label, palette sprite, sizes, and its slots or seats). Keep tall items against back walls, and items with a front (kiosk,
printer, easel, counters) facing the room so people stand in front of them.
