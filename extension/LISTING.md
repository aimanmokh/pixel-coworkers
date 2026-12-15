# Store listing: proposed manifest text

Proposals for the release owner to copy into `extension/package.json`. `description` and `keywords` below are applied; the rest are proposals.

## displayName

Applied: `Pixel Coworkers: See Your Claude Code Agents`. The product name is Pixel Coworkers; the
subtitle helps search and the tile. The extension ID is `aimanmokh.pixel-coworkers`.

## description

Applied (139 characters):

```
See your Claude Code agents as anime pixel coworkers in an isometric office. Walk as the boss, talk to them, build your office. Local only.
```

Shorter alternative (104 characters):

```
Watch your Claude Code agents work as pixel coworkers in a living isometric office. Local, no telemetry.
```

## keywords

Applied, ten, most important first:

```json
["claude", "claude code", "ai agents", "subagents", "pixel art", "anime", "pixel office", "isometric", "visualizer", "office editor"]
```

## categories

Allowed values from the VS Code list. Recommended:

```json
["AI", "Visualization", "Other"]
```

`AI` is where Claude Code users browse; `Visualization` describes what it does. If only two are wanted, drop `Other`.

## galleryBanner

Matches the icon's background (`#14111b`, also the office's loading screen) so the icon stands out:

```json
"galleryBanner": { "color": "#14111b", "theme": "dark" }
```

The current `#2a2233` also works; it is a step lighter than the icon.

## Social / blurb line

> Pixel Coworkers turns every Claude Code session on your machine into a pixel-art coworker. Watch who is working, who is stuck and who needs you, walk over as the boss to talk to them, and build the office yourself.

## Notes for release

- The listing README is generated from the root `README.md` (see PUBLISHING.md). It shows every file in `extension/media/` (23 pictures for 1.1.0), and `test/extension-readme.test.ts` fails if one there is not used. They must be in `extension/media/` and not excluded by `.vscodeignore`; `build.mjs --stage` fails if one is missing.
- `build.mjs --stage` runs the root README through `readme.mjs`: `extension/media/` becomes `media/`, then images are linked at the raw GitHub files (or inlined as data URIs with `BULLPEN_INLINE_IMAGES=1`). Check the staged README and the rendered page before publishing.
- The Marketplace rejects SVG images in the README from untrusted sources; the media above are GIF and PNG, which is fine.
