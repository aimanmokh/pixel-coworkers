# Colour and lighting: round 2 (13 December 2026)

Judged from screenshots and sprite sheets only, within the client's preferred warm, smooth night lighting. The previous review is in `../report-colour.md`.

**Overall: 6/10** (round 1: 5). Night is now a real, warm, smooth pass. Dusk, rain and snow are still only a new sky over a midday scene.

## Scores

| Area | Score | Reason |
|---|---|---|
| Palette harmony | 7 | Cream, tan, sage and teal hold together, and the vehicles now fit. There are still about 6 floor families and some stray reds in the decor. |
| Value and readability | 6 | Interiors are high-key throughout. The dashed wall cap remains. In snow the ground and the pavement merge. |
| Semantic colour | 5 | The sidebar uses red for normal work states. ASK amber sits too close to FAIL red. |
| Lighting (sources, pools) | 6.5 | Warm glow, lit floor lamps and terrace string lights. No falloff, no glowing screens, no spill outside. |
| Transitions | 4 | Night is about 7. Dusk, rain and snow are about 2–3 each. |
| UI panel colour | 6.5 | Readable. Red status text and pure-white bubbles drag it down. |

## Previous issues

| Issue | Status |
|---|---|
| Night interior unlit | Mostly fixed (no falloff) |
| Red overloaded in the decor | Partly |
| Sidebar uses red for "thinking" | **Not fixed** |
| No window spill at night | Partly: the panes are warm, but nothing reaches the ground |
| Street pools on the bus roof | Fixed, though faint |
| Muddy sun and moon | Fixed |
| Daytime vignette | Fixed |
| Flat vehicles | Fixed |
| Terrazzo confetti | Mostly fixed |
| Too many floor hues | Not fixed |
| Dashed wall-cap outline | Not fixed |
| No hue shift in shadows | Partly |
| Grass too green at night | Fixed |
| Flat night sky | Fixed |
| UI and label contrast | Partly |

## New defects, by severity

1. **Major:**
   - Dusk does not light the scene; only the sky changes.
   - Rain looks sunny: blue sky, sun, no wet road, faint streaks.
   - Snow keeps the sun, the pavement and the snowfield merge, and the trees stay green.
2. **Major:** night light has no falloff. Rooms sit at about 90% of day edge to edge, and the outer face is as bright as the inside.
3. **Major:** screens, the vending machine and the arcade do not glow at night.
4. **Moderate:** the street lamps light too little.
5. **Moderate:** ASK is orange-red next to red FAIL, and coral swatches make normal rows look like failures.
6. **Minor:**
   - Pure-white bubbles are the brightest thing at night.
   - The white road cracks read as glitches.
   - There is a hard night horizon with no city glow.

## Top 5 changes

1. **A scene grade per dusk and weather:**
   - dusk: a warm multiply and lamps fading in;
   - rain: a grey sky, no sun, a cool multiply, a wet road and denser streaks;
   - snow: an overcast sky, with the pavements darker and bluer than the snowfield.
2. **Red only for errors:** work states in green or violet, and ASK in amber `#ffb224`.
3. **Shape the night light:** about 70% at room edges, a darker outer face, glows on screens, the vending machine and the arcade, and window spill on the ground.
4. **Stronger street lamps at night:** about 2× the pool, and a small bloom on each head.
5. **A solid wall cap and three floor families.**
