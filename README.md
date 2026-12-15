# Pixel Coworkers

[![VS Code Marketplace installs](https://flat.badgen.net/vs-marketplace/i/aimanmokh.pixel-coworkers?label=VS%20Marketplace%20installs)](https://marketplace.visualstudio.com/items?itemName=aimanmokh.pixel-coworkers)
[![Open VSX downloads](https://img.shields.io/open-vsx/dt/aimanmokh/pixel-coworkers?style=flat-square&label=Open%20VSX%20downloads)](https://open-vsx.org/extension/aimanmokh/pixel-coworkers)
[![Latest version](https://img.shields.io/open-vsx/v/aimanmokh/pixel-coworkers?style=flat-square&label=version)](https://open-vsx.org/extension/aimanmokh/pixel-coworkers)
[![License](https://img.shields.io/github/license/aimanmokh/pixel-coworkers?style=flat-square)](https://github.com/aimanmokh/pixel-coworkers/blob/main/LICENSE)

**Your Claude Code sessions, as coworkers in a pixel-art office.**

Pixel Coworkers opens a small isometric office in VS Code or in your browser. Every Claude Code session on your machine walks in as a coworker and acts out what it is doing: it reads at the filing cabinet, types the real diff at its desk, runs commands and raises a hand when it needs you. Subagents come in from the street as new hires and bring their reports back.

![A pixel-art office seen from above. A lead splits a checkout review into 14 checks. Fourteen helpers arrive by bus, walk through the lobby past a wall sign reading PIXEL COWORKERS, and fill the boardroom table. Cards show their briefs, a code edit and findings such as "Payment tests: 42 pass, 1 fails.", while one helper reports to the lead and the whiteboard ticks off a task.](extension/media/hero.gif)

It is a toy first and a monitor second: pleasant to keep open on a second screen, and useful when you want to know at a glance who is working, who is stuck and who is waiting on you. It runs on your machine, with no telemetry.

**Get started:**

1. Install **Pixel Coworkers** from the Extensions view.
2. Run **Pixel Coworkers: Open Office** from the Command Palette and use Claude Code as usual.
3. No session running? **Pixel Coworkers: Play Demo** shows you around.

More in the [Quick start](#quick-start), or go straight to [Privacy](#privacy).

New in 1.1.0: every person is redrawn in an anime pixel style, you can choose how the boss looks, and the boss can run. See the [changelog](https://github.com/aimanmokh/pixel-coworkers/blob/main/CHANGELOG.md).

## A short tour

### Everyone has a look of their own

There are 23 hairstyles, three of them headscarves, and 25 tops and full outfits: office wear, casual wear, baju kurung, baju Melayu and batik. No two people in the office share the same hairstyle and colour until the combinations run out, unless you picked their looks yourself. Here are forty of the looks, drawn with the office's own character art.

![Forty pixel-art coworkers in four rows on a beige floor, each with a different look: hoodies, suits, dresses, dungarees, tudung, baju kurung, baju Melayu and batik shirts. Most are smiling; some wave or laugh, one carries a box, one is on the phone and one has a pink heart above her.](extension/media/wardrobe.png)

Faces change with the moment.

![Eight pixel-art coworkers side by side, each on a coloured card with a label: happy in a teal tudung, laughing with arms up, thinking with arms folded and looking aside, amazed with an open mouth and an exclamation mark, excited with a star, worried with raised brows and a drop of sweat, in love with a heart, and asleep with closed eyes and a Z.](extension/media/expressions.png)

Hair, scarves, skirts, ties and lanyards swing as people walk, stop and turn, and move in the wind outside. If your system is set to reduced motion, they hang still.

![Four pixel-art coworkers on a green office carpet walk right, stop and smile, turn round and walk back left: one with long blonde hair and a blue dress, one with an orange ponytail and a navy pleated skirt, one in a mint tudung and lilac baju kurung, and one with pink low tails, a teal cardigan and a mustard skirt. Their hair, scarf and skirts swing behind them and settle when they stop.](extension/media/hair-sway.gif)

### They talk, and heads turn

Mouths move while people speak. Those nearby turn their heads to whoever is talking, look up when the boss walks by, and then go back to work.

![Pixel-art coworkers with colourful anime-style hair sit around a long boardroom table with laptops. One has a card reading "Brief from lead: Load test: try 500 checkouts at once." Two others speak in turn, "Session expiry: logs out mid-payment." and "Payment tests: reproduced. Adding a test.", and their neighbours turn towards them. The white-haired boss in a brown jacket walks around the table and people look at him.](extension/media/heads-turn.gif)

### Walk and run as the boss

Press `B` to leave your desk and walk the floor. Hold `Shift` to run. Stand next to someone and press `E` to type them a message, or `Q` to see their work. The boss looks the way you choose, so the pictures on this page show more than one.

<table>
<tr>
<td width="50%">

![Pixel-art isometric office: the boss, with a white ponytail and a brown blazer, runs around a boardroom table where twelve coworkers sit with laptops, goes out into a corridor behind a teal-haired coworker named Ravi, then turns and runs back into the room.](extension/media/boss-run.gif)

</td>
<td width="50%">

![Pixel-art office studio: the boss, with a white ponytail and a brown blazer, stands beside a brown-haired coworker named Dina, who turns to her from a table shared with five others. An open text box above them, labelled "You → Dina", reads "Great work on this! When you are done, could you check the mobile layout too?"](extension/media/boss-talk.png)

</td>
</tr>
</table>

### Choose how you look

Click **My look** in the header to pick the boss's hairstyle, outfit, colours and extras, as a man or a woman. The same panel dresses the agent of each project. In the animation, the preview is enlarged and the art switch is left out.

<table>
<tr>
<td width="45%">

![The "Your look" panel in Pixel Coworkers, with a large preview of a pixel-art boss beside buttons for person, hair, outfit and colours. As a cursor clicks, the boss changes from look to look, among them a curly-haired man in a denim jacket and in a teal batik shirt, a woman in a pink tudung and baju kurung, and a woman with long pink low tails and a coral bomber jacket.](extension/media/my-look.gif)

</td>
<td width="55%">

![The "Your look" panel open over a pixel-art office. A preview shows a boss with long wavy auburn hair, glasses, an olive cardigan and a blue skirt, beside buttons for person, hair and outfit, colour swatches for hair, skin, clothes and shoes, and extras such as glasses and headphones. To the right of the panel, the same boss sits at her desk with a dog on the rug.](extension/media/my-look.png)

</td>
</tr>
</table>

### Room for a full house

Start as many sessions and subagents as you like and watch the rooms fill up. The default office has 12 desks for sessions and room for about fifty people; anyone else waits at the door until a place is free, and a bigger layout holds more. There are about fifty agents in this picture.

![Isometric pixel-art office seen from above with its roof off and about fifty small anime-style coworkers inside. They type at engineering desks, fill a long boardroom table, sit around canteen and studio tables, read in the library, meet in a round glass pod, and play ping-pong or watch TV in the game lounge. Small terminal icons float over some of them. Pink blossom trees, a street with a crossing and a city skyline surround the building.](extension/media/full-house.png)

Up close, every team is a small scene of its own.

![Closer view of the pixel-art office: a lead stands at the head of a long boardroom table while helpers with laptops review a checkout. One gets a card reading "Brief from lead: Refund flow: check retries and double charges." and then edits refund.ts. Others report "Security review: refund.ts:88 charges twice.", "Payment tests: 41 ok, 1 fails." and "Coupon rules: all good." More helpers share a studio table behind them.](extension/media/meeting.gif)

Helpers work at spare desks, in the studio and around the boardroom table, and report to their lead. People with nothing to do take a break.

<table>
<tr>
<td width="50%">

![Pixel-art boardroom seen from above: a dark-haired lead in a pink top stands near a big screen while a grey-haired helper tells him "Security review: 2 high risks, both in refund.ts". At the long wooden table a red-haired helper has a card reading "Brief from lead: Refund flow: check retries and double charges." Ten more helpers sit around the table with laptops, and six more people work at a table in the next room.](extension/media/boardroom.png)

</td>
<td width="50%">

![Pixel-art office canteen: six anime-style coworkers sit in pairs at three tables eating sandwiches. One wears a blue cap over silver hair; the others have blond, brown, long silver, dark brown and long pink hair. A tan dog walks past on the left. A coworker with purple hair sits on the wooden terrace beyond the glass doors, and a small chat bubble with a coffee cup floats above one table.](extension/media/canteen.png)

</td>
</tr>
</table>

### See who needs you

An agent waiting for you raises a hand under an amber bubble, and a banner says who it is. Press `N` to jump to them.

![A pixel-art coworker in a pink jacket stands in an office studio with one hand raised and a tan dog sitting beside him. A bubble above him reads "Waiting 0:50, Show prices in USD or EUR?", an amber banner at the top says "Danial needs you", and his entry is highlighted in amber at the top of a side list of eight coworkers. Two colleagues sit at a table nearby.](extension/media/needs-you.png)

The roster lists everyone with their status and how full their context window is. Click someone and the camera follows them, with their prompts, diffs and commands beside the office.

<table>
<tr>
<td width="33%">

![The "On the floor" roster panel: four agents, and three of the six helpers one of them hired, each with a pixel portrait, a coloured status pip and a context meter. Rizal on landing-page is outlined in amber as "needs you" with a 0:13 timer, and helper Aisyah shows a failed command in red.](extension/media/roster.png)

</td>
<td width="67%">

![Close view of a pixel-art office. Siti, a coworker with long silver hair, sits at her desk under a purple marker, with four coworkers at the desks around her. Beside the office, her session record shows the prompt "Add undo to the note editor, with Ctrl+Z.", her reply, code edits with added and removed lines, a new test file, and an npm test run with 15 tests passed.](extension/media/follow.png)

</td>
</tr>
</table>

### Build your own office

Start from a template or change the office you have: rooms, walls, windows, floors and furniture. Each project can have its own layout.

<table>
<tr>
<td width="57%">

![The Pixel Coworkers office editor: a long boardroom table is selected with a green floor grid, and panels on the right show its size, rotation, Duplicate and Delete buttons above a furniture catalog. Around it, pixel-art coworkers sit at the boardroom and studio tables, work at engineering desks and stand by the filing cabinets.](extension/media/editor.png)

</td>
<td width="43%">

![The editor's New layout dialog with five cards, each showing a small top-down floor plan: Blank, Classic office with 12 desks, Small studio with 4 desks, Big open office with 16 desks (highlighted), and Duplicate current with 105 pieces.](extension/media/editor-templates.png)

</td>
</tr>
</table>

### Day, night and weather

The office follows your clock, so the lights come on in the evening. You can also set the hour, the weather and the season yourself.

<table>
<tr>
<td width="50%">

![Pixel-art isometric office on a sunny autumn day: anime-style coworkers with name tags at the engineering desks and others reading in the library. Outside are orange trees, fallen leaves and a city skyline under a bright sun.](extension/media/office-day.png)

</td>
<td width="50%">

![The same pixel-art office and the same coworkers at night: the rooms glow warmly, the windows are lit, the trees are dark and the city skyline shows lit windows under the stars.](extension/media/office-night.png)

</td>
</tr>
<tr>
<td width="50%">

![Pixel-art isometric office at sunset with the Scene settings panel open. The panel has buttons for time of day, weather, season and chat bubbles, an hour slider set to 18:30 and a time speed menu; Dusk, Clear, Autumn and Important only are selected. Around it, coworkers with name tags sit at engineering desks, two more groups sit around meeting tables, a boss sits in a private office and a dog sleeps in its bed. The lobby wall reads PIXEL COWORKERS. An orange sky glows behind a city skyline and an autumn tree.](extension/media/scene.png)

</td>
<td width="50%">

![Pixel-art office on a rainy night: coworkers walk along the pavement and through a revolving door into a warm, bright lobby with a wall sign reading PIXEL COWORKERS, while passers-by with umbrellas, a lit bus and a yellow taxi share the wet street.](extension/media/weather.png)

</td>
</tr>
</table>

### Say hello to the dog

Press `E` next to the office dog to pet it. It follows you around for a while afterwards.

![Pixel-art close-up of the boss, with silver hair and a brown jacket, smiling with closed eyes and pink cheeks beside the tan office dog, which sits in a purple dog bed with small hearts rising above it.](extension/media/dog.png)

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

## Privacy

- **Runs entirely on your machine. No telemetry.** Pixel Coworkers makes no requests to the internet; nothing is sent anywhere. The office page may only connect to its own local server.
- **What it reads:** Claude Code's transcripts in `~/.claude/projects`. It never changes them. When you talk to an agent or open its terminal, the extension also looks at the running processes and at Claude Code's session files in `~/.claude/sessions` to find the right terminal. None of that is stored or sent.
- **What it writes:** your own choices in `~/.bullpen/` (looks, office layouts, character art). It writes to `~/.claude/settings.json` only if you install the optional hook, and backs that file up first.
- **Token-protected local server** on `127.0.0.1` only, with a new random token each time it starts.
- **Secrets are redacted before they are drawn:** API keys and tokens (Anthropic, OpenAI, AWS, GitHub, Slack, Stripe, Google, npm, JWTs), bearer and basic auth, credentials in URLs, `password=` / `token=` style values, env-style `KEY=value` lines, private key blocks, long base64 blobs, the local part of email addresses, and your home folder path. Anything read from, written to or `cat`-ed out of secret-looking files (`.env`, `.env.*`, `*.pem`, `id_rsa`, `credentials*`, `.npmrc` and so on) is hidden entirely.
- **Stream-safe mode** (header toggle, top right) also hides prompts, replies, code, command output in the record, project names in the roster and bubble text. File names, commands and session titles in the Activity list and the record are hidden too, and so is the project on the bus. First names stay visible. Redaction is pattern based and cannot catch everything, so turn stream-safe on whenever others can see your screen.
- **Optional "needs you" hook.** Off unless you install it. It listens only to Claude Code's `Notification` and `SessionEnd` events, which cannot approve, deny or block anything.
- **Nothing starts on its own.** Claude Code is only launched after you pick a folder or confirm a resume. Talking to an agent only types into that session's terminal, pastes into the Claude Code chat panel for you to send, or copies the text. The extension is disabled in Restricted Mode (untrusted workspaces).

## What you'll see

| When Claude Code... | ...in the office |
|---|---|
| gets a prompt | A note lands on the agent's desk and they read it |
| is thinking | They swivel in their chair with a `…` bubble, for as long as the model is working |
| replies | A chat bubble with the real text |
| reads files (`Read`, `Grep`, `Glob`) | They walk to the filing cabinet (`×7` for seven files in a row) |
| edits files (`Edit`, `Write`) | They type at their desk; the monitor card shows the real diff |
| runs a command (`Bash`) | They run it at their desk; tests and builds go to the whiteboard or the build terminal, servers and deploys to the server room. A card shows the command and its output |
| passes or fails tests | A fist pump and a green ✓, or a facepalm and a red ✗ |
| searches the web or uses a skill (`WebSearch`, `WebFetch`, skills) | A trip to the bookshelf; web searches also use the browser kiosk |
| calls an MCP tool | A visit to the mail room. Browser tools use the kiosk, design tools the studio, and published pages come out of the printer |
| writes a todo list | The plan goes up on the big whiteboard, every task in full, with a progress bar |
| starts subagents | New hires walk in from the street, each in their own clothes, most with a lanyard in their lead's team colour. They take spare desks, then the studio, the boardroom, the round meeting pod, the library, the canteen and the terrace; they hand in their reports and leave |
| sends a message to another agent (`SendMessage`) | They walk over and talk |
| waits for your permission | Hand up, amber bubble, and the tab title reads `(1) needs you` |
| compacts its context | Files boxed up and carried to the archive |
| goes idle | Coffee, then now and then a longer break (ping-pong, the arcade, a snack, the terrace), then dozing at the desk. The office dog may come over to say hello |

The **roster** on the side lists everyone on the floor with a pixel portrait and their hired helpers. Click anyone to open their record and have the camera follow them.

- **Status:** a coloured pip and a short line say what each one is doing.
- **Context window:** a meter shows how full it is: blue, paler from 60%, striped with a white outline from 85%. A thin bar under their name tag shows the same and turns white above 85%.
- **Progress:** each session shows its tasks done and left, and how many hired agents have finished.

**Look:** click a session's agent and choose **Look** to pick how that project's agent appears; the hairstyles and outfits on offer are those that suit the person. Every session in that project then looks the same, **My look** in the header does it for you, the boss, and **Reset** brings back the generated look. Choices are saved in `~/.bullpen/cast.json`.

**Art (all)**, at the top of the same panel, switches everyone at once: **Anime** (the default), **Classic** (the characters from before 1.1.0) or a sprite pack of your own (see Sprite packs below).

**Also in the office:**

- **Sound** (header toggle, off by default): synthesised office sounds and status cues, such as a chime when someone needs you and a ding when tests pass, with a mixer (Status, Office, Breaks, Street, Ambience) and an "Important only" switch.
- **Radio** (header toggle, off by default): a quiet chiptune loop, bright by day and mellow at night, with a new song every three hours.
- **Snapshot** (top right): takes a picture with prompts and code hidden. The browser saves it as a PNG; in the editor it is copied to the clipboard.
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

Stand next to something and a small `E: …` prompt appears over your head. While you walk, these keys move you instead of the camera.

- You never walk through people or furniture: agents wait or go round you, and turn their heads as you pass.
- When agents hand in a report or come to ask you something, they walk to wherever you are standing.
- The street door works for you too. Cross the road on the zebra crossing, where the traffic stops for you. Agents who need you wait inside by the door until you come back.

## Talking to agents

Stand next to an agent and press `E`. A small text box opens beside them. `Enter` sends, `Shift+Enter` adds a line, `Esc` closes. The box says up front where your words will go:

- **Sessions in a VS Code terminal** (in the extension): typed into that session's terminal as your next prompt. If several terminals could be the right one, it asks you which.
- **Sessions in the Claude Code chat panel** (in the extension): pasted into the panel, and you press `Enter` there. If that is not possible, the message is copied instead.
- **Anything else, hired helpers, or the browser view:** copied to the clipboard for you to paste.

Talking only types a message. It never approves, denies or answers a permission prompt. Everything else in Walk as Boss stays in your browser, and you are back at your desk after a reload.

## Office editor

Click **Edit office** (or press `E` when you are not walking) to change the building and everything in it.

- **Templates:** start from Blank, Classic office, Small studio or Big open office, or from a copy of the current layout, under **New layout**.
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
| `[` / `]` | Turn the building, in the Building tool |
| `T` | Try it |
| Arrow keys | Nudge the selection one tile (`Shift`: five) |
| `Delete` | Remove the selection |
| `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) | Undo / redo |
| `Ctrl+D`, `Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+A` | Duplicate, copy, cut, paste, select all |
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

Lighting, traffic, people and sound all follow the scene, and your choices are remembered on this machine. **Reset to Auto** puts everything back.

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

Pixel Coworkers can draw its people with a character sprite pack you own. Packs stay in `~/.bullpen/characters/` and are never uploaded or bundled. Pick one under **Art (all)** in the **Look** panel. See [the sprite pack guide](https://github.com/aimanmokh/pixel-coworkers/blob/main/docs/SPRITE-PACKS.md) for the format.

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
- `src/web/` draws the office in 2:1 isometric with plain Canvas 2D. All art is original, made of text pixel maps and drawing code (see [ASSETS.md](https://github.com/aimanmokh/pixel-coworkers/blob/main/ASSETS.md)).

## FAQ

**Does it send my code anywhere?**
No. Pixel Coworkers has no telemetry and makes no internet requests. Everything is read from disk and drawn locally.

**Can my message approve a permission prompt?**
No. Talking only types text into the session's terminal, pastes it into the Claude Code chat panel for you to send, or copies it for you. Permission prompts are always yours to answer in Claude Code.

**Why is the office empty?**
Pixel Coworkers shows sessions active in the last 30 minutes. Start or continue a Claude Code session and your agent walks in. With `bullpen.sessions` set to `workspace`, only this window's folders appear. To see it in action right away, run **Pixel Coworkers: Play Demo** (or `npm run demo`).

**Can I have the old characters back?**
Yes. Click **My look** (or **Look** on an agent) and choose **Classic** next to **Art (all)**.

**Does it slow my editor down?**
The office draws in its own webview and does nothing until you open it. Still parts of the scene are drawn once and reused, and Pixel Coworkers only reads the new lines Claude Code appends to its transcripts.

## Build the extension from source

To build it yourself instead of installing it:

```bash
npm run build
cd extension && npm install && npm run package
```

Then install `extension/pixel-coworkers.vsix` (Extensions view → `…` → *Install from VSIX*) and run **Pixel Coworkers: Open Office** from the Command Palette.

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
