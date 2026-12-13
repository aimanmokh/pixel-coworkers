# Pixel Coworkers

**Your Claude Code sessions, as coworkers in a pixel-art office.**

Pixel Coworkers opens an isometric pixel office inside VS Code. Every Claude Code session on your machine walks in as a coworker and acts out what it is doing: it reads at the filing cabinet, types the real diff at its desk, runs commands at the terminal and raises its hand when it needs you. Subagents arrive as new hires and bring their reports back. Walk the floor as the boss, talk to your agents, and build your own office. It all runs on your machine.

![Pixel Coworkers: a busy isometric pixel office, with agents walking between desks, the filing cabinets and the boardroom while others type at their monitors](media/hero.gif)

| | |
|---|---|
| ![The office by day: agents at their desks, a meeting in the boardroom and the street outside the narrow front of the building](media/office-day.png) | ![The same office at night, with the lights on inside and the street lamps lit](media/office-night.png) |
| ![Following one agent: the camera is zoomed in on them and their record panel lists prompts, diffs and commands](media/follow.png) | ![Walk as Boss: the boss stands next to an agent under an "E: talk · Q: see work" prompt, with the talk box open over the agent's head](media/boss-talk.png) |
| ![The boss petting the office dog, with pixel hearts rising over the dog](media/dog.png) | ![The office editor: the furniture catalog with a search box on one side and the inspector for the selected piece on the other](media/editor.png) |
| ![The editor's template gallery with small plans of Blank, Classic office, Small studio and Big open office, or a building turned on its site](media/editor-templates.png) | ![The Scene settings panel with time of day, time speed, weather, season and chat bubbles](media/scene.png) |
| ![Rain falling on the street in front of the office](media/weather.png) | ![The roster: each agent with a pixel portrait, a status pip, a context meter and their hired helpers](media/roster.png) |

## What you'll see

| When Claude Code... | ...in the office |
|---|---|
| gets a prompt | A note lands on the agent's desk and they read it |
| is thinking | They swivel in their chair with a `…` bubble |
| replies | A chat bubble with the full text |
| reads files (`Read`, `Grep`, `Glob`) | They walk to the filing cabinet (`×7` for seven files in a row) |
| edits files (`Edit`, `Write`) | They type at their desk; the monitor card shows the real diff |
| runs a command (`Bash`) | They go to the terminal; the card shows the command and its output |
| passes or fails tests | A fist pump and a green ✓, or a facepalm and a red ✗ |
| searches the web or uses a skill | A trip to the bookshelf |
| calls an MCP tool | A visit to the mail room |
| writes a todo list | The plan goes up on the big whiteboard, every task in full, with a progress bar |
| starts subagents | New hires walk in wearing their lead's team colour, work in the boardroom, hand in their reports and leave |
| waits for your permission | Hand up, amber bubble, and the tab title reads `(1) needs you` |
| compacts its context | Files boxed up and carried to the archive |
| goes idle | Coffee, ping-pong or a snack, then dozing at the desk. The office dog may come over |

The roster on the side lists everyone on the floor with a pixel portrait, their status, how full their context window is, and progress per session. Click anyone to open their record and have the camera follow them.

## Walk as Boss

Press `B` to get up from the boss desk and walk the office yourself. The camera follows you.

| Key | What it does |
|---|---|
| `B` | Start or stop walking (stopping takes you back to your desk) |
| `W` `A` `S` `D` / arrow keys | Walk, in 8 directions (two keys together walk the diagonal) |
| Click the floor | Walk there, round furniture and through doorways |
| `E` next to an agent | Talk to them (`E: answer` when their hand is up) |
| `Q` next to an agent | See their work (opens their record) |
| `E` next to the dog | Pet the dog: hearts, a happy boof, and it follows you for a while |
| `E` at the boss chair, coffee counter, whiteboard or sofa | Sit, get a coffee, use the whiteboard, sit on the sofa |
| `Esc` | Close the talk box or record; with nothing open, go back to your desk |

When agents hand in a report or come to ask you something, they walk to wherever you are standing.

## Talking to agents

Stand next to an agent and press `E`. A small text box opens over their head. `Enter` sends, `Shift+Enter` adds a line, `Esc` closes. The box says up front where your words will go:

- **Sessions running in VS Code terminals:** the text goes straight into that session's terminal as your next prompt.
- **Any other session, or the browser view:** the message is copied to the clipboard for you to paste.

Talking only types a message. It never approves, denies or answers a permission prompt.

## Office editor

Click **Edit office** (or press `E` when you are not walking) to change the building and everything in it.

- **Templates:** start from Blank, Classic office, Small studio or Big open office.
- **Building:** draw the outline, rooms, walls, doorways, windows and floors. Turn the whole building on its site.
- **Furniture:** a searchable catalog. Turn any piece 4 ways.
- **Try it:** let the agents use your draft before you save it.
- **Problems list:** shows anything that would stop the office working, such as a desk nobody can reach. Save waits until errors are fixed.
- **Undo and redo**, and **import / export** as JSON.
- **One layout per project**, plus a default for projects without their own.
- A short **tour** the first time you open it. Press `?` for every shortcut.

| Key | What it does |
|---|---|
| `V` `B` `M` `W` `D` `N` `F` `P` `E` | Tools: select, building outline, rooms, walls, doorways, windows, floor paint, furniture, street entrance |
| `R` / `Shift+R` | Turn the selected piece clockwise / the other way |
| `O` | Turn the building on its site |
| `T` | Try it |
| Arrow keys | Nudge the selection one tile (`Shift`: five) |
| `Delete` | Remove the selection |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+D`, `Ctrl+C`, `Ctrl+V` | Duplicate, copy, paste |
| `Ctrl+S` | Save |
| `Space`+drag | Pan the view |

## Scene settings

The gear button in the header sets the world outside:

- **Time of day:** Auto follows your clock, or pick Dawn, Day, Dusk, Night or any hour.
- **Time speed:** real time, or a whole day in 24, 12, 6 or 2 minutes.
- **Weather:** clear, cloudy, rain or snow.
- **Season:** spring, summer, autumn or winter.
- **Chat bubbles:** Always (the default) shows everyone's words in full; Auto and Important only show less when the office is busy.

Lighting, the street, the office routine and the sound all follow the scene. **Reset to Auto** puts it back.

**Also in the office:** a **Sound** toggle (synthesised office sounds and status cues, off by default, with a mixer) and a quiet chiptune **Radio**; **Look**, to choose how each project's agent appears; **Snapshot**, a picture with prompts and code hidden; and a **While you were away** card when you come back.

## Privacy

- **Runs entirely on your machine. No telemetry.** Pixel Coworkers makes no requests to the internet. The office page may only connect to its own local server.
- **What it reads:** Claude Code's transcripts in `~/.claude/projects`. It never changes them.
- **What it writes:** your own choices in `~/.bullpen/` (looks, office layouts, sprite pack choice). It writes to `~/.claude/settings.json` only if you install the optional hook, and backs that file up first.
- **Token-protected local server** on `127.0.0.1` only, with a new random token each time it starts.
- **Secrets are redacted before they are drawn:** API keys and tokens, passwords, credentials in URLs, private keys, `.env`-style values and your home folder path. Anything read from secret-looking files (`.env*`, `*.pem`, `id_rsa`, `credentials*` and so on) is hidden entirely.
- **Stream-safe mode** (header toggle) also hides prompts, replies, code, names and bubble text. Redaction is pattern based and cannot catch everything, so turn stream-safe on whenever others can see your screen.
- **Optional "needs you" hook.** Off unless you install it. It listens only to Claude Code's `Notification` and `SessionEnd` events, which cannot approve, deny or block anything.
- **Nothing starts on its own.** Claude Code is only launched after you pick a folder or confirm a resume. Talking to an agent only types into a terminal Pixel Coworkers is allowed to use, or copies the text. Pixel Coworkers is disabled in Restricted Mode (untrusted workspaces).

## Requirements

- VS Code **1.90** or newer, or a desktop editor built on VS Code.
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and used on the same machine.
- Windows, macOS or Linux. The web editors (vscode.dev, github.dev) are not supported, because Pixel Coworkers runs a small local server.

## Quick start

1. Install Pixel Coworkers.
2. Run **Pixel Coworkers: Open Office** from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`). The office opens in the bottom panel. To have it beside your code, run **Pixel Coworkers: Open Office in Editor Tab**.
3. Use Claude Code as usual. Each session walks in from the street within a few seconds.

> **No session running yet?** Run **Pixel Coworkers: Play Demo** for a scripted replay with three sessions and a team of hired helpers.

### Camera and office keys

| Key or action | What it does |
|---|---|
| Click a person | Open their record; the camera follows them |
| `N` | Jump to the next person who needs you |
| `W` `A` `S` `D` / arrow keys | Pan the camera (walk, in Walk as Boss) |
| Mouse wheel / pinch | Zoom toward the cursor |
| Middle-drag, or left-drag | Move the camera |
| `+` / `-` | Zoom in / out |
| `0` | Fit the whole building |
| `1`, double-click, or the camera button | Back to the Auto camera |
| `Shift+D` | Debug view (connection, frame rate, each agent's last activity) |

## Commands

| Command | What it does |
|---|---|
| **Pixel Coworkers: Open Office** | Show the office in the bottom panel |
| **Pixel Coworkers: Open Office in Editor Tab** | Open the office in a tab beside your code |
| **Pixel Coworkers: Open Office in Browser** | Open the same office in your web browser |
| **Pixel Coworkers: Play Demo** | Play a scripted demo in its own tab |
| **Pixel Coworkers: New Claude Code Agent…** | Pick a folder and start Claude Code there in a new terminal |
| **Pixel Coworkers: Resume a Recent Claude Code Session…** | Pick one of the last two weeks' sessions and resume it in a new terminal |
| **Pixel Coworkers: Install "Needs You" Hook** | Optional: let Claude Code tell Pixel Coworkers at once when it needs you (asks first) |
| **Pixel Coworkers: Remove "Needs You" Hook** | Remove that hook again |

## Settings

| Setting | Default | Description |
|---|---|---|
| `bullpen.port` | `4317` | Local port for the Pixel Coworkers server, bound to `127.0.0.1` only. If it is busy, Pixel Coworkers tries the next few ports. |
| `bullpen.claudeCommand` | `"claude"` | Command that starts Claude Code: a name on your PATH or a full path, optionally with plain arguments. It is never looked up in the project folder, and a workspace cannot change it. |
| `bullpen.sessions` | `"all"` | `all` shows every Claude Code session on this computer; `workspace` shows only sessions started in the folders open in this window (or below them). Reload the window after changing it. |

Scene, sound, camera and display choices are set inside the office and remembered on this machine.

## Sprite packs

Pixel Coworkers can draw its people with a character sprite pack you own. Packs stay in `~/.bullpen/characters/` and are never uploaded or bundled. Pick one in any agent's **Look** panel. See [the sprite pack guide](https://github.com/aimanmokh/pixel-coworkers/blob/HEAD/docs/SPRITE-PACKS.md) for the format.

## FAQ

**Does it send my code anywhere?**
No. Pixel Coworkers has no telemetry and makes no internet requests. Everything is read from disk and drawn locally.

**Can my message approve a permission prompt?**
No. Talking only types text into the session's terminal, or copies it for you. Permission prompts are always yours to answer in the terminal.

**Why is the office empty?**
Pixel Coworkers shows sessions active in the last 30 minutes. Start or continue a Claude Code session and your agent walks in. With `bullpen.sessions` set to `workspace`, only this window's folders appear. To see it in action right away, run **Pixel Coworkers: Play Demo**.

**Does it slow my editor down?**
The office draws in its own webview and does nothing until you open it. Still parts of the scene are drawn once and reused, and Pixel Coworkers only reads the new lines Claude Code appends to its transcripts.

## Credits and license

All art in Pixel Coworkers (people, furniture, the building, the street, the dog) is original and made for this project. No third-party sprites, fonts or sounds are bundled; the sounds and radio music are synthesised in the browser.

[MIT licensed](LICENSE). Source, issues and the standalone browser version: [github.com/aimanmokh/pixel-coworkers](https://github.com/aimanmokh/pixel-coworkers).

Pixel Coworkers is an independent project, not made by or affiliated with Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic, used here only to describe compatibility.
