# Bullpen: art direction and readability review

Judge: senior game art director. Overall: **5/10**, a promising asset base wrapped in prototype framing, not ready for a storefront.

## Scores
| Area | Score | Reason |
|---|---|---|
| Readability and focus | 4 | At fit zoom people are 8–10 px specks; nothing in the scene says who needs you (only the sidebar). |
| Hierarchy and composition | 4 | Labels, tags, bubbles and props have equal weight; street and bus take about a third of the frame. |
| Identity and mood | 5 | Cohesive palette but a generic room-builder office; night only changes sky and grass. |
| Character appeal | 5 | Chibi sheet charming at 6x; in game they shrink to lavender shirts with different hair. |
| UI and art integration | 4 | Plain bubbles overlap; tags illegible; toggles look like unstyled checkboxes. |
| Perceived polish | 5 | Good furniture pixel work; vehicles and bus shelter are flat boxes in another style; clipped bubbles; hard-edged skyline. |

## Top 15 (ranked)
1. **Critical: fit zoom wastes the screen.** Building is about 45% of the width; the vignette eats about 20%; road, bus and grass take about a third. Fix: fit to the building plus 1 tile of pavement, crop the road to one lane, drop or soften the vignette.
2. **Critical: nothing in the world shows who needs attention.** Fix: a constant-size amber floor ring plus a raised-hand icon; dim other bubbles while someone waits.
3. **Critical: vehicles and bus shelter break the art style.** Flat, no outline; shelter bigger than the mail room, bus longer than the canteen; the red bus is the focal point. Fix: redraw in the furniture style at about 60% size, desaturate, lower contrast at night.
4. **Critical: bubbles overlap and clip.** Stacked report bubbles, typing pill over text, words cut mid-way. Fix: collision layout, never draw the pill over text, cap at 2–3 bubbles with a +N.
5. **Major: every hire looks the same** (lavender team shirts). Fix: team colour on lanyard or dot; individual shirt colours; silhouette accessories.
6. **Major: name tags illegible and colliding.** Fix: dots or initials below a zoom threshold; a pixel font with outline above it; no overlaps.
7. **Major: room labels compete with people labels.** Fix: floor decals in tone-on-tone caps; drop obvious ones.
8. **Major: night is fake.** Interior stays at daylight brightness. Fix: cool multiply, warm lamp pools, monitor glow, lit windows, dark empty desks.
9. **Major: the office is full of empty furniture** (16 desks for 1–2 people; 24 boardroom chairs). Fix: scale the furnished area to headcount or fill with clutter; cluster people.
10. **Major: the skyline is a hard strip in a void.** Fix: full-width sky gradient, hazy ends, parallax layer, stars.
11. **Major: UI chrome reads as a developer tool.** Fix: real toggles, per-agent marker colours, collapse hires under leads, contrast, collapsible sidebar.
12. **Major: three clashing bubble styles; the terminal covers its room.** Fix: one 9-slice pixel bubble family with type icons; anchor the terminal clear of walls.
13. **Minor: lobby floor still has confetti speckle.** Fix: −70% density, half the contrast.
14. **Minor: partitions make a maze.** Fix: thinner, glass or planters inside; solid walls only at the edges.
15. **Minor: street lamps cross the interior.** Fix: shorter posts, sort behind, fade when overlapping.

## The three changes that would most improve it
1. Reframe around the people: tight fit, thin street, no vignette, people at least 2.5x on screen.
2. A real attention system: needs-you beacon, per-agent colours, one bubble family with layout and cap, zoom-based labels, floor-decal room names.
3. Unify the style and add real lighting: redraw vehicles and shelter; a proper night pass; a full-width skyline.

**Keep:** the furniture sheets (work, lounge, props), the dog, and the expression set.
