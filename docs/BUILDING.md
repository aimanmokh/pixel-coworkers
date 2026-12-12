# The office

Bullpen is one storey: an irregular floor seen in 2:1 isometric, with the street in front.

- **Plan**: `src/core/floors/main.ts` — footprint (`outline`, the union of rects; notches and wings
  are fine), rooms (a room can be L-shaped through `more`; `outdoor` rooms get decking and railings),
  interior wall runs and doorways, furniture, station slots, desks, hire seats, standing spots and the
  street `entrance`.
- **Grid**: `src/core/building.ts` turns the plan into the walkable grid (`GRID`), the station slots,
  desks, seats, the street door, the boss seat, the whiteboard stretch and the room signs.
- **Drawing**: `src/web/iso.ts` composes the scene; `iso-shell.ts` draws floors, the tall back walls,
  low interior walls and glass, and the floor's front edge; `iso-outside.ts` the sky, street and trees;
  `iso-person.ts` the people.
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

Edit `main.ts`, then run `npm test`: the building tests catch unreachable seats, slots on furniture
and doorways that lead nowhere. Keep tall items against back walls, and items with a front (kiosk,
printer, easel, counters) facing the room so people stand in front of them.
