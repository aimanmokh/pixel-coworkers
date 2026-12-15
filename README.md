# Pixel Coworkers

[![VS Code Marketplace installs](https://flat.badgen.net/vs-marketplace/i/aimanmokh.pixel-coworkers?label=VS%20Marketplace%20installs)](https://marketplace.visualstudio.com/items?itemName=aimanmokh.pixel-coworkers)
[![Open VSX downloads](https://img.shields.io/open-vsx/dt/aimanmokh/pixel-coworkers?style=flat-square&label=Open%20VSX%20downloads)](https://open-vsx.org/extension/aimanmokh/pixel-coworkers)
[![Latest version](https://img.shields.io/open-vsx/v/aimanmokh/pixel-coworkers?style=flat-square&label=version)](https://open-vsx.org/extension/aimanmokh/pixel-coworkers)
[![License](https://img.shields.io/github/license/aimanmokh/pixel-coworkers?style=flat-square)](https://github.com/aimanmokh/pixel-coworkers/blob/main/LICENSE)

**Your Claude Code sessions, as coworkers in a pixel-art office.**

Pixel Coworkers opens an isometric pixel office in VS Code (or in your browser). Every Claude Code session on your machine walks in as a coworker and acts out what it is doing: it reads at the filing cabinet, types the real diff at its desk, runs commands at the terminal and raises its hand when it needs you. Subagents walk in from the street as new hires in their lead's team colour, work in the boardroom and bring their reports back. Walk the floor as the boss, talk to your agents, and build your own office. It all runs on your machine.

It is a toy first and a monitor second: pleasant to keep open on a second screen, and useful when you want to know at a glance who is working, who is stuck and who is waiting on you.

![Pixel Coworkers: a busy isometric pixel office, with agents walking between desks, the filing cabinets and the boardroom while others type at their monitors](extension/media/hero.gif)

| | |
|---|---|
| ![The office by day: agents at their desks, a meeting in the boardroom and the street outside the narrow front of the building](extension/media/office-day.png) | ![The same office at night, with the lights on inside and the street lamps lit](extension/media/office-night.png) |
| ![Following one agent: the camera is zoomed in on them and their record panel lists prompts, diffs and commands](extension/media/follow.png) | ![Walk as Boss: the boss stands next to an agent under an "E: talk · Q: see work" prompt, with the talk box open over the agent's head](extension/media/boss-talk.png) |
| ![The boss petting the office dog, with pixel hearts rising over the dog](extension/media/dog.png) | ![The office editor: the furniture catalog with a search box on one side and the inspector for the selected piece on the other](extension/media/editor.png) |
| ![The editor's template gallery with small plans of Blank, Classic office, Small studio and Big open office, or a building turned on its site](extension/media/editor-templates.png) | ![The Scene settings panel with time of day, time speed, weather, season and chat bubbles](extension/media/scene.png) |
| ![Rain falling on the street in front of the office](extension/media/weather.png) | ![The roster: each agent with a pixel portrait, a status pip, a context meter and their hired helpers](extension/media/roster.png) |

## What you'll see

| When Claude Code... | ...in the office |
|---|---|
| gets a prompt | A note lands on the agent's desk and they read it |
| is thinking | They swivel in their chair with a `…` bubble, for as long as the model is working |
| replies | A chat bubble with the real text |
| reads files (`Read`, `Grep`, `Glob`) | They walk to the filing cabinet (`×7` for seven files in a row) |
| edits files (`Edit`, `Write`) | They type at their desk; the monitor card shows the real diff |
| runs a command (`Bash`) | They go to the terminal; the card shows the command and its output |
| passes or fails tests | A fist pump and a green ✓, or a facepalm and a red ✗ |
| searches the web or uses a skill (`WebSearch`, `WebFetch`, skills) | A trip to the bookshelf |
| calls an MCP tool | A visit to the mail room |
| writes a todo list | The plan goes up on the big whiteboard, every task in full, with a progress bar |
| starts subagents | New hires walk in from the street wearing their lead's team colour and a team badge. They fill the boardroom, then the round meeting pod, the lounge, the canteen and the terrace; they hand in their reports and leave |
| sends a message to another agent (`SendMessage`) | They walk over and talk |
| waits for your permission | Hand up, amber bubble, and the tab title reads `(1) needs you` |
| compacts its context | Files boxed up and carried to the archive |
| goes idle | Coffee, then now and then a longer break (ping-pong, the arcade, a snack, the terrace), then dozing at the desk. The office dog may come over to say hello |

The **roster** on the side lists everyone on the floor with a pixel portrait, a status pip and their hired helpers. A meter shows how full each agent's **context window** is (also a thin bar under their name tag: green, amber from 60%, red from 85%), and each session shows its **progress**: tasks done and left, and how many hired agents have finished. Click anyone to open their record and have the camera follow them.

**Look:** click someone and choose **Look** to pick how that project's agent appears (build, outfit, hair or tudung, skin, team colour, trousers, shoes, glasses and more, with a live preview). Every session in that project then looks the same; **Reset** brings back the generated look. Choices are saved in `~/.bullpen/cast.json`. You can also pick a sprite pack there (see Sprite packs below).

**Also in the office:**

- **Sound** (header toggle, off by default): synthesised office sounds and status cues, such as a chime when someone needs you and a ding when tests pass, with a mixer (Status, Office, Breaks, Street, Ambience) and an "Important only" switch.
- **Radio** (header toggle, off by default): a quiet chiptune loop, bright by day and mellow at night, with a new song every three hours.
- **Snapshot** (top right): saves a picture with prompts and code hidden.
- **While you were away:** come back after a while and a small card tells you what happened.

## Walk as Boss

Press `B` (or click **Walk as Boss** in the header) to get up from the boss desk and walk the office yourself. The camera follows you; zooming keeps the follow, and a pan or `1` snaps back to you while the mode is on.

| Key | What it does |
|---|---|
| `B` | Start or stop walking (stopping walks you back to sit at your desk) |
| `W` `A` `S` `D` / arrow keys | Walk, in 8 directions: `W` / `↑` is straight up the screen, `D` / `→` straight right, and two keys together (`W`+`D`, `S`+`A`...) walk the screen diagonal at the same pace |
| Hold `Shift` | Run. `Shift` + click runs to where you clicked |
| Click the floor | Walk there through the real corridors and doorways, straight across a room when nothing is in the way and cutting clean diagonals round furniture. A small marker shows where you are headed; clicking someone still opens their record |
| Click the ground outside | Walk out of the street door to the pavement, the garden or the bus stop, and over the zebra crossing; click inside to walk back in |
| `E` next to an agent | Talk to them (`E: answer` when their hand is up) |
| `Q` next to an agent | See their work (opens their record) |
| `E` next to the dog | Pet the dog: hearts, a happy boof, and it follows you for a while |
| `E` at the boss chair, coffee counter, whiteboard or sofa | Sit, get a coffee, use the whiteboard, sit on the sofa |
| `Esc` | Close the talk box or record; with nothing open, go back to your desk |

Stand next to something and a small `E: …` prompt appears over your head. In the mode these keys move you instead of the camera, and `E` interacts instead of opening the editor. Walking into a wall slides you along it. You hold the tile under your feet like everyone else: you never walk through people or furniture, agents wait or go round you rather than squeezing past, and the ones you pass glance up. When agents hand in a report or come to ask you something, they walk to wherever you are standing.

The street door works for you too. Outside, the road is closed except on the zebra crossing, where cars, the bus and the taxi stop for you, and passers-by step round you. Agents who need you wait inside by the door with a hand up until you come back in. A dog you have just petted follows you out, and walks itself home when it has had enough.

## Talking to agents

Stand next to an agent and press `E`. A small text box opens over their head. `Enter` sends, `Shift+Enter` adds a line, `Esc` closes. The box says up front where your words will go:

- **Sessions running in VS Code terminals** (in the extension): the text goes straight into that session's terminal as your next prompt.
- **Any other session, or the browser view:** the message is copied to the clipboard for you to paste.

Talking only types a message. It never approves, denies or answers a permission prompt. Everything else in Walk as Boss stays in your browser, and you are back at your desk after a reload.

## Office editor

Click **Edit office** (or press `E` when you are not walking) to change the building and everything in it.

- **Templates:** start from Blank, Classic office, Small studio or Big open office, from **New layout**.
- **Building:** draw the outline, rooms, walls, doorways, windows, floor paint and the street entrance. Turn the whole building on its site.
- **Furniture:** a searchable catalog. Turn any piece 4 ways; select it to drag it around.
- **Try it:** let the agents use your draft before you save it.
- **Problems list:** the editor checks as you go that the office still works (enough desks, every station the agents use, everything reachable from the entrance). Errors block Save and Try it.
- **Undo and redo**, and **File:** import and export JSON, revert, save as the default, or go back to the default.
- **One layout per project**, in `~/.bullpen/layouts/<project-key>.json`, plus `default.json` for projects without their own. Every open view updates at once.
- A short **tour** the first time you open it. Press `?` for every shortcut.

| Key | What it does |
|---|---|
| `V` `B` `M` `W` `D` `N` `F` `P` `E` | Tools: select, building outline, rooms, walls, doorways, windows, floor paint, furniture, street entrance |
| `R` or `.` / `Shift+R` or `Q` | Turn the selected piece clockwise / the other way |
| `O` | Turn the building on its site (choose the street side) |
| `T` | Try it |
| Arrow keys | Nudge the selection one tile (`Shift`: five) |
| `Delete` | Remove the selection |
| `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) | Undo / redo |
| `Ctrl+D`, `Ctrl+C`, `Ctrl+V`, `Ctrl+A` | Duplicate, copy, paste, select all |
| `Ctrl+S` | Save |
| `Space`+drag, or middle-drag | Pan the view |

See [docs/EDITOR.md](https://github.com/aimanmokh/pixel-coworkers/blob/main/docs/EDITOR.md) for the details.

## Scene settings

The gear button in the header (next to Radio, showing the scene time) sets the world outside:

- **Time of day:** Auto follows your clock, or pick Dawn, Day, Dusk, Night, or any hour on the slider in 15-minute steps.
- **Time speed:** real time, or a whole day in 24, 12, 6 or 2 minutes, running on from the scene time and past midnight.
- **Weather:** Auto rolls it by the date, or Clear, Cloudy, Rain or Snow.
- **Season:** Auto follows the month, or Spring, Summer, Autumn or Winter.
- **Chat bubbles:** Always (the default) shows everyone's words in full; Auto and Important only show less when the office is busy.

Lighting, sky, street lamps, the office day (reception hours, lunch, the canteen), traffic and rush hour, people on the street, trees, the wall clocks and the sound all follow the scene; a jump in the hour fades over a second and a half. **Reset to Auto** puts everything back. The panel is keyboard friendly (arrows within a group, `Esc` closes) and remembered per machine (`localStorage`, `bullpen.scene`).

URL previews (`?hour=13`, `?weather=rain`, `?month=10`, `?day=sat`) win over the panel for demos and screenshots, and lock those controls.

## Quick start

### The VS Code extension

1. Search for "Pixel Coworkers" in the Extensions view and install it. You can also start from the store page:
   - **VS Code:** [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=aimanmokh.pixel-coworkers).
   - **Cursor, Antigravity, VSCodium or Windsurf:** [Open VSX](https://open-vsx.org/extension/aimanmokh/pixel-coworkers). You can also download the `.vsix` there and choose **Install from VSIX** in the Extensions view's `…` menu.
2. Run **Pixel Coworkers: Open Office** from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`). The office opens in the bottom panel. To have it beside your code, run **Pixel Coworkers: Open Office in Editor Tab**.
3. Use Claude Code as usual. Each session walks in from the street within a few seconds.

> **No session running yet?** Run **Pixel Coworkers: Play Demo** for a scripted replay with three sessions and a team of hired helpers.

The extension runs the same local server as the browser version, inside the editor.

### In the browser (CLI)

Requires Node 20+.

```bash
git clone https://github.com/aimanmokh/pixel-coworkers.git && cd pixel-coworkers
npm install
npm start          # watches your live Claude Code sessions and opens the browser
npm run demo       # or: a scripted replay with three sessions and a 14-agent brainstorm
```

The server only listens on `127.0.0.1`. The page link includes a random token printed in your terminal.

Options (after `npm start --`; the command behind it is still called `bullpen`):

```
npm start -- --port 4317 --no-open
npm start -- --replay path/to/session.jsonl --speed 2
npm start -- --root <dir>         # read transcripts from another folder (default ~/.claude/projects)
npm start -- --project <dir>      # show that project's office layout first
npm start -- install-hooks        # optional, see the hooks section below
npm start -- uninstall-hooks
npm start -- --help
```

## In Antigravity or VS Code

To build the extension from source instead of installing it:

```bash
npm run build
cd extension && npm install && npm run package
```

Then install `extension/pixel-coworkers.vsix` (Extensions view → `…` → *Install from VSIX*) and run **Pixel Coworkers: Open Office** from the Command Palette.

## Camera and office keys

The camera starts on **Auto** (frames the building and follows whoever you jump to). Moving it yourself switches it to **Manual**; the camera button in the corner shows which.

| Key or action | What it does |
|---|---|
| Click a person | Open their record; the camera follows them (zoomed in) until you move the camera, press `1` or close the record |
| `N` | Jump to the next person who needs you |
| `W` `A` `S` `D` / arrow keys | Pan the camera (walk, in Walk as Boss) |
| Mouse wheel / pinch | Zoom toward the cursor |
| Middle-drag (everywhere, the office editor included), or left-drag | Move the camera (a plain click still opens someone's record) |
| `+` / `-` | Zoom in / out |
| `0` | Fit the whole building |
| `1`, double-click, or the camera button | Back to the Auto camera |
| `B` | Walk as Boss |
| `E` | Edit the office (in Walk as Boss, `E` interacts instead) |
| `Shift+D` | Debug view (connection, frame rate, each agent's last activity and context) |

## Commands

| Command | What it does |
|---|---|
| **Pixel Coworkers: Open Office** | Show the office in the bottom panel |
| **Pixel Coworkers: Open Office in Editor Tab** | Open the office in a tab beside your code |
| **Pixel Coworkers: Open Office in Browser** | Open the same office in your web browser |
| **Pixel Coworkers: Play Demo** | Play a scripted demo in its own tab |
| **Pixel Coworkers: Show Welcome** | Show the welcome page again |
| **Pixel Coworkers: New Claude Code Agent…** | Pick a folder and start Claude Code there in a new terminal |
| **Pixel Coworkers: Resume a Recent Claude Code Session…** | Pick one of the last two weeks' sessions and resume it in a new terminal |
| **Pixel Coworkers: Send Feedback** | Open the issue page on GitHub in your browser to report a bug or suggest an idea (also at the bottom of the Scene panel) |
| **Pixel Coworkers: Install "Needs You" Hook** | Optional: let Claude Code tell Pixel Coworkers at once when it needs you (asks first) |
| **Pixel Coworkers: Remove "Needs You" Hook** | Remove that hook again |

## Settings

| Setting | Default | Description |
|---|---|---|
| `bullpen.port` | `4317` | Local port for the Pixel Coworkers server, bound to `127.0.0.1` only. If it is busy, Pixel Coworkers tries the next few ports. |
| `bullpen.claudeCommand` | `"claude"` | Command that starts Claude Code: a name on your PATH or a full path, optionally with plain arguments. It is never looked up in the project folder, and a workspace cannot change it. |
| `bullpen.sessions` | `"all"` | `all` shows every Claude Code session on this computer; `workspace` shows only sessions started in the folders open in this window (or below them). Reload the window after changing it. |

Scene, sound, camera and display choices are set inside the office and remembered on this machine.

## Instant "needs you" (optional hooks)

Out of the box Pixel Coworkers only **reads** your transcripts (`~/.claude/projects/**.jsonl`). It guesses that an agent is waiting for permission when a quick tool has not finished after a few seconds.

The optional hook (the **Install "Needs You" Hook** command, or `npm start -- install-hooks`) adds two HTTP hooks to `~/.claude/settings.json` so Claude Code tells Pixel Coworkers when a permission prompt is open and when a session closes (its person heads home at once instead of after 30 quiet minutes). It:

- listens only to `Notification` and `SessionEnd`, which cannot approve, deny, block or add context;
- sends a random secret from `~/.bullpen/hook-secret`, and the endpoint accepts loopback requests only;
- backs up your settings first, and **Remove "Needs You" Hook** (or `uninstall-hooks`) removes exactly what it added.

The hooks point at one port (4317 by default). If several editor windows each run Pixel Coworkers, only the one holding that port gets the instant signals; the others still see everything from the transcripts, a few seconds later.

## Sprite packs

Pixel Coworkers can draw its people with a character sprite pack you own. Packs stay in `~/.bullpen/characters/` and are never uploaded or bundled. Pick one in any agent's **Look** panel. See [the sprite pack guide](https://github.com/aimanmokh/pixel-coworkers/blob/main/docs/SPRITE-PACKS.md) for the format.

## Privacy

- **Runs entirely on your machine. No telemetry.** Pixel Coworkers makes no requests to the internet; nothing is sent anywhere. The office page may only connect to its own local server.
- **What it reads:** Claude Code's transcripts in `~/.claude/projects`. It never changes them.
- **What it writes:** your own choices in `~/.bullpen/` (looks, office layouts, sprite pack choice). It writes to `~/.claude/settings.json` only if you install the optional hook, and backs that file up first.
- **Token-protected local server** on `127.0.0.1` only, with a new random token each time it starts.
- **Secrets are redacted before they are drawn:** API keys and tokens (Anthropic, OpenAI, AWS, GitHub, Slack, Stripe, Google, npm, JWTs), bearer and basic auth, credentials in URLs, `password=` / `token=` style values, env-style `KEY=value` lines, private key blocks, long base64 blobs, the local part of email addresses, and your home folder path. Anything read from, written to or `cat`-ed out of secret-looking files (`.env*`, `*.pem`, `id_rsa`, `credentials*`, `.npmrc` and so on) is hidden entirely.
- **Stream-safe mode** (header toggle, top right) also hides prompts, replies, code, names and bubble text. Redaction is pattern based and cannot catch everything, so turn stream-safe on whenever others can see your screen.
- **Optional "needs you" hook.** Off unless you install it. It listens only to Claude Code's `Notification` and `SessionEnd` events, which cannot approve, deny or block anything.
- **Nothing starts on its own.** Claude Code is only launched after you pick a folder or confirm a resume. Talking to an agent only types into a terminal Pixel Coworkers is allowed to use, or copies the text. The extension is disabled in Restricted Mode (untrusted workspaces).

## Requirements

- **Extension:** VS Code **1.90** or newer, or a desktop editor built on VS Code (such as Antigravity). Windows, macOS or Linux. The web editors (vscode.dev, github.dev) are not supported, because Pixel Coworkers runs a small local server.
- **Browser version:** Node 20 or newer.
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and used on the same machine.

## How it works

```
~/.claude/projects/**.jsonl ──tail──▶ parse + redact ──▶ WebSocket ──▶ Director ──▶ Canvas
                (optional) Notification + SessionEnd ──▶ (127.0.0.1)   (per agent)   (pixel office)
```

- `src/core/parse.ts` turns transcript lines into a small set of events. The format is undocumented, so unknown lines are ignored rather than trusted.
- `src/core/director.ts` is the heart of it: it turns a bursty event stream into a calm, readable sequence. Bursts are merged into one trip, every action is held long enough to see, characters only leave a station once the real tool has finished, and a big backlog speeds everyone up.
- `src/core/floors/main.ts` is the office plan (rooms, walls, furniture, stations, seats); `src/core/building.ts` turns it into the walkable grid.
- `src/web/` draws the office in 2:1 isometric with plain Canvas 2D. All art is original text pixel maps (see [ASSETS.md](https://github.com/aimanmokh/pixel-coworkers/blob/main/ASSETS.md)).

## FAQ

**Does it send my code anywhere?**
No. Pixel Coworkers has no telemetry and makes no internet requests. Everything is read from disk and drawn locally.

**Can my message approve a permission prompt?**
No. Talking only types text into the session's terminal, or copies it for you. Permission prompts are always yours to answer in the terminal.

**Why is the office empty?**
Pixel Coworkers shows sessions active in the last 30 minutes. Start or continue a Claude Code session and your agent walks in. With `bullpen.sessions` set to `workspace`, only this window's folders appear. To see it in action right away, run **Pixel Coworkers: Play Demo** (or `npm run demo`).

**Does it slow my editor down?**
The office draws in its own webview and does nothing until you open it. Still parts of the scene are drawn once and reused, and Pixel Coworkers only reads the new lines Claude Code appends to its transcripts.

## Development

```bash
npm test           # vitest
npm run typecheck
npm run check      # typecheck, tests and a production build
npm run dev:web    # UI with hot reload (run `npm start -- --no-open` alongside it)
npm run make-demo  # regenerate fixtures/demo.jsonl
```

This README is also the extension's store listing: `extension/build.mjs --stage` generates the packaged README from it, so edit only this file. See [CONTRIBUTING.md](https://github.com/aimanmokh/pixel-coworkers/blob/main/CONTRIBUTING.md) to contribute.

## Not affiliated

Pixel Coworkers is an independent project. It is not made by or affiliated with Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic and are used here only to describe compatibility.

## Credits and license

All art in Pixel Coworkers (people, furniture, the building, the street, the dog) is original and made for this project. No third-party sprites, fonts or sounds are bundled; the sounds and radio music are synthesised in the browser.

[MIT licensed](https://github.com/aimanmokh/pixel-coworkers/blob/main/LICENSE). Source, issues and the standalone browser version: [github.com/aimanmokh/pixel-coworkers](https://github.com/aimanmokh/pixel-coworkers).
