# Isometric projection and scale: round 2 (13 December 2026)

Judged from screenshots and sprite sheets only. The previous review is in `../report-iso.md`.

**Overall: 6/10** (round 1: 4). The building and the street now read as a real place. What still marks it as amateur is mostly where people stand and how tall the vehicles are.

## Scores

| Area | Score | Reason |
|---|---|---|
| Projection correctness | 7 | Floors, walls, furniture and vehicles hold 2:1, and the wheels are ellipses. The dog is a side view and the skyline is a flat elevation. |
| Depth sorting / occlusion | 6 | Structural sorting is solid. Sprite-to-sprite sorting fails where people share a tile or cross props. |
| Clipping and placement | 5 | Furniture is clear of walls. New overlaps: people inside kiosks, pedestrians in the road, the drafting table in the shelf, the pergola over the kitchen. |
| Scale consistency | 5 | Bins, lamps, kiosks and furniture are about right. Vehicles are 1.5–2.5x too tall, the shelter is about 2 people tall, and the whiteboard is about 4 m wide. |

## Previous issues

| Issue | Status |
|---|---|
| Bus on the pavement, lamps sorted over it | Fixed |
| Bus 28 m long; flat taxi and van | Partly: the lengths are fine, but the sides are too tall (bus 2.5 people, van 2.4, taxi 1.6; should be about 1.8, 1.4 and 0.85) |
| Pod chairs clip the glass | Fixed |
| Shelter 3 people tall, different asset at night | Partly: one asset now, but still about 2 people tall |
| Racks run through the partition | Partly: in an enclosure, but the front is open, and the 4th rack and the AC unit are crowded |
| Pod side table reads as a person | Fixed |
| Boardroom people overlap | Moved: the stacking now happens in the lobby and on the street |
| Lamp and planter collide at the lounge corner | Partly: the west lamp stands on grass beside the slab |
| Lobby booth, leaking ring, lone panes, edge props | Partly: the "41L" sign sits on a wall cap, and a plant sits behind the glass fence |
| Water cooler inside the glass | Fixed |
| Terrace lounger through the rail | Partly: the pergola post and beams sit over the kitchen counter |
| Lounge crowded, partitions end mid-floor | Partly |
| Clock on the wall cap | Fixed |
| Street props | Mostly fixed |
| Off-view sprites | Partly: the dog is still side-on |

## New defects, by severity

1. **Critical: stacked people.**
   - Adam over Haris in the lobby at night.
   - Pairs overlapping on the street.
   - About 15 people packed into 2 tiles ahead of the bus front.
   - 5 people in about 1 tile in people-close.
2. **Critical: people pass through props**, such as figures inside the kiosk stands.
3. **Major:**
   - Pedestrians stand in the road at the crossing.
   - The taxi stops on the edge of the zebra.
4. **Major:** the studio drafting table overlaps the display shelf.
5. **Major:** the pergola sits over the kitchen counter, with an umbrella under the pergola.
6. **Major:** the vehicles are too tall.
7. **Minor:**
   - A billboard-sized engineering whiteboard.
   - Studio chairs pushed into the desk ends.
   - The server enclosure has no front wall.

## Top 5 changes

1. **An occupancy grid for people:**
   - one person per tile, and queue or crowd slots at least 0.6 tile apart;
   - the bus queue at the door positions;
   - kiosks and stands blocked.
2. **Re-run the footprint-overlap check:** drafting table against the shelf, pergola against the counter, chairs against desks, racks against the partition.
3. **Re-height the vehicles:** car about 0.85 of a person, van about 1.4, bus about 1.8.
4. **Resize:** the shelter to about 1.4 people tall, and the whiteboard to about 2 × 1 m.
5. **Keep the road clear:** pedestrians only on the zebra while crossing, and vehicles never stopping on it. Draw a 3/4 dog.
