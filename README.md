# Pixel Coworkers

**A living isometric pixel office for your Claude Code sessions.** Every agent gets a cubicle. When it reads files it walks to the library cabinets, when it runs a command it goes to the server room, when it needs you it raises its hand. Subagents walk in from the street as new hires in their lead's team colour, work in the boardroom and bring their reports back.

![Pixel Coworkers: a busy isometric pixel office, with agents walking between desks, the filing cabinets and the boardroom while others type at their monitors](extension/media/hero.gif)

It is a toy first and a monitor second: pleasant to keep open on a second screen, and useful when you want to know at a glance who is working, who is stuck, and who is waiting on you.

## What you see

| In your session | In the office |
|---|---|
| You send a prompt | A note lands on the agent's desk and they read it |
| Thinking | The agent swivels in their chair with a `…` bubble, for as long as the model is working |
| Reply | Speech bubble with the real text |
| `Read` / `Grep` / `Glob` | Walks to the filing cabinet (`×7` when it reads seven files in a row) |
| `Edit` / `Write` | Types at their desk; the monitor card shows the real diff |
| `Bash` | Goes to the terminal; the card shows the command and its output |
| Tests pass / fail | Fist pump and a green ✓ / facepalm and a red ✗ |
| `WebSearch` / `WebFetch` / skills | Bookshelf |
| MCP tools | Checks the mail room |
| Todo list | Written on the whiteboard, with a progress bar |
| Subagents | New hires in their lead's shirt colour with a team badge. They fill the boardroom, then the round meeting pod, the lounge, the canteen and the terrace; report back and leave |
| `SendMessage` between agents | They walk over and talk |
| Waiting for permission | Hand up, amber bubble, and the tab title says `(1) needs you` |
| Context compaction | Files boxed up and carried to the archive |
| Idle | Coffee, then now and then a longer break (ping-pong, the arcade, a snack, the terrace), then dozing at the desk. The office dog wanders over to say hello |

The side panel lists who is on the floor, with a meter for how full each agent's **context window** is (also a thin bar under their name tag: green, amber from 60%, red from 85%), and shows **progress** per session: tasks done and left, and how many hired agents have finished.

Click someone and choose **Look** to pick how that project's agent appears (build, outfit, hair or tudung, skin, team colour, trousers, shoes, glasses and more, with a live preview). Every session in that project then looks the same; **Reset** brings back the generated look. Choices are saved in `~/.bullpen/cast.json`.

Two optional toggles in the header, both off by default: **Sound** (a chime when someone needs you, a ding when tests pass) and **Radio** (a quiet chiptune loop, bright by day and mellow at night, a new song every three hours).

**Scene** (the gear button next to Radio, showing the scene time) sets the world outside: **Time** (Auto follows your clock, or Dawn, Day, Dusk, Night, or any hour on the slider in 15-minute steps), **Time speed** (real time, or a whole day in 24, 12, 6 or 2 minutes, running on from the scene time and past midnight), **Weather** (Auto rolls it by the date, or Clear, Cloudy, Rain, Snow) and **Season** (Auto follows the month, or Spring, Summer, Autumn, Winter). Lighting, sky, street lamps, the office day (reception hours, lunch, the canteen), traffic and rush hour, people on the street, trees, the wall clocks and the sound all follow it; a jump in the hour fades over a second and a half. **Reset to Auto** puts everything back. It is keyboard friendly (arrows within a group, Esc closes) and remembered per machine (`localStorage`, `bullpen.scene`). URL previews (`?hour=`, `?weather=`, `?month=`, `?day=`) win over it for demos and screenshots, and lock those controls.

