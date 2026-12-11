# Bullpen Tower

The office is a 3-storey building drawn in 2:1 isometric, with a glass elevator on
the outside of the right facade and a street in front. This combines proposals
from five design roles (architect, interior, circulation, landscape, camera/UX).

```
        ((antenna))            [build beacon]
 ROOF   +==terrace==================+ [lift machine room]
 F2     | brainstorm hall | kiosk | easels | archive   |E|
 F1     | desk pods | library | terminal | boss office |E|  <- glass elevator
 G      | café | reception | mail | print / dock      |E|
 ====pavement====[revolving door]====bus stop====lamp====
 ~~~~~~~~~~~~~~ street: cars, taxi, bus, courier ~~~~~~~
```

## Principles

- **Frequent tools never need the elevator.** Edit, read, bash, web, plan and
  reporting all live on F1. Rare tools (publish, design, browser, compaction)
  may live on other floors: a trip to them is a small event.
- **Arrivals are scenes.** A session's agent comes in from the street, through
  the lobby and up the lift; a burst of hires arrives by bus, in lift waves.
- **Readable at panel size.** Integer zoom only; one floor in focus; a thin
  floor rail shows headcount, alerts and the moving cab.
- **The outside follows real time** (sky, sun, moon phase, lit windows) and is
  never used to signal failure: build status stays on the build light.

## Phases

1. **F1 + shell.** New F1 plan (pods, boss office by the lift, meeting room,
   library/terminal wing), glass elevator with doors, street and sky outside,
   integer-zoom fix.
2. **More floors.** Director camera and floor rail, G lobby and F2 brainstorm
   hall, the elevator as a real vehicle between floors, multi-floor paths.
3. **Life.** Roof terrace, weather and seasons, event vehicles (courier on web
   fetch, postal van on MCP mail, bus with hires), the dog's walk.

## F1 plan (phase 1)

Tiles are 16 px; x runs screen down-right, y screen down-left. Rows 0-1 are the
back wall, row 16 the cut-away front wall, column 39 the right wall with the
lift doors; the glass shaft stands outside at x 40-42.

```
     x0        10        20        30        40
 y0  ######WWW###BBBBBBBLFFF#WWW##########WW##|
 y2  #SSSS.p....:.:.:.:.:...p g.........g....D EE
 y3  #..........................cccccc..g....D EE  lobby x35-38
 y4  #.........ddd.ddd.ddd.ddd.ctttttt c g...D EE  lift doors (39,4-5)
 y5  #K........sdddsdddsdddsddd.ctttttt c g....  EE
 y6  #K..........................cccccc...g
 ...  pods: desks 3x1 at x9,13,17,21 rows y4,y7,y11, seats below facing up
 y9  #  main aisle (2 wide)            benches x26-31 | boss office x33-38
 y15 #..archive..coat..mail..coffee..kiosk..printer..easel
```

The authoritative plan is `src/core/office.ts`; `test/office.test.ts` checks
that every seat and station is reachable from the lift.
