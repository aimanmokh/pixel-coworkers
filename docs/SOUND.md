# Bullpen sound plan

Status: **engine and every sound built (synthesised); no recordings downloaded yet.** The client chose to build the engine and all synthesised sounds now and add the CC0 recordings later.

## What is built

- **Engine** (`src/web/audio/`): mixer with master and the five categories below, spatial voice (world point to gain and stereo pan from the camera), per-sound cooldowns, a cap of 6 one-shots (a status cue may push out a world sound), ducking under important cues (needs you, fail, celebrate, API error), mute and suspend while the tab is hidden, and Stream-safe / "Important only" keep only status cues. The rules are pure and unit-tested (`mix-rules.ts`, `spatial.ts`).
- **Manifest** (`audio/manifest.ts`): every sound below as data (id, category, trigger, where it is heard from, cooldown, intended recording), each with a synthesised fallback of the same id (`synth-cues.ts`, `synth-foley.ts`, `synth-beds.ts`).
- **Synthesised sounds**: all status cues, the pixel-world bits, and soft stand-ins for every recorded one-shot and bed, so the whole system is audible today.
- **Event map** (`audio/triggers.ts`, `world-sample.ts`, `bed-levels.ts`): every trigger in the tables below, from session events, the flashes over people's heads and world state sampled ten times a second. `main.ts` only calls `wireAudio` once (`audio/wire.ts`).
- **Mixer UI**: the button next to the Sound toggle opens the mixer (master, five sliders, Important only). Settings persist in `localStorage` (`bullpen.mixer`); Sound stays off by default (`bullpen.sound`).
- **Debug**: Shift+D shows the engine's trace (state, levels, duck, voices, what played or was held back, beds, recordings loaded).

Not done yet: the recordings themselves (step 4 below) and the listening check (step 6). Heavy rain plays only when rain is chosen on purpose (`?weather=rain` or Rain in the Scene panel). The director reads the hour, weather and weekday from the scene clock (`src/web/scene-clock.ts`), so beds and rush hour follow the Scene settings.

## Adding a recording later

Drop the file into **`src/web/public/audio/`**, named after the sound's id (the table below, or `audio/manifest.ts`; for example `typing.ogg`, `room-tone.opus`, `bus-brake.ogg`; `.opus`, `.ogg`, `.webm`, `.m4a`, `.mp3` and `.wav` work, in that order of preference), then rebuild (`npm start` builds). The build lists that folder, so the page loads only files that exist; a file that fails to decode falls back to the synth. No code change. Beds loop, so trim them to loop cleanly. Status cues and pixel-world bits stay synthesised.

| File name (id) | Category | Intended recording |
|---|---|---|
| `typing` | office | Freesound 181264, CapsLok |
| `mouse-click` | office | Kenney Interface Sounds (CC0) |
| `chair-roll` | office | Freesound 360496, giddster |
| `footsteps` | office | Freesound 360517, giddster / Kenney Impact |
| `glass-door` | office | Freesound 376407, goblinjack |
| `desk-bell` | office | Freesound 148844, silencyo |
| `phone-ring` | office | Freesound 450042, kyles |
| `printer` | office | Freesound 639711, Primitv094 |
| `cardboard-box` | office | Freesound 346169, VSokorelos |
| `espresso` | breaks | Freesound 333948, Cafezz |
| `fridge-door` | breaks | Freesound 442999, qubodup |
| `microwave` | breaks | Freesound 723583, windyeq |
| `vending` | breaks | Freesound 377633, Grokowsky |
| `ping-pong` | breaks | Freesound 444372, cj_ascoli |
| `paper-bin` | breaks | Freesound 334201, WasabiWielder + 595074, JaredPaulOW |
| `bus-brake` | street | Freesound 454420, kyles |
| `bus-doors` | street | Freesound 520753, am7 |
| `car-horn` | street | Freesound 436589, Julien_Matthey |
| `sweeper` | street | Freesound 455051, SamuelGremaud |
| `room-tone` | ambience | Freesound 570015, Sheyvan |
| `office-activity` | ambience | Freesound 534123, Fupicat |
| `street-traffic` | ambience | Freesound 444660, MirkaElina |
| `rain-light` | ambience | Freesound 869851, SignatureSoundsOrg |
| `rain-heavy` | ambience | Freesound 717572, TRP |
| `wind` | ambience | Freesound 591664, Nox_Sound |
| `dawn-birds` | ambience | Freesound 524595, Matislav |
| `night-crickets` | ambience | Freesound 521843, MrFossy |
| `server-fans` | ambience | Freesound 637377, kyles |
| `canteen-murmur` | ambience | Freesound 210589, Agonda |

Decision (client): **option C, mixed.** Realistic CC0 recordings for ambience and physical objects; WebAudio synthesis for UI cues and the small pixel-world sounds, so everything stays license-clean, small and in keeping with the pixel style.

## Principles

1. **Off by default.** Nothing plays until the user turns Sound on (browsers require a click anyway).
2. **You hear what you see.** Every sound has a world position. Volume follows distance from the camera centre and zoom, pan follows the screen x. Sounds outside the view are silent; zoomed out, only beds and important cues are heard.
3. **Never chatter.** Per-sound cooldowns, a cap of 6 one-shots at once, and a ducking rule: important cues (needs you, failure, done) lower everything else for a moment.
4. **The office tells you about the work.** Every one-shot is driven by a real session event or a real world state, never random noise.
5. **Respect the user.** Mute when the tab is hidden, a stream-safe mode that keeps only the status cues, and per-category volume.

