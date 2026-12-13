# Bullpen

**Your Claude Code sessions, as coworkers in a living pixel office.**

Bullpen opens an isometric pixel-art office inside your editor. Every Claude Code session on your machine walks in as a coworker and acts out what it is really doing: it walks to the filing cabinet to read files, types the real diff at its desk, runs commands at the terminal, and raises its hand when it needs you. Subagents arrive as new hires, work in the boardroom and bring their reports back. Keep it open on the side and see at a glance who is working, who is stuck and who is waiting on you. It runs entirely on your machine.

![Bullpen: Claude Code agents at work in an isometric pixel office, with the roster panel on the right](media/hero.gif)

| | |
|---|---|
| ![The office by day: agents at their desks, a team meeting in the boardroom, the street outside](media/office-day.png) | ![The same office at night, lights on inside and street lamps lit](media/office-night.png) |
| ![Following one agent: the camera zooms in and their record shows prompts, diffs and commands](media/follow.png) | ![Walking the office as the Boss, with an "E: see work" prompt next to an agent](media/boss.png) |
| ![The Scene settings panel: time of day, time speed, weather, season and chat bubbles](media/scene.png) | ![Rain falling on the street and the office terrace](media/weather.png) |
| ![The roster: each agent with a pixel portrait, status, context meter and their hired helpers](media/roster.png) | |

## What you'll see

| When Claude Code... | ...in the office |
|---|---|
| gets a prompt | A note lands on the agent's desk and they read it |
| is thinking | They swivel in their chair with a `…` bubble |
| replies | A speech bubble with the real text |
| reads files (`Read`, `Grep`, `Glob`) | They walk to the filing cabinet (`×7` for seven files in a row) |
| edits files (`Edit`, `Write`) | They type at their desk; the monitor card shows the real diff |
| runs a command (`Bash`) | They go to the terminal; the card shows the command and its output |
| passes or fails tests | A fist pump and a green ✓, or a facepalm and a red ✗ |
| searches the web or uses a skill | A trip to the bookshelf |
| calls an MCP tool | A visit to the mail room |
| writes a todo list | The plan goes up on the whiteboard, with a progress bar |
| starts subagents | New hires walk in wearing their lead's team colour, work in the boardroom, hand in their reports and leave |
| waits for your permission | Hand up, amber bubble, and the tab title reads `(1) needs you` |
| compacts its context | Files boxed up and carried to the archive |
| goes idle | Coffee, a game of ping-pong or a snack, then dozing at the desk. The office dog may come over |

The side panel lists everyone on the floor with a pixel portrait, their status, how full their context window is, and progress per session (tasks done and left, helpers finished). Click anyone to read their full record and have the camera follow them.

**Also in the office**

- **Walk as Boss**: press `B` and walk the floor yourself. Stand next to an agent and press `E` to see their work, or answer one who is waiting on you.
- **Scene settings** (gear button in the header): time of day, time speed (a whole day in 24, 12, 6 or 2 minutes), weather, season and how chat bubbles show. Auto follows your clock, the date and the month.
- **Sound** and **Radio**: office sounds and status cues heard where the camera looks, with a mixer, plus a quiet chiptune radio. Both are off by default.
- **Look**: choose how each project's agent appears (build, outfit, hair, skin, team colour and more).
- **Edit office**: rearrange the furniture and repaint the floors. The editor checks that every desk and station can still be reached before it saves.
- **Snapshot**: copy a picture of the office to the clipboard (in the browser, save it), drawn stream-safe.
- **While you were away**: come back after a break and a small card tells you what happened.

## Quick start

1. Install Bullpen.
2. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run **Bullpen: Open Office**. The office opens in the bottom panel, next to Terminal. Prefer it beside your code? Run **Bullpen: Open Office in Editor Tab**.
3. Use Claude Code as usual. Each session walks in from the street within a few seconds.

> **Tip:** no Claude Code session running yet? Run **Bullpen: Play Demo** to watch a scripted replay with three sessions and a team of hired helpers.

To start a new agent from the editor, click **+ Agent** in the office header. To bring an agent's terminal forward, click them and press **Terminal**.

## Controls

