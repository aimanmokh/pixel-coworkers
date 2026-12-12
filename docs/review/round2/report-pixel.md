# Pixel-art technique: round 2 (13 December 2026)

Judged from screenshots and sprite sheets only, after the attention-to-detail merges. The previous review is in `../report-pixel.md`.

**Overall: 6.5/10** (round 1: 5). The street now belongs to the same world. Lighting, weather and the outline policy still split the style.

## Scores

| Area | Score | Reason |
|---|---|---|
| Overall | 6.5 | One coherent kit with leftover seams. |
| Outline and cluster quality | 6 | Furniture clusters are clean (bookcases, racks, kitchen run). The wall-cap zipper and soft light pools remain. |
| Palette discipline | 7 | Hue families are consistent. The snow and rain states keep a saturated summer palette. |
| Style consistency | 5 | People and the bus have dark outlines, but most furniture has selective or light outlines. Floor-stencil room names are a third style. |
| Characters and faces | 6 | The face kit reads at 3x. At 1x the eyes drift, and the hijab and back-hair heads read as blobs. |
| Lighting technique | 5 | Interior night warmth is nice. Road and lamp pools are smooth radial ellipses, and the snow and rain skies keep a full sun. |
| Animation readability | 6 | The 4-frame walk has clear leg passing. The talk frames differ by about 1 px, and the arm-out gesture barely changes. |

## Previous issues

| Issue | Status |
|---|---|
| Flat vector vehicles | Fixed: the bus, taxi and van are outlined and framed. |
| Lamp drawn over the bus | Fixed |
| Smooth gradient lighting | Partly: road pools are still soft ellipses and the window spill is a gradient. The horizon is now hard. |
| Oversized, flat bus shelter | Partly: the size is right. The roof is still a flat slab, and the roof variants have hairline legs. |
| Zipper wall caps | **Not fixed** |
| Noisy spiky plant | Partly |
| Blurred horizon and moon | The horizon is fixed. The moon is still a soft dot. |
| Seated chair-back "backpack" | Fixed |
| Reception banding and floating monitor | Partly: the monitor now has a stand. The front curve still bands. |
| Lockers without an outline | Fixed |
| Bare trees | Mostly fixed |
| Lollipop street trees | Partly: still on a 2 px stick. |
| Pedestrian faces differ from the agents' | Fixed |
| Faces at 1x | Partly |
| Huddle glass ring | Fixed |

## New defects, by severity

1. **Major: weather does not change the light.** Snow shows a blue sky, a sun and green trees, with no snow on roofs. Rain shows the sun.
2. **Major: the outline policy is split.** Characters look pasted onto the furniture.
3. **Major: the floor-stencil room names** are large, jaggy, semi-transparent strokes with broken 2:1 stepping.
4. **Medium:** the hijab head is a 2-tone blob, and its glasses sit at forehead height.
5. **Medium:** back-view hair reads as a helmet with a stray light stroke.
6. **Medium:** stray confetti pixels read as noise.
7. **Medium:** night pools on the zebra crossing band with its stripes.
8. **Minor:** the skyline repeat is obvious; the hedge speckle and the grass daisies tile in a grid.
9. **Minor:** heavy black name plates, and plates overlap in the lobby at night.

## Top 5 changes

1. **One outline rule:** a dark hue-shifted outline for furniture, or selective outlines for the characters.
2. **Real weather palettes:** an overcast sky, snow caps and bare trees for snow; a grey ramp, darker ground and puddles for rain.
3. **Quantise all lighting** into 2–3 stepped tones or an ordered dither.
4. **Fix the wall caps and the floor stencils:** small decals or plaques in proper pixel type.
5. **Character polish:** hijab folds, back-hair shading, talk frames at least 3 px apart, and gesture arcs.