## Categories and controls

| Category | Default volume | What is in it |
|---|---|---|
| Status | 70% | needs you, test pass, test fail, turn finished, celebrate, compaction |
| Office | 50% | typing, clicks, chairs, footsteps, printer, phone, bell, doors |
| Breaks | 45% | coffee, fridge, microwave, vending, ping-pong, arcade, bin |
| Street | 40% | bus, horn, sweeper, crossing beeper |
| Ambience | 35% | room tone, chatter, traffic, rain, wind, birds, crickets, server fans, canteen |

UI: the existing Sound toggle opens a small mixer (five sliders, a master, and an "important only" switch). Settings persist per machine like the camera.

## Beds (looping ambience, CC0 recordings)

Crossfaded between states; level set by what is on screen.

| Bed | Plays when | Source (Freesound ID, CC0) |
|---|---|---|
| Office room tone | always indoors | Sheyvan 570015 |
| Office activity (keys, phones, printer, no voices) | scales with people at desks | Fupicat 534123 |
| Street traffic | always, louder when the street is in view; denser at rush hour | MirkaElina 444660 |
| Light rain / heavy rain | weather rain (heavy when forced or long) | SignatureSoundsOrg 869851 / TRP 717572 |
| Wind | snow | Nox_Sound 591664 |
| Dawn birds | 05:15–08:30 | Matislav 524595 |
| Night crickets | night, outside in view | MrFossy 521843 |
| Server fans | server room in view; faster under load | kyles 637377 |
| Canteen murmur | lunch, canteen in view | Agonda 210589 (audition for words first) |

## One-shots (CC0 recordings)

| Sound | Trigger (real event or state) | Source |
|---|---|---|
| Typing burst | an agent is typing an edit at a desk | CapsLok 181264 |
| Mouse click | read / search tools at a desk | Kenney Interface Sounds (CC0) |
| Chair roll | someone sits down or stands up | giddster 360496 |
| Footsteps (soft) | the followed person walks | giddster 360517 / Kenney Impact |
| Glass door | the revolving door turns (no good CC0 revolving door exists) | goblinjack 376407 |
| Desk bell | reception bell on a new prompt | silencyo 148844 |
| Phone ring | the boss phone blinks (someone waits on you) | kyles 450042 |
| Printer | a print / publish / report | Primitv094 639711 |
| Espresso | someone brews coffee | Cafezz 333948 |
| Fridge door | the fridge opens | qubodup 442999 |
| Microwave beeps + hum | lunch microwave runs | windyeq 723583 |
| Vending | snack run (a can-drop is still missing) | Grokowsky 377633 |
| Ping-pong hits | a rally (both ends taken) | cj_ascoli 444372 |
| Paper crumple + bin | failed tool call (paper balls), coffee cup in the bin | WasabiWielder 334201 + JaredPaulOW 595074 |
| Cardboard box | compaction files a box in the archive | VSokorelos 346169 |
| Bus brake + doors | a bus stops / opens / closes its doors | kyles 454420 + am7 520753 |
| Car horn (rare) | a taxi arrives with a new lead | Julien_Matthey 436589 |
| Street sweeper | the sweeper passes after a compaction | SamuelGremaud 455051 |

## Synthesised (WebAudio, no files)

Status cues (the three existing ones plus new): needs you (two-note chime), pass (ding), fail (soft low two-note), turn finished (tick), celebrate (rising run), compaction (low thunk), API error (short buzz). Pixel-world bits: arcade blips, zebra beeper, kiosk chirp, copier jam beep, card reader on the server door, shooting star shimmer, LED tick on the bus sign, the office dog's happy boof when the boss pets it (Walk as Boss).

## Build plan (each step testable)

1. **Engine** (built) (`src/web/audio/`): a mixer with categories, a spatial voice (world point → gain and pan from the camera view), cooldowns, voice cap and ducking. Pure functions for gain/pan/cooldown math, unit-tested.
2. **Event map** (built): one table from session events and world state to sounds (tested: every trigger maps to a known sound, every sound has a category).
3. **Synth cues** (built): every sound has a synth version; `sound.ts` is folded into the engine.
4. **Assets**: trim, loop-crossfade and convert the chosen files to Opus/OGG (beds stereo ~64–96 kbps, one-shots mono), into `src/web/public/audio/` (Vite's public folder, named by id: see above), with `docs/SOUND-SOURCES.md` listing each Freesound ID, author and licence. Estimated total **2–3 MB**.
5. **Mixer UI** (built) in the top bar, persisted settings, tab-hidden mute, stream-safe rule.
6. **Check** (to do, needs ears): listen at day, night, rain, lunch and rush hour; no sound may fire without a visible cause on screen.

## Needs the client

- **Downloading the recordings.** Freesound requires a signed-in account to download, so the files cannot be fetched automatically. Download the listed IDs, trim and convert them (step 4), and drop them into `src/web/public/audio/` as described above.
- Still unsourced: a revolving door (using a glass door) and a vending can drop.