| Key or action | What it does |
|---|---|
| Click a person | Open their record; the camera follows them |
| `N` | Jump to the next person who needs you |
| `B` | Walk as Boss on or off |
| `W` `A` `S` `D` / arrow keys | Pan the camera (walk, in Walk as Boss) |
| Click the floor (Walk as Boss) | Walk there |
| `E` | In Walk as Boss: interact with whoever or whatever is next to you. Otherwise: open the office editor |
| `Esc` | Close the open record or panel; in Walk as Boss, go back to your desk |
| Mouse wheel / pinch | Zoom toward the cursor |
| Middle-drag, or left-drag | Move the camera |
| `+` / `-` | Zoom in / out |
| `0` | Fit the whole building |
| `1`, double-click, or the camera button | Back to the Auto camera |
| `Shift+D` | Debug view (connection, frame rate, each agent's last activity) |

In the office editor: drag to move a piece, arrow keys nudge it, `Delete` removes it, `Ctrl+Z` undoes, and `Space`+drag pans.

## Commands

| Command | What it does |
|---|---|
| **Bullpen: Open Office** | Show the office in the bottom panel |
| **Bullpen: Open Office in Editor Tab** | Open the office in a tab beside your code |
| **Bullpen: Open Office in Browser** | Open the same office in your web browser |
| **Bullpen: Play Demo** | Play a scripted demo in its own tab |
| **Bullpen: New Claude Code Agent…** | Pick a folder and start Claude Code there in a new terminal |
| **Bullpen: Resume a Recent Claude Code Session…** | Pick one of the last two weeks' sessions and resume it in a new terminal |
| **Bullpen: Install "Needs You" Hook** | Optional: let Claude Code tell Bullpen instantly when it needs you (asks first) |
| **Bullpen: Remove "Needs You" Hook** | Remove that hook again |

## Settings

| Setting | Default | Description |
|---|---|---|
| `bullpen.port` | `4317` | Local port for the Bullpen server, bound to `127.0.0.1` only. If it is busy, Bullpen tries the next few ports. |
| `bullpen.claudeCommand` | `"claude"` | Command that starts Claude Code: a name on your PATH or a full path, optionally with plain arguments. It is never looked up in the project folder, and a workspace cannot change it. |
| `bullpen.sessions` | `"all"` | `all` shows every Claude Code session on this computer; `workspace` shows only sessions started in the folders open in this window (or below them). Reload the window after changing it. |

Scene, sound, camera and display preferences are set inside the office and remembered on this machine.

## Privacy and security

- **Local only, no telemetry.** Bullpen makes no requests to the internet. Nothing about you, your code or your sessions leaves your machine.
- **What it reads:** Claude Code's transcripts in `~/.claude/projects`. It only reads them; it never changes them.
- **What it writes:** your own choices (looks, office layout, active sprite pack) in `~/.bullpen/`. It writes to `~/.claude/settings.json` only if you install the optional hook, and backs that file up first.
- **Token-protected local server.** The office is served on `127.0.0.1` only, and its live connection requires a random token created each time the server starts.
- **Secrets are redacted before they are drawn:** API keys and tokens, passwords, credentials in URLs, private keys, `.env`-style values and your home folder path. Anything read from secret-looking files (`.env*`, `*.pem`, `id_rsa`, `credentials*` and so on) is hidden entirely.
- **Stream-safe mode** (header toggle) also hides prompts, replies, code, names and bubble text. Redaction is pattern based and cannot catch everything, so turn stream-safe on whenever others can see your screen.
- **Optional "needs you" hook.** Off unless you install it. It listens only to Claude Code's `Notification` and `SessionEnd` events, which cannot approve, deny or block anything, and it sends a secret only to the local server. Removing it takes out exactly what was added.
- **Nothing starts on its own.** Claude Code is only launched after you pick a folder or confirm a resume, and it runs directly in its terminal (no shell). The browser view cannot start anything. Bullpen is disabled in Restricted Mode (untrusted workspaces).

## Requirements

- VS Code **1.90** or newer, or a desktop editor built on VS Code.
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and used on the same machine. Bullpen shows the sessions it finds in `~/.claude/projects`.
- Windows, macOS or Linux.

## Sprite packs

Prefer different characters? Bullpen can draw its people with a character sprite pack you own, a free one or one you bought. Packs stay in `~/.bullpen/characters/` and are never uploaded or bundled. Pick one in any agent's **Look** panel. See [the sprite pack guide](https://github.com/aimanmokh/bullpen/blob/HEAD/docs/SPRITE-PACKS.md) for the format.

## FAQ

**Does it slow my editor down?**
The office draws in its own webview, separate from your code editor, and it does nothing until you open it. Still parts of the scene are drawn once and reused, and the watcher only reads the new lines Claude Code appends to its transcripts.

**Does it send my code anywhere?**
No. Bullpen has no telemetry and makes no internet requests. Everything is read from disk and drawn locally.

**Why is the office empty?**
Bullpen shows sessions that were active in the last 30 minutes. Start or continue a Claude Code session and your agent walks in. If you set `bullpen.sessions` to `workspace`, only sessions started in this window's folders appear. To see the office in action right away, run **Bullpen: Play Demo**.

**How does it know an agent needs me?**
By default it reads the transcripts and spots a tool waiting on your permission after a few seconds. For instant notices, run **Bullpen: Install "Needs You" Hook** and restart your Claude Code sessions. The hook only works on the port set in `bullpen.port`, so with several editor windows open, only the one holding that port gets the instant signal; the others still notice a few seconds later.

**Can I use it while streaming?**
Yes. Turn on **Stream-safe** in the header to hide prompts, replies, code and names. **Snapshot** always takes its pictures in stream-safe mode.

**Which editors work?**
VS Code 1.90 or newer on the desktop, and desktop editors built on VS Code that can install the extension. The web editors (vscode.dev, github.dev) are not supported, because Bullpen runs a small local server.

**Can I start Claude Code from Bullpen?**
Yes. **+ Agent** or **Bullpen: New Claude Code Agent…** starts a session in a folder you pick, and **Bullpen: Resume a Recent Claude Code Session…** reopens one from the last two weeks. If Claude Code is not on your PATH, set `bullpen.claudeCommand` to its full path.

## Credits and license

All art in Bullpen (people, furniture, the building, the street, the dog) is original and made for this project. No third-party sprites, fonts or sounds are bundled; the sounds and radio music are synthesised in the browser.

[MIT licensed](LICENSE). Source, issues and the standalone browser version: [github.com/aimanmokh/bullpen](https://github.com/aimanmokh/bullpen).

Bullpen is an independent project, not made by or affiliated with Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic, used here only to describe compatibility.
