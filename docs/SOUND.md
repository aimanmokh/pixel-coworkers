# Bullpen sound plan (draft for approval)

Status: **plan only, nothing built or downloaded yet.**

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

Status cues (the three existing ones plus new): needs you (two-note chime), pass (ding), fail (soft low two-note), turn finished (tick), celebrate (rising run), compaction (low thunk), API error (short buzz). Pixel-world bits: arcade blips, zebra beeper, kiosk chirp, copier jam beep, card reader on the server door, shooting star shimmer, LED tick on the bus sign.

## Build plan (each step testable)

1. **Engine** (`src/web/audio/`): a mixer with categories, a spatial voice (world point → gain and pan from the camera view), cooldowns, voice cap and ducking. Pure functions for gain/pan/cooldown math, unit-tested.
2. **Event map**: one table from session events and world state to sounds (tested: every trigger maps to a known sound, every sound has a category).
3. **Synth cues**: extend `sound.ts` into the engine.
4. **Assets**: trim, loop-crossfade and convert the chosen files to Opus/OGG (beds stereo ~64–96 kbps, one-shots mono), into `public/audio/`, with `docs/SOUND-SOURCES.md` listing each Freesound ID, author and licence. Estimated total **2–3 MB**.
5. **Mixer UI** in the top bar, persisted settings, tab-hidden mute, stream-safe rule.
6. **Check**: listen at day, night, rain, lunch and rush hour; no sound may fire without a visible cause on screen.

## Needs the client

- **Downloading the recordings.** Freesound requires a signed-in account to download, so the files cannot be fetched automatically. Either download the listed IDs into a folder and point me at it, or approve option A-only for now (synth everything) and add recordings later.
- Approve the plan, or change any category, default level or sound choice.
- Still unsourced: a revolving door (using a glass door) and a vending can drop.
