# Store listing: proposed manifest text

Proposals for the release owner to copy into `extension/package.json`. Nothing here is applied yet.

## displayName

Pick one. The extension name stays `Bullpen`; the subtitle helps search and the tile.

1. `Bullpen: Pixel Office for Claude Code` (recommended)
2. `Bullpen - Claude Code Agents as Pixel Coworkers`
3. `Bullpen` (current; shortest, weakest for search)

## description

Recommended (104 characters):

```
Watch your Claude Code agents work as pixel coworkers in a living isometric office. Local, no telemetry.
```

Alternative (107 characters):

```
A living pixel office for Claude Code: agents read, code, run commands and raise a hand when they need you.
```

## keywords

Ten, most important first:

```json
["claude", "claude code", "anthropic", "ai agents", "agents", "subagents", "pixel art", "pixel office", "isometric", "visualizer"]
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

> Bullpen turns every Claude Code session on your machine into a pixel-art coworker, so you can see who is working, who is stuck and who needs you at a glance.

## Notes for release

- The README references `media/hero.gif`, `media/office-day.png`, `media/office-night.png`, `media/follow.png`, `media/boss.png`, `media/scene.png`, `media/weather.png` and `media/roster.png`. They must be in `extension/media/` and not excluded by `.vscodeignore`.
- The README sits in the `extension/` subfolder of the repository. `vsce` rewrites relative image links against the repository URL, so check that images resolve on the published page (for example by adding `"directory": "extension"` to `repository` in `package.json`, or with `vsce package --baseImagesUrl`). Verify the rendered page before publishing.
- The Marketplace rejects SVG images in the README from untrusted sources; the media above are GIF and PNG, which is fine.
