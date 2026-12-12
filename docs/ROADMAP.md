# Bullpen roadmap

Built from [AUDIT.md](AUDIT.md). Each item: impact (H/M/L), effort (S/M/L), how it is verified.
Every milestone ends with: tests + typecheck + build green, a browser check at 1200×300 / 1440×900 /
1920×1080, an independent reviewer pass (the art director signs off art), and before/after shots.

## Status (2026-12-12)

- **M1 done**: redaction seams and rules with fuzz tests, no replays, clear "cannot connect", raised
  hand + worried face, team colours and badges, boss as a person, per-person animation timing, room
  signs, keyboard camera and fit zoom, slim bar in short panels, docs; review findings fixed.
- **M2 done and approved**: style bible (D1-D4) and character system (7 decisions).
- **M3 mostly done**: one-palette outdoor and dog, trimmed props, status board, wall art, plant and
  chair variety, desk clutter, night glow, production people library and the layered runtime
  (being switched on). Left: retire the dead sprite sets.
- **M4 partly done**: static backdrop cached, ImageData sprite rendering, recolour eviction,
  websocket backpressure, capped sets, atomic settings writes. Left: prebuilt static items, bundle
  trim (comes with retiring dead sets).
- **M5 partly done**: while-you-were-away card, confetti on finishing, taxi/bus/courier traffic, dog
  sits with whoever needs you, snapshot export. Left: pair interactions in the story, sound, weather.
- **M6 partly done**: extension demo and hook commands, honest empty state, metadata, CI, CHANGELOG,
  CONTRIBUTING, `bullpen` bin, README screenshot. Left: VSIX rebuild, public release (needs the
  maintainer's go-ahead).

## M1 — Trust and readability (quick, high-impact)

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Overlapping redaction chunks + new secret rules + fuzz/property tests (secret at any offset never survives; redact is idempotent; parse never throws) | H | S | new tests |
| Stop the ~45-min replay loop (remember offsets; re-track `atEnd`) | H | S | tailer/discover tests |
| Client shows "denied" on 403 and resets state on a new `hello` | M | S | net test + manual restart |
| Seated "waiting on you" = raised hand; worried face; boss gets face, hair and reactions | H | S–M | screenshot at 1×, unit tests on pose mapping |
| Per-person animation phase, restart on pose change, drop code bob/hop on iso sprites | M | S | visual + pose tests |
| Lead/hire badge in iso; hires tinted by their lead | H | S | screenshot |
| Room signs at room centroid, never on furniture | M | S | test: sign tile is walkable floor |
| Keyboard (+/− zoom, 0 fit, N = jump to who needs me), fit-to-screen zoom, Stream-safe + status visible in short panels | H | S | manual at 1200×300 |
| Fix stale docs (BUILDING, ART_STYLE, ASSETS, README placeholder) | M | S | review |

## M2 — Style bible and character system (gate: your approval)

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Style bible in docs/ART_STYLE.md: one palette, light, outline, ramps, proportions, anchors, do/don't sheet | H | M | art director review |
| Character sheet: 3 builds + height variant, outfit layer (tee, shirt, hoodie, blazer, skirt, tudung), hair layer (~8 styles, no baked hair), accessories (glasses, headphones, beard, cap, lanyard), role looks (boss, lead, Explore/Plan/reviewer cues), people at furni scale (~24×36) | H | L | **you approve the sheet** before the redraw |
| Faces: 3/4 eyes, worried, sad, asleep, talking mouth | H | M | sheet + 1× check |

## M3 — Characters and asset overhaul

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Core animation set, both facings: idle, walk, sit, type, read, write on board, phone, drink, eat, stretch, wave, point, cheer, facepalm, carry, hold paper, sleep at desk, ping-pong swing | H | L | sheets + in-scene check |
| Pair animations lined up: handover, high-five, face-to-face chat with nod | H | M–L | scripted scene test |
| Port the leftover master sprites (tree, grass, bush, bench, glass, dog, street) to the furni palette; real interior wall/glass sprites | H | M | sheet + scene |
| Variety: plant, chair, clutter, poster and rug variants; desk clutter that grows with work; wall decor at furniture scale; build light as a readable status panel | H | M | scene check |
| Night glow (lamps, screens, vending, arcade), calmer carpets, visible lamp posts, skyline without visible tiling | M | M | night screenshot |
| Retire dead sets; record provenance in ASSETS.md | M | S | bundle size drops |

## M4 — Performance

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Cache static layers offscreen (sky, ground, skyline, floor, slabs, back walls); rebuild on minute/night change | H | M | frame time < 16 ms with 60 agents (bench) |
| Prebuild static Items; per-frame only people, dog, fading bits; cache text widths | M | S | bench |
| Evict recolour cache on leave; render sprites via ImageData | M | S | memory stable over a long session |
| Websocket backpressure; cap long-lived sets; atomic settings write | M | S | tests |
| Strip shadowed/unused sprites at build; pack to RLE or a PNG atlas | M | M | bundle < 500 kB |

## M5 — Life and delight

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Interactions in the story: reports handed over, high-fives on green tests, huddles at the board, waves on arrival | H | M | demo replay |
| "While you were away" summary card | H | M | test + screenshot |
| Celebrations on ship / all todos done; dog greets hires and sits by whoever needs you | M | S | demo |
| Street life: taxis, bus with hires, courier on web fetch, crosswalk | M | M | demo |
| Opt-in sound cues; weather and seasons on the outdoor scene | M | M | settings toggle |
| Screenshot / GIF export with stream-safe forced on | H | M | export works in browser + extension |

## M6 — Ship it

| Item | Impact | Effort | Verify |
|---|---|---|---|
| Extension: "Play demo" empty state (bundled demo), commands (install/uninstall hooks, stream-safe), settings (root, defaults), port-fallback warning | H | M | VSIX smoke test |
| Marketplace/Open VSX metadata, 128 px icon, aligned versions, CHANGELOG, CONTRIBUTING | M | S | `vsce package` clean |
| CLI: `bin` entry, prebuilt dist, `engines`, `npx bullpen` | M | M | fresh install test |
| CI (test, typecheck, build, package) and a release workflow | M | S | green run |
| README with hero GIF, troubleshooting, FAQ | H | S | review |
| Public GitHub release (MIT) — **only after you say go** | H | S | you approve |

## Order and gates

M1 starts as soon as you approve this plan. M2 stops for your approval of the style bible and the
character sheet before the full redraw in M3. Nothing is pushed or published without your go-ahead.
