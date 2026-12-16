# Changelog

## 1.1.2 - 2026-12-16

### Changed

- Clearer words on the store page. The app is the same as 1.1.1.

## 1.1.1 - 2026-12-16

### Changed

- **A new icon.** One of the new coworkers, headset on, in front of her code, takes over from the desk lamp.

## 1.1.0 - 2026-12-16

Everyone in the office is redrawn.

### Added

- **New characters.** Agents, the boss, the clerks and the passers-by can face any angle and turn smoothly. There are 23 hairstyles (11 for men, 12 for women, three of them headscarves) and 25 tops and full outfits with matching bottoms and shoes: office wear, casual wear, baju kurung, baju Melayu with sampin and songkok, and batik. No two coworkers in the office share a hairstyle and colour until the combinations run out, unless you picked their looks yourself, and each keeps their look after a reload.
- **Faces and talking.** People show how they feel, and their mouths move while their words are typed into the bubble.
- **Heads turn.** People look at whoever is speaking, at the boss and, when they are not busy, at someone passing. At work they look up for a moment and go back to it.
- **Hair and clothes that move.** Hair, scarves, skirts, ties and lanyards swing as people walk, stop and turn, and in the wind outside. They hang still when your system is set to reduced motion.
- **Run as the boss.** Hold `Shift` while you walk, or `Shift` + click to run to a spot.
- **My look.** A button in the header lets you choose how the boss looks.
- **More in the Look panel.** Draw anyone as a man or a woman and pick from the hairstyles and outfits that suit them, for the boss and for each project.

### Changed

- **The old characters are still there.** Choose **Classic** next to **Art (all)** in the Look panel to bring them back. The new ones are the default, and a sprite pack you chose stays on.
- The README has new pictures and starts with a short tour. The reference tables are further down.

### Fixed

- **The boss is no longer hidden behind furniture** when standing right up against it.
- **Reset in the Look panel gives back the hair the person had.**
- **Stream-safe mode hides more.** The Activity list, the record and the sign on the bus could still show project names, file names, commands and session titles.
- The lobby wall shows the name Pixel Coworkers instead of the old one.

## 1.0.2 - 2026-12-15

### Added

- **Walk out of the office.** In Walk as Boss the street door now works for you: walk or click out to the pavement, the garden and the bus stop, and cross the road on the zebra (traffic stops for you). Passers-by step round you, the camera follows, and a dog you petted comes along. Agents who need you wait inside by the door with a hand up until you are back. It works in any office layout, whichever way the building faces.
- **Send Feedback.** A new command, and a small link at the bottom of the Scene panel, open the issue page on GitHub in your browser. Nothing is sent from Pixel Coworkers itself.

### Changed

- The README shows store badges and links both stores: the VS Code Marketplace and Open VSX.

### Fixed

- **Agents no longer box you in.** In Walk as Boss, anyone holding you up in a doorway or a narrow passage steps aside within a second or two while you hold the keys or have a click walk under way, then comes back. Agents who want you also wait where they leave you a way out.
- The camera badge keeps saying it follows you when you open an agent's record from the roster in Walk as Boss.

## 1.0.1 - 2026-12-14

### Fixed

- **The "+N" badge no longer hides the end of a chat bubble.** It now sits on top of the bubble's corner, so the last words (and a count like "×14") stay readable.
- **The talk box no longer covers other bubbles.** While you talk to an agent in Walk as Boss, nearby agents' bubbles move out from under the box.
- **Snapshots are named with your local time.** The saved PNG used to carry the UTC time in its name.
- **Esc asks before it closes the office editor.** With nothing left to cancel or deselect, the first `Esc` shows "Press Esc again to close the editor"; a second `Esc` within 1.5 seconds closes it. Every other `Esc` step works as before.
- **The dog is easier to pet.** In Walk as Boss, `E: pet dog` now shows up whenever you stand within about a tile and a half of the dog, diagonals included, as long as no wall is in the way. Agents next to you still come first.

### Changed

- The extension listing no longer uses the "anthropic" keyword.

## 1.0.0 - 2026-12-14

The first stable release, under a new name: **Pixel Coworkers** (formerly Bullpen). Every Claude Code session on your computer becomes a pixel-art coworker in an isometric office you can walk around as the boss, talk to and rebuild with the office editor. Everything runs locally.

- **New name and ID.** The extension is now "Pixel Coworkers: See Your Claude Code Agents", ID `aimanmokh.pixel-coworkers`, at https://github.com/aimanmokh/pixel-coworkers. It is no longer marked Preview.
- **Nothing to migrate.** Command IDs and settings keep their `bullpen.*` names, your layouts, character packs and hook secret stay in `~/.bullpen`, and the CLI command is still `bullpen`. Because the extension ID changed, a copy installed under the old ID is a separate extension: uninstall it.
- Everything below is new since 0.7.0.


### Added

