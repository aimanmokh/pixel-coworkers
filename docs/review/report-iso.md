# Bullpen: isometric projection and scale review

Judge: isometric game-art expert. Overall: **4/10**. The interior tile set is close to professional; placement, clipping and the whole street layer are not ready. Scale reference: a chibi person is 24x32 px. Crops are in `judge/crops/`.

## Scores
| Area | Score | Reason |
|---|---|---|
| Projection accuracy | 6 | Floors, walls and furniture hold 2:1; wheels are screen circles, lamp arms and trees are flat front views, the dog is a pure side view, the skyline is an elevation. |
| Grounding and footprints | 4 | Props hang off the slab, the lamp and a plant share one spot, a deck chair passes through the rail, a cooler and a plant sit inside glass, the bus is parked on the pavement. |
| Sorting | 4 | Lamps drawn on the bus roof; huddle chairs over the front glass; racks overrun the partition; boardroom people stack. |
| Scale consistency | 3 | Bus about 28 m long; shelter about 3 people tall; day and night use different shelter assets; bins 0.75 of a person; vehicles too flat. |
| Spatial coherence | 4 | No door openings, only gaps between partitions; floating panels; lone glass panes; planters on grass; no consistent kerb offset. |

## Top 15 (ranked)
1. **Critical: the bus is on the pavement, with lamps sorted over it.** Fix: vehicles at lane centre, at least 0.5 tile inside the kerb; sort street props and vehicles by foot y; light pools never on roofs.
2. **Critical: the bus is about 28 m long and too flat** (body height about 0.63 of its width). Fix: 12 m, about 7 person-heights long; body height about 1.2 of its width, side about 1.7 persons tall; flatness also fixed on the taxi and van.
3. **Critical: huddle pod clipping and sort.** Chairs sit half outside the glass and are drawn over the front arc. Fix: chair ring 0.35 tile inside the glass, 5 chairs not 8, pod split into back arc, contents, front arc.
4. **Major: the night shelter is about 3 people tall** (a different asset from day). Fix: one asset, posts 1.35 persons tall, 2x1 tiles, bench at knee height.
5. **Major: server racks run through the partition** and slice the chair. Fix: move the row 1 tile inward; 1x1 footprints at least 0.25 tile from walls.
6. **Major: the huddle side table reads as a person on a cabinet** (its colours match a chibi's). Fix: a low prop, at most 0.5 person tall, in non-person colours, at least 0.5 tile from the glass.
7. **Major: boardroom people overlap and stand inside chairs.** Fix: sit on chair anchors; standing spots at least 0.6 tile apart and never inside a footprint.
8. **Major: lamp pole and planter collide at the game lounge corner;** the plant hangs off the slab. Fix: lamps 1 tile from the building on the pavement centre line; props at least 0.25 tile inside the slab.
9. **Major: lobby and waiting bay.** The booth overlaps the wall end; a blue arc on the grass (the booth's floor ring leaks); a cut-away wall runs in front of the sofa; a plant on the wall cap; a lone glass pane; a bowl planter off the edge. Fix: a wall-gap anchor for the booth; clip its ring; sofa at least 0.5 tile inside the cut or drop that wall; anchor glass to a post; inset edge props 0.25 tile.
10. **Major: Engineering glass partition** has the water cooler inside the glass and a plant poking through. Fix: 0.5 tile clear.
11. **Major: terrace.** The lounger foot passes through the rail; the four chairs under the umbrella interpenetrate. Fix: the lounger along the rail with 0.25 tile clearance; 3 chairs at a 0.6 tile radius.
12. **Major: the game lounge is crowded.** Ping-pong has no clearance (needs 1 tile at each end); the arcade is pushed into the window wall; canteen benches are detached about 0.3 tile; partitions stop mid-floor joined to nothing. Fix: rearrange; benches flush with tables; every partition ends at a wall, column or jamb.
13. **Minor: wall and floor fixtures in Engineering.** The clock is on the wall cap instead of the face; the floor lamp under it is behind the divider; an archive cabinet overlaps the wall-end post. Fix: clock 0.6 of the wall height up the face; lamp and cabinet 0.25 tile clear.
14. **Minor: street props.** Bins too tall; lamp arms screen-horizontal; lollipop trees in planters on grass, one overlapping the slab corner; no consistent kerb offset. Fix: bins 16–18 px; arms along the road axis; all street furniture on one line 0.5 tile from the kerb; trees in grass or pavement pits.
15. **Minor: off-view sprites.** The dog is a pure side view; wheels are circles; the skyline is an elevation; pedestrians are front-on; hanging ferns read as green-haired people. Fix: a 3/4 dog; 2:1 ellipse wheels (two per side) with a contact shadow; SE/NE frames only on the street; a non-head silhouette for the ferns.

## The three changes that would fix the most
1. **A footprint and clearance validator:** 0.25 tile from walls, glass and slab edges; 0.5 tile for seating; reject overlaps of footprints, wall lines, glass lines and slab bounds; agent spots only from chair or stand anchors, 0.6 tile apart. Fixes 3, 5–13.
2. **One sort key (foot y, then x) for everything,** and split sprites (back and front) for the pod, booth and shelter; clamp light pools to the ground. Fixes 1, 3, 9, 11.
3. **A street scale sheet:** person 1.75 m = 32 px; bus 12×2.5×3.2 m; car 4.5×1.8×1.5 m; van 5.5×2×2.4 m; shelter 1.35 persons; lamp 4–5 persons; bin 0.5 person; lanes 2 tiles; pavement 2 tiles with a furniture strip 0.5 tile from the kerb; the same assets day and night. Fixes 1, 2, 4, 14.