Camera: **middle-drag: move camera** (works everywhere, the office editor included), wheel or pinch zooms toward the cursor, left-drag pans (a plain click still opens someone's record), WASD or the arrow keys pan, `+` / `-` zoom. Any of these switches the camera from **Auto** (frames the building and follows whoever you jump to) to **Manual**; the camera button in the corner, `1` or a double-click goes back to Auto, `0` fits the building. Keys: `B` walks the office as the Boss (below), `N` jumps to whoever needs you; add `?hour=13`, `?weather=rain`, `?month=10` or `?day=sat` to the URL to preview a time, weather, month or weekday (or use **Scene**); `E` edits the office (in Walk as Boss, `E` interacts instead; in the editor, Space+drag also pans and the arrows nudge furniture), `Shift+D` toggles a debug view (connection, frame rate, each agent's last activity and context). **Snapshot** (top right) saves a picture with prompts and code hidden. Come back after a while away and a small card tells you what happened. Click someone to read their record and have the camera follow them (zoomed in) until you move the camera, press `1` or close the record.

### Walk as Boss

Press `B` (or click **Walk as Boss** in the header) to get up from the boss desk and walk the office yourself; the camera follows you (zooming keeps the follow; a pan or `1` snaps back to you while the mode is on). Click the floor to walk there through the real corridors and doorways, straight across a room when nothing is in the way and cutting clean diagonals round furniture (a small marker shows where you are headed; clicking someone still opens their record), or walk freely with WASD or the arrow keys: `W` / `↑` is straight up the screen, `D` / `→` straight right, and two keys together (`W`+`D`, `S`+`A`...) walk the screen diagonal at the same pace; walking into a wall slides you along it. In the mode these keys move you instead of the camera. You hold the tile under your feet like everyone else: you never walk through people or furniture, and agents wait or go round you rather than squeezing past; the ones you pass glance up.

Stand next to something and a small `E: …` prompt appears over your head: next to an agent `E: talk` opens a small text box over their head (`E: answer` when their hand is raised) and `Q: see work` opens their record, beside the boss chair `E: sit` sits you down, next to the office dog `E: pet dog` gets you hearts, a happy boof and a dog that follows you for a while, and at the coffee counter, the whiteboard or a sofa `E` uses it. Agents with a report or a question walk to wherever you stand. `B` again (or `Esc` with no record open) walks you back to sit at the desk.

In the talk box `Enter` sends, `Shift+Enter` adds a line and `Esc` closes; the box says up front which will happen. In the VS Code extension, for sessions running in VS Code terminals, the words go straight into that session's terminal as your next prompt. For any other session, and in the browser, they are copied to the clipboard for you to paste. Talking never approves or answers a permission prompt; it only types a message. Everything else in the mode stays in your browser, and you are back at your desk after a reload.

### Edit the office

Click **Edit office** (or press `E`) to change the building and everything in it. A short tour runs the first time, and `?` lists every shortcut.

- **Templates:** Blank, Classic office, Small studio or Big open office, from **New layout**.
- **Building tools:** outline (`B`), rooms (`M`), walls (`W`), doorways (`D`), windows (`N`), floor paint (`F`) and the street entrance (`E`). `O` turns the whole building on its site.
- **Furniture** (`P`): a searchable catalog; `R` / `Shift+R` turns the selected piece 4 ways. Select with `V`, drag to move, arrows nudge (`Shift`: five tiles), `Delete` removes, `Ctrl+D` / `Ctrl+C` / `Ctrl+V` duplicate, copy and paste.
- **Try it** (`T`) lets the agents use the draft before you save.
- **Problems list:** the editor checks as you go that the office still works (enough desks, every station the agents use, everything reachable from the entrance). Errors block Save and Try it.
- `Ctrl+Z` / `Ctrl+Y` undo and redo, `Ctrl+S` saves, `Space`+drag pans.
- **File:** import and export JSON, revert, save as the default, or go back to the default.

Each project keeps its own layout in `~/.bullpen/layouts/<project-key>.json`, with `default.json` for the rest; every open view updates at once. See [docs/EDITOR.md](docs/EDITOR.md) for the details.

## Quick start

Requires Node 20+.

