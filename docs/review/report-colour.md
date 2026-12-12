# Bullpen: colour and lighting review

Judge: colour and lighting artist. Overall: **5/10**. Charming sprite work in an unlit diorama. "Night" is a dark sky plus a mauve multiply and a vignette over a scene still lit like midday.

## Scores
| Area | Score | Reason |
|---|---|---|
| Palette harmony | 6 | The warm cream, tan and sage interior is coherent, but there are 6 competing floor hues, confetti specks, and flat vehicles. |
| Value and contrast | 6 | The interior is almost all high-key, so walls, floors and caps merge; the black-and-white dashed wall-cap outline is the loudest edge on screen. |
| Accents and status | 5 | Amber works; red is spent on decor (mugs, vending machine, bus, umbrella, books, bean bag); the sidebar uses red for "thinking"; status squares on tags are about 3 px. |
| Lighting and shadows | 4 | Light direction is consistent, but shadows are neutral grey (#9f9693), there are no indoor pools, windows cast nothing, and street pools are painted on the bus roof. |
| Day and night | 4 | Only the sky, skyline, grass and vignette change; the interior is multiplied to dusty mauve; no warm-in, cool-out contrast. |

## Top 15 (ranked)
1. **Critical: the night interior is unlit.** Fix: a cool ambient multiply (#3a3f66 at about 55%), additive warm pools (#ffcf8a at 35–45%, radial about 3 tiles) at ceilings, monitors, lamps and the vending machine; interior floors at about 80% of their day value.
2. **Critical: red is overloaded, so the error state is lost.** Fix: reserve #e5484d for errors. Mugs to #f2ede4 or #6b9ac4, vending to #d8693c, bus to #c9553a, bean bag to #e89a6b.
3. **Major: the sidebar uses red for "thinking".** Fix: violet #8b7cf6.
4. **Major: no window light spills at night.** Fix: a warm parallelogram (#ffcf8a at 20–25%) on the ground under each window; panes #ffd9a0.
5. **Major: street-light pools are drawn on the bus roof, and the poles look like they stand on the bus.** Fix: 2:1 ground ellipses in #ffcc7a at 35%; sort poles by their ground anchor; lamp head #fff1c4 with a bloom.
6. **Major: muddy moon (#514f65) and sun (#6a6352).** Fix: moon #eef0ff with rim #c9cff5 and halo #6a70b8 at 30%; sun #fff2c2 with halo #ffe08a, or remove it.
7. **Major: a heavy dark vignette in daytime.** Fix: a light haze (#dfe8ee) by day; the heavy vignette at night only.
8. **Major: flat, unoutlined vehicles.** Fix: 1 px outline #2a2233, a two-tone roof, glass reflections (#d8eef8 over #7fb3d1), wheel-arch shadows; roof #e2735f.
9. **Major: terrazzo confetti.** Fix: two near-base tones (#e9e1d3, #d9cfbe) at half the density.
10. **Major: too many floor hues.** Fix: planks #e2c08f or #c99c62; teal #5c8f80; three floor families.
11. **Major: the wall-cap outline is a black-and-white dash ("marching ants").** Fix: a solid #fffaf2 cap over a #8c7a66 under-edge; outline exterior silhouettes only, in #3a2f2a.
12. **Minor: no hue shift in shadows.** Fix: multiply #6b5f8a at 30% indoors and #2b3a5a outdoors; wood shade #8a5a3c.
13. **Minor: grass is too saturated by day and stays green at night.** Fix: day #5a9a52 with tufts #6fae5f and #467c41; night #1e2b36 with tufts #2a3a44.
14. **Minor: the night sky and skyline are flat.** Fix: sky #0f1230 to #2b2a55 with a city glow #5a3f6a; skyline #1a1d33 with windows #ffd27a, #ffe9b0 and a rare #9fd3ff; 1 px stars #c9cff5.
15. **Minor: UI and labels lack contrast.** Fix: panel #1c1a26 with divider #3a3550; pills at 85% opacity with a 1 px status-colour border; status dot at least 5 px.

Notes: the bus-shelter roof (#a0d0f8) reads as toy plastic; the floor lamps cast nothing; the cyan server LEDs are good.

## Proposed palette (ramps dark to light; shadows cooler and more violet, highlights warmer)
| Role | Colours |
|---|---|
| Ink | #1c1a26, #2a2233, #3a2f2a |
| Floor, warm | #b9ad9c, #d9cfbe, #ebe3d5, #f7f1e6 |
| Floor, sage | #8fa38a, #b4c4a4, #cad6bd |
| Floor, deep (library and archive) | #3f5f5a, #5c8f80, #7aa898 |
| Floor, tile | #a9b3c0, #c9d1db, #e3e8ee |
| Wall face | #c8b8a4, #e9dfd0, #f6efe3 |
| Cap and trim | cap #fffaf2, under-edge #8c7a66, skirting #c99c62 |
| Wood | #5e3b2a, #8a5a3c, #b8834f, #d9a96a, #ecc995 |
| Fabric, sofa | #2f6f66, #3f9a8a, #6cc4b2, #a8e3d4 |
| Fabric, chair | #2e4f8f, #4a78c4, #7fa6e0 |
| Fabric, soft accent | #8a6bc4, #b49be6 |
| Metal and tech | #23262f, #3a3f4c, #5b6272, #8d95a6, #c4cad6 |
| Screens | off #16202c, code #3fd0c0, UI glow #6b9ac4 |
| Foliage | #2f5a3a, #467c41, #5a9a52, #7dbb5e, #b4dc7a |
| Ground, day | grass #5a9a52, #467c41; sidewalk #c9cfd6, #aab2bd; road #4a4f5c, #3a3e4a; lane line #e6c14a |
| Ground, night | grass #1e2b36; sidewalk #3a4054; road #1d2030; lane line #8a7434 |
| Sky, day | #6fa8d6, #a9cfe8, haze #e4eef2; skyline #b8c4d2, #9aa8ba, #d6dde6 |
| Sky, night | #0f1230, #2b2a55, glow #5a3f6a; skyline #1a1d33; moon #eef0ff |
| Light, night | indoor #ffcf8a; sodium #ffcc7a; lamp head #fff1c4; window #ffd9a0; ambient #3a3f66 |
| Decor accents (never pure red) | #d8693c, #e6b13a, #e89a6b |
| Status (reserved) | working #3ccf7a; needs you #ffb224; thinking #8b7cf6; error #e5484d; idle #7d7a8c |
| UI | bg #14111c; panel #1c1a26; divider #3a3550; text #ecebf2; muted #8c88a0 |

## The three changes that would help most
1. A real night lighting pass (day/night score 4 to about 7).
2. Reserve the status colours; make the in-scene status markers at least 5 px.
3. Calm the value plan: solid wall caps, no confetti, desaturated planks, lifted teal, outlined vehicles, hue-shifted shadows, no daytime vignette, a proper sun and moon.