- **An isometric office.** One floor with real rooms, low walls, a terrace and a garden, its narrow front on the street, where a taxi drops off each new session and a bus brings the hires. An office dog keeps everyone company.
- **People who read at a glance.** A raised hand and a worried face when someone needs you, team colours and badges for subagents, reports handed in at their lead's desk, a high-five for a win, confetti when a team finishes its todo list, and idle breaks (ping-pong, the arcade, snacks, the terrace).
- **The plan on the big whiteboard.** Each session's todo list is written up in full, in a readable font, with a progress bar.
- **Follow camera.** Click someone to open their record and have the camera follow them; minimise the record and keep following. `N` jumps to whoever needs you.
- **Camera controls.** Wheel or pinch zoom toward the cursor, middle-drag or drag to move, WASD or arrows to pan, `+` `-` to zoom, `0` to fit the building, `1` or a double-click to go back to Auto.
- **Walk as Boss (`B`).** Walk the office yourself by clicking the floor or with WASD / arrows, in 8 directions. Next to an agent, `E` talks to them (`E: answer` when their hand is up) and `Q` opens their work. `E` also sits you at the boss desk, gets a coffee, uses the whiteboard or a sofa. Agents with a report or a question walk to wherever you stand. `Esc` takes you back to your desk.
- **Talk to agents.** In Walk as Boss, `E` opens a small text box over an agent's head. For sessions running in VS Code terminals the text goes straight into that terminal as the next prompt; otherwise it is copied for you to paste. It never answers a permission prompt.
- **Pet the office dog.** `E` next to the dog: hearts, a happy boof, and it follows you for a while.
- **Scene settings** (the gear by Radio): time of day (Auto, Dawn, Day, Dusk, Night or any hour), time speed (a whole day in 24, 12, 6 or 2 minutes), weather (clear, cloudy, rain, snow) and season, with Reset to Auto. Lighting, the street, the office day and the sound all follow the scene.
- **Chat bubbles setting** in Scene: Always (the default) shows everyone's words in full at every zoom, laid out clear of each other; Auto shrinks bubbles when zoomed out; Important only keeps full bubbles for leads, people waiting on you and whoever you point at. Long messages are never cut off.
- **Roster portraits.** Every person in the side panel, leads and helpers, shows a pixel portrait with a status pip, plus a context-window meter and per-session progress.
- **Look panel.** Choose how each project's agent appears: build, outfit, hair or tudung, skin, team colour and more, with a live preview.
- **Office editor.** Start from a template (Blank, Classic office, Small studio, Big open office) or edit the current office. Draw the building outline, rooms, walls, doorways, windows and floors, and turn the whole building on its site (`O`). Place furniture from a searchable catalog and turn each piece 4 ways (`R`). **Try it** lets the agents use the draft before you save; a problems list shows anything unreachable or missing; undo and redo; import and export as JSON. Each project keeps its own layout (in `~/.bullpen/layouts/`), with a default for the rest, and a short tour runs the first time.
- **First-run welcome.** On first open (with no saved layout) a short, skippable welcome over the live office: what Pixel Coworkers is, a choice of office from the template gallery (hover to preview it; the choice becomes your default layout and never overwrites a saved one), and the key controls. "Pixel Coworkers: Show Welcome" brings it back; `?welcome=0` in the URL turns it off.
- **Character sprite packs.** Draw the people with a sprite pack you own, kept in `~/.bullpen/characters/` and never uploaded.
- **Sound** (off by default): status cues and office, street and weather sounds heard where the camera looks, with a mixer and an "Important only" mode. Plus an optional office **Radio**: a quiet chiptune loop.
- **Start and resume agents from the editor.** **+ Agent** and **Pixel Coworkers: New Claude Code Agent…** start Claude Code in a folder you pick; **Pixel Coworkers: Resume a Recent Claude Code Session…** reopens one from the last two weeks; **Terminal** in an agent's record brings their terminal forward.
- **Pixel Coworkers: Play Demo** plays a scripted replay, so you can see the office without a live session.
- **Optional "needs you" hook.** **Pixel Coworkers: Install "Needs You" Hook** lets Claude Code tell Pixel Coworkers instantly when it is waiting for you and when a session closes. It is notice-only and can be removed again.
- **New settings:** `bullpen.sessions` (show every session, or only this window's folders) and `bullpen.claudeCommand` (how Claude Code is started).
- **Snapshot** takes a picture of the office with prompts, replies and code hidden.
- **While you were away**: a short card sums up what happened since you last looked.
- **Debug view** (`Shift+D`): connection, frame rate and each agent's last activity.
- **`bullpen` command** for the standalone browser version (from a clone of the repository, via `npm link`).

### Changed

- The top-down office is replaced by the isometric one, with all-new original art: people, furniture, floors, walls and the street in one palette.
- Day and night, weather and seasons now come from one scene clock, so lighting, traffic, the office routine and the sound always agree.
- Status is kept short in the editor panels so it stays readable when the view is small.
- Pixel Coworkers stays off in Restricted Mode (untrusted workspaces), because it can start Claude Code in a terminal.
- Smoother drawing: the still parts of the scene are drawn once and reused.

### Fixed

- Secrets split across two chunks of a transcript could slip past redaction; they are now caught, along with more kinds of secret.
- Stream-safe mode now also hides names, bubble text and card titles.
- A session that went quiet and was picked up again no longer replays from the start.
- A restarted Pixel Coworkers server is now reported clearly, and the page catches up again.
- A slow view no longer builds up a backlog of messages.
- The context-window meter reads true, and a closed session stays closed.
- The "workspace" session filter now matches folders opened through links or junctions.
- Settings are written safely when the hook is installed or removed, and the hook works right away without a restart of Pixel Coworkers.

## 0.7.0

- First editor extension build (bottom panel view) and the top-down office.