```bash
git clone https://github.com/aimanmokh/pixel-coworkers.git && cd pixel-coworkers
npm install
npm start          # watches your live Claude Code sessions and opens the browser
npm run demo       # or: a scripted replay with three sessions and a 14-agent brainstorm
```

The server only listens on `127.0.0.1`. The page link includes a random token printed in your terminal.

### Options

```
npm start -- --port 4317 --no-open
npm start -- --replay path/to/session.jsonl --speed 2
npm start -- install-hooks      # optional, see below
npm start -- uninstall-hooks
```

## In Antigravity or VS Code

```bash
npm run build
cd extension && npm install && npm run package
```

Then install `extension/pixel-coworkers.vsix` (Extensions view → `…` → *Install from VSIX*) and run **Pixel Coworkers: Open Office** from the command palette. The extension runs the same local server inside the editor.

## Optional: instant "needs you"

Out of the box Pixel Coworkers only **reads** your transcripts (`~/.claude/projects/**.jsonl`). It guesses that an agent is waiting for permission when a quick tool has not finished after a few seconds.

`install-hooks` adds two HTTP hooks to `~/.claude/settings.json` so Claude Code tells Pixel Coworkers when a permission prompt is open and when a session closes (its person heads home at once instead of after 30 quiet minutes). It:

- listens only to `Notification` and `SessionEnd`, which cannot approve, deny, block or add context;
- sends a random secret from `~/.bullpen/hook-secret`, and the endpoint accepts loopback requests only;
- backs up your settings first, and `uninstall-hooks` removes exactly what it added.

The hooks point at one port (4317 by default). If several editor windows each run Pixel Coworkers, only the one holding that port gets the instant signals; the others still see everything from the transcripts, a few seconds later.

## Privacy

Everything stays on your machine; nothing is sent anywhere. Text is redacted before it reaches the screen:

- API keys and tokens (Anthropic, OpenAI, AWS, GitHub, Slack, Stripe, Google, npm, JWTs), bearer and basic auth, credentials in URLs, `password=`/`token=` style values, env-style `KEY=value` lines, private key blocks, long base64 blobs, the local part of email addresses, and your home folder path;
- anything read from, written to or `cat`-ed out of secret-looking files (`.env*`, `*.pem`, `id_rsa`, `credentials*`, `.npmrc`, …) is hidden entirely.

**Stream-safe** mode (top right) also hides prompts, replies and code, for streaming or screenshots. Redaction is pattern based and cannot catch everything, so use stream-safe when other people are watching.

## How it works

```
~/.claude/projects/**.jsonl ──tail──▶ parse + redact ──▶ WebSocket ──▶ Director ──▶ Canvas
                (optional) Notification + SessionEnd ──▶ (127.0.0.1)   (per agent)   (pixel office)
```

- `src/core/parse.ts` turns transcript lines into a small set of events. The format is undocumented, so unknown lines are ignored rather than trusted.
- `src/core/director.ts` is the heart of it: it turns a bursty event stream into a calm, readable sequence. Bursts are merged into one trip, every action is held long enough to see, characters only leave a station once the real tool has finished, and a big backlog speeds everyone up.
- `src/core/floors/main.ts` is the office plan (rooms, walls, furniture, stations, seats); `src/core/building.ts` turns it into the walkable grid.
- `src/web/` draws the office in 2:1 isometric with plain Canvas 2D. All art is original text pixel maps (see [ASSETS.md](ASSETS.md)).

## Development

```bash
npm test           # vitest
npm run typecheck
npm run dev:web    # UI with hot reload (run `npm start -- --no-open` alongside it)
npm run make-demo  # regenerate fixtures/demo.jsonl
```

## Not affiliated

Pixel Coworkers is an independent project. It is not made by or affiliated with Anthropic. "Claude" and "Claude Code" are trademarks of Anthropic and are used here only to describe compatibility.

## License

[MIT](LICENSE)
