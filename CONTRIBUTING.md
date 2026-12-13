# Contributing

Thanks for helping make Pixel Coworkers better.

- **Setup**: Node 20+, `npm install`, then `npm run demo` for a scripted replay or `npm start` to watch
  your live sessions.
- **Before a PR**: `npm run check` (typecheck, tests, build) must pass. Add tests with behaviour changes.
- **Art**: read [docs/ART_STYLE.md](docs/ART_STYLE.md) and [docs/CHARACTERS.md](docs/CHARACTERS.md).
  Sprites are text pixel maps in `src/web/sprites/`; validate and preview them with
  `npx tsx scripts/render-sprites.ts <file>`. Only original art (no assets copied or traced from other
  games or packs, no brands), and record its source in [ASSETS.md](ASSETS.md).
- **Layout**: the office is `src/core/floors/main.ts`; see [docs/BUILDING.md](docs/BUILDING.md).
- **Privacy**: anything that can reach the screen goes through `src/core/redact.ts`. New secret shapes
  need a test in `test/redact-fuzz.test.ts`.
- **Commits**: conventional commits (`feat:`, `fix:`, `docs:` …), small and focused.
