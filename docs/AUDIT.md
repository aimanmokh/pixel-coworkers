# Bullpen audit — 2026-12-12

Baseline: 192/192 tests, `tsc --noEmit` clean, `vite build` OK (bundle 1,098 kB, 141 kB gzip),
all 18 sprite sets valid. Reviewed by four specialists (art, characters, performance/security,
product) plus a visual pass at 1200×300 (VS Code panel), 1440×900 and 1920×1080.

Ranked by what the viewer feels first.

## Critical (fix before anything else)

1. **Secrets can leak to the screen.** `redactLong` cuts long lines every 8,000 chars; a key that
   straddles a cut survives whole (reproduced with an `sk-ant-…` key). Also missed: quoted JSON
   keys (`"apiKey": "…"`, `"password":"…"`), Azure `AccountKey=`, SendGrid `SG.`, Slack webhooks,
   `glpat-`, `hf_`, `mysql -p<pw>`.
2. **Sessions replay from the start every ~45 minutes.** After a quiet session is forgotten, the next
   scan re-tracks the file with `atStart` and re-sends the whole transcript (and again after any
   transient stat/open error). Found by reading the code, not yet reproduced.
3. **Server restart leaves the page stuck on "reconnecting…"** (new token → 403 forever); client state
   is not reset on a fresh `hello`.

## Readability — can I tell at a glance who is doing what, and who needs me?

- The most important state, **"waiting on you"**, shows a *talking* gesture when seated (`sit-talk`),
  not a raised hand. Faces have no worried look; neutral/focused/tired differ by about 1 px.
- **Everyone looks alike**: one body, baked-in short hair under every hairstyle, plain T-shirts, the
  same height; animations breathe and type in lockstep; a code bob on top of the sprite bob causes
  0–2 px jitter; seated people hop 2 px off still chairs on reactions.
- **Roles are invisible**: the boss is a looping sprite with no face or hair; lead/hire badges are not
  drawn in iso; a hire's colours are unrelated to its lead.
- Many acts fall back to idle or the wrong pose: reading files, publishing, holding a report, typing
  at a standing desk, ping-pong; "plan/design/browse/hang coat" all point at the sky; anyone facing
  away (ne) only ever idles; carried boxes vanish when walking away from the camera.
- Room signs sit at the room's bottom edge and can land on furniture (BOSS sits on the server racks).
- In the 300 px panel, bubbles clip at the top edge and labels pile up in crowds.

## Art

- **Two palettes on screen**: furni (warm pastel) vs the older master palette (people, dog, trees,
  grass, bench, glass, the whole street). Worst clashes: `iso-tree`, `iso-grass`, `iso-bush-flower`,
  `iso-bench`, `iso-glass`.
- **Scale**: people are 20×30 next to chunky furni (desk 64×56, arcade 32×62); agents look childlike,
  the coat rack is taller than a person. Wall decor is drawn far smaller (build light 10×14, clock,
  frames) and reads as specks — and the build light is a key status signal.
- **Dead art**: WORK, DECOR, LOUNGE, TILES, PET, ISO_ENV, ISO_INTERIOR, ISO_ROOMS (and PEOPLE behind a
  never-used fallback); inside live sets, the real interior wall/glass sprites, vehicles, crosswalk,
  rug, buffet, long planter, phone booth and several poses are drawn but never used.
- **Gaps**: one plant, one chair, no clutter, two wall pictures, no posters/signage, a static road,
  nothing indoors glows at night, noisy sage/forest carpets, an invisible street-lamp pole, a visibly
  tiling skyline, a round pod front that reads as noise.

## UX and product

- Only wheel/double-click zoom; no keyboard (zoom, jump to "needs you"), no fit-to-screen: at
  1440×900 the office never fits at 1×. Below 480 px tall the header (Stream-safe + status) is hidden —
  exactly where streamers use the panel.
- Extension empty state says "run `npm run demo`" (impossible in the extension); no "watching
  ~/.claude/projects" hint; port fallback silently breaks hooks.
- Docs are stale: `docs/BUILDING.md` describes a 3-storey tower; ART_STYLE says top-down; ASSETS.md
  misses the iso sets; README has a `<this repo>` placeholder and no screenshot/GIF.
- Distribution: versions disagree (0.1.0 vs 0.7.0), no repository/icon/publisher metadata, no CI,
  no `bin` for `npx bullpen`, each hook install leaves another settings backup.

## Performance

- ~2,000–3,000 `drawSprite` calls per frame redraw a static scene (sky gradient, ~1,750 ground tiles
  each allocating a hash string, ~1,000 floor tiles, walls); ~350 Items and closures rebuilt per frame.
- Not hot: the painter's sort (0.3 ms) and A* (~0.1 ms/path).
- Recolour cache never evicts (20–40 canvases per subagent, forever); first-time sprite render
  paints pixel by pixel. No websocket backpressure.
- Bundle 1.1 MB: ~250k shadowed + ~250k unused sprite pixels.

## What's great (keep it)

The live mapping from transcript to acting is rich (director, reservations, collision-free walking,
progress, drawer); the iso projection, painter's order and integer camera are solid; the furni set
already gives a warm, cohesive look; the hook endpoint and token/origin checks are sound; the test
suite is fast and covers the core.
