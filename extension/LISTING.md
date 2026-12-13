# Store listing: proposed manifest text

Proposals for the release owner to copy into `extension/package.json`. `description` and `keywords` below are applied; the rest are proposals.

## displayName

Pick one. The extension name stays `Bullpen`; the subtitle helps search and the tile.

1. `Bullpen: Pixel Office for Claude Code` (recommended)
2. `Bullpen - Claude Code Agents as Pixel Coworkers`
3. `Bullpen` (current; shortest, weakest for search)

## description

Applied (140 characters):

```
Watch your Claude Code agents work as pixel coworkers in an isometric office. Walk as the boss, talk to them, build your office. Local only.
```

Shorter alternative (104 characters):

```
Watch your Claude Code agents work as pixel coworkers in a living isometric office. Local, no telemetry.
```

## keywords

Applied, ten, most important first:

```json
["claude", "claude code", "anthropic", "ai agents", "subagents", "pixel art", "pixel office", "isometric", "visualizer", "office editor"]
```

## categories

Allowed values from the VS Code list. Recommended:

```json
["AI", "Visualization", "Other"]
```

`AI` is where Claude Code users browse; `Visualization` describes what it does. If only two are wanted, drop `Other`.

## galleryBanner

Matches the icon's background (`#14111b`, also the office's loading screen) so the amber mug stands out:

```json
"galleryBanner": { "color": "#14111b", "theme": "dark" }
```

The current `#2a2233` also works; it is a step lighter than the icon.

## Social / blurb line

> Bullpen turns every Claude Code session on your machine into a pixel-art coworker. Watch who is working, who is stuck and who needs you, walk over as the boss to talk to them, and build the office yourself.

## Notes for release

- The README references `media/hero.gif`, `media/office-day.png`, `media/office-night.png`, `media/follow.png`, `media/boss-talk.png`, `media/dog.png`, `media/editor.png`, `media/editor-templates.png`, `media/scene.png`, `media/weather.png` and `media/roster.png`. They must be in `extension/media/` and not excluded by `.vscodeignore`; `build.mjs --stage` fails if one is missing. The old `media/boss.png` is no longer referenced.
- `build.mjs --stage` runs the README through `readme.mjs`: relative images are inlined as data URIs (or pointed at an https `imageBase`). With eleven images inlined, check the staged README size and the rendered page before publishing.
- The Marketplace rejects SVG images in the README from untrusted sources; the media above are GIF and PNG, which is fine.
