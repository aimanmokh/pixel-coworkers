# Bullpen: pixel-art technique review

Judge: pixel artist. Overall: **5/10**. The interior kit is close to shippable (about 7/10). The street, vehicles and lighting are placeholder quality and set the first impression.

## Scores
| Area | Score | Reason |
|---|---|---|
| Line and outline | 5 | Interiors are clean, but vehicles and the shelter lack outlines, lockers have a partial one, and wall caps are a black-and-white zipper. |
| Clusters and cleanliness | 6 | Desks, sofas and racks are tidy; the spiky plant is noisy, bare-tree twigs are purple haze, and the reception curve is banded. |
| Shading and light | 5 | Furniture is lit top-left, but night uses smooth vector gradients (radial glows, gradient shadows, blurred vignette and horizon); vehicles are flat fills. |
| Style consistency | 4 | Three styles: outlined interiors, flat low-poly street objects, a smooth-painted lighting layer; two clashing plant styles. |
| Readability | 6 | Fine at zoom; at fit zoom people dissolve and faces are unreadable. |

## Top 15 (ranked)
1. **Critical: bus, van and taxi are flat vector boxes.** No outline, texture or wheel arches; wheels are dots; the bus stripe runs through the door. Fix: redraw in the furniture style with outline, 3-tone faces, framed windows with highlights, wheel wells, and a stripe that stops at the door.
2. **Critical: street-lamp heads and pools drawn on the bus roof** (a sort error). Fix: sort lamps by base tile, or keep poles out of the lane footprint.
3. **Critical for style: smooth gradient lighting** (anti-aliasing in pixel art). Fix: 2–3 stepped ellipses or ordered dither; hard-edged flat translucent shadows.
4. **Major: the bus shelter is oversized** (about 3 people long) and flat, with mixed blue and black outline, a blank ad and a slab bench. Fix: about 2×1 tiles, one outline colour, lip highlight, shaded underside, a poster, bench slats.
5. **Major: zipper wall caps** (alternating 2 px black and white). Fix: a clean 2:1 line in one outline colour plus a 1 px inner highlight.
6. **Major: the spiky potted plant is noisy** (speckle) and clashes with the clean fiddle-leaf plant. Fix: 3–4 clusters per leaf with clean 1:1 or 2:1 edges, using the lounge plant's shading.
7. **The horizon and skyline sit on the grass with a blurred alpha fade; the moon is blurred.** Fix: a hard horizon edge (road, fence or hedge row); a crisp pixel moon with a 1-tone rim.
8. **People against furniture: the seated chair back sticks out like a backpack, and the chair base shows under the feet;** outdoor people and the shelter break the ratio. Fix: a seated mask; one ratio everywhere.
9. **The reception desk curve is banded;** the end cap is separated by a seam; the monitor floats with no stand. Fix: uneven step lengths, merge the cap, add a stand.
10. **Major: lockers** miss outline on the top front edge; the blue front and grey side read as two materials. Fix: one hue family, full outline, 1 px top highlight.
11. **Bare trees:** purple 1 px twig tips, a stepped trunk, a planter that reads as a hay bale. Fix: twigs in the trunk colour family, a continuous trunk, an outlined planter with a soil top and rim.
12. **Street trees are lollipops** (round blob on a 2 px stick). Fix: a 3–4 px outlined trunk, a canopy of 2–3 clusters, an underside shadow.
13. **Pedestrians have full front faces** with big eyes and blush, unlike the agents. Fix: the same face rules, or simplify them as background extras at the same pixel scale.
14. **Faces at 1x:** brown eyes on dark skin are near invisible; tired and asleep look the same; mouths sit off-centre. Fix: near-black eyes or a 1 px glint; each expression differs in at least 2 pixels; centred mouths.
15. **Huddle glass ring:** gaps in the front arcs, broken posts, thick uneven glints. Fix: close the ellipse with standard step patterns; continuous posts; 1 px glints at 2:1.

Minor: the faucet reads as a funnel; the dog has a lighter outline; night window panes lack detail; the grass and tile repeat is visible. (A red pixel on sheets is an anchor marker and is ignored.)

## The three changes that would raise quality most
1. Redraw all street objects (bus, van, taxi, shelter, trees, lamps) in the interior style, and fix the lamp-over-bus sort.
2. Quantise the lighting and atmosphere into stepped or dithered pixel light, with a hard horizon.
3. An interior consistency pass: one plant style, clean wall caps, lockers, reception desk, huddle ring.
