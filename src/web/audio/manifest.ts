import type { Category } from './mix-rules';

/**
 * Every sound in docs/SOUND.md, as data: its category, what triggers it, where in the world it
 * comes from, its cooldown, and the CC0 recording intended for it. Each one has a synthesised
 * version (synth.ts, same id) that plays until a recording named `<id>.ogg` (or .opus, .mp3,
 * .wav) is dropped into `src/web/public/audio/` (samples.ts).
 */

export const STATUS_IDS = ['needs-you', 'pass', 'fail', 'turn-finished', 'celebrate', 'compaction', 'api-error'] as const;
export const ONE_SHOT_IDS = [
  'typing', 'mouse-click', 'chair-roll', 'footsteps', 'glass-door', 'desk-bell', 'phone-ring', 'printer', 'kiosk-chirp', 'copier-jam', 'card-reader', 'cardboard-box',
  'espresso', 'fridge-door', 'microwave', 'vending', 'ping-pong', 'arcade-blips', 'paper-bin',
  'bus-brake', 'bus-doors', 'car-horn', 'sweeper', 'zebra-beeper', 'bus-led-tick',
  'shooting-star', 'dog-boof',
] as const;
export const BED_IDS = ['room-tone', 'office-activity', 'street-traffic', 'rain-light', 'rain-heavy', 'wind', 'dawn-birds', 'night-crickets', 'server-fans', 'canteen-murmur'] as const;

export type StatusId = (typeof STATUS_IDS)[number];
export type OneShotId = (typeof ONE_SHOT_IDS)[number];
export type BedId = (typeof BED_IDS)[number];
export type SoundId = StatusId | OneShotId | BedId;

/** Fixed places in the office and street that sounds come from (anchors.ts). */
export type AnchorId =
  | 'door' | 'reception' | 'boss' | 'printer' | 'kiosk' | 'server' | 'archive' | 'coffee' | 'fridge' | 'vending' | 'pingpong' | 'arcade'
  | 'canteen' | 'engineering' | 'street' | 'crossing' | 'sky';

export interface SoundSpec {
  readonly category: Category;
  readonly kind: 'cue' | 'oneshot' | 'bed';
  /** The real event or world state that plays it (docs/SOUND.md "Trigger"). */
  readonly trigger: string;
  /** Where it is heard from: the trigger's own place (a person, a bus), a fixed anchor, or nowhere in particular. */
  readonly at: 'source' | AnchorId | null;
  readonly cooldownMs: number;
  /** Ducks everything else for a moment. */
  readonly important?: boolean;
  /** The intended CC0 recording ("Freesound <id>, <author>" or another CC0 source); null for synth-only sounds. */
  readonly recording: string | null;
}

const cue = (trigger: string, cooldownMs: number, important = false): SoundSpec => ({ category: 'status', kind: 'cue', trigger, at: 'source', cooldownMs, important, recording: null });
const shot = (category: Category, trigger: string, at: SoundSpec['at'], cooldownMs: number, recording: string | null): SoundSpec => ({ category, kind: 'oneshot', trigger, at, cooldownMs, recording });
const bed = (trigger: string, at: AnchorId | null, recording: string): SoundSpec => ({ category: 'ambience', kind: 'bed', trigger, at, cooldownMs: 0, recording });

export const SOUNDS: Readonly<Record<SoundId, SoundSpec>> = {
  'needs-you': cue('someone starts waiting on you', 8_000, true),
  pass: cue('tests pass, or work ships', 4_000),
  fail: cue('tests fail', 6_000, true),
  'turn-finished': cue('an agent finishes its turn', 3_000),
  celebrate: cue("a lead's whole todo list is done", 10_000, true),
  compaction: cue('a context is compacted', 8_000),
  'api-error': cue('an API error', 8_000, true),

  typing: shot('office', 'an agent is typing an edit at a desk', 'source', 2_500, 'Freesound 181264, CapsLok'),
  'mouse-click': shot('office', 'read / search tools at a desk', 'source', 1_500, 'Kenney Interface Sounds (CC0)'),
  'chair-roll': shot('office', 'someone sits down or stands up', 'source', 2_000, 'Freesound 360496, giddster'),
  footsteps: shot('office', 'the followed person walks', 'source', 420, 'Freesound 360517, giddster / Kenney Impact'),
  'glass-door': shot('office', 'the revolving door turns', 'door', 3_000, 'Freesound 376407, goblinjack'),
  'desk-bell': shot('office', 'reception bell on a new prompt', 'reception', 4_000, 'Freesound 148844, silencyo'),
  'phone-ring': shot('office', 'the boss phone blinks (someone waits on you)', 'boss', 15_000, 'Freesound 450042, kyles'),
  printer: shot('office', 'a print / publish / report', 'printer', 8_000, 'Freesound 639711, Primitv094'),
  'kiosk-chirp': shot('office', 'someone starts using a kiosk', 'kiosk', 4_000, null),
  'copier-jam': shot('office', 'a publish fails', 'printer', 10_000, null),
  'card-reader': shot('office', 'someone badges into the server room', 'server', 3_000, null),
  'cardboard-box': shot('office', 'compaction files a box in the archive', 'archive', 8_000, 'Freesound 346169, VSokorelos'),

  espresso: shot('breaks', 'someone brews coffee', 'coffee', 8_000, 'Freesound 333948, Cafezz'),
  'fridge-door': shot('breaks', 'the fridge opens', 'fridge', 6_000, 'Freesound 442999, qubodup'),
  microwave: shot('breaks', 'the lunch microwave runs', 'canteen', 20_000, 'Freesound 723583, windyeq'),
  vending: shot('breaks', 'a snack run', 'vending', 8_000, 'Freesound 377633, Grokowsky'),
  'ping-pong': shot('breaks', 'a rally (both ends taken)', 'pingpong', 520, 'Freesound 444372, cj_ascoli'),
  'arcade-blips': shot('breaks', 'someone plays the arcade', 'arcade', 1_600, null),
  'paper-bin': shot('breaks', 'a failed tool call (paper balls)', 'source', 4_000, 'Freesound 334201, WasabiWielder + 595074, JaredPaulOW'),

  'bus-brake': shot('street', 'a bus stops', 'source', 6_000, 'Freesound 454420, kyles'),
  'bus-doors': shot('street', 'the bus opens or closes its doors', 'source', 1_500, 'Freesound 520753, am7'),
  'car-horn': shot('street', 'a taxi arrives with a new lead (rare)', 'source', 60_000, 'Freesound 436589, Julien_Matthey'),
  sweeper: shot('street', 'the sweeper passes after a compaction', 'source', 30_000, 'Freesound 455051, SamuelGremaud'),
  'zebra-beeper': shot('street', 'someone is on the zebra crossing', 'crossing', 900, null),
  'bus-led-tick': shot('street', "a bus pulls in, its LED sign ticking over", 'source', 5_000, null),
  'shooting-star': shot('ambience', 'a shooting star after a turn at night', 'sky', 20_000, null),
  'dog-boof': shot('office', 'the boss pets the office dog (Walk as Boss)', 'source', 1_500, null),

  'room-tone': bed('always indoors', null, 'Freesound 570015, Sheyvan'),
  'office-activity': bed('scales with people at desks', 'engineering', 'Freesound 534123, Fupicat'),
  'street-traffic': bed('always, louder with the street in view; denser at rush hour', 'street', 'Freesound 444660, MirkaElina'),
  'rain-light': bed('weather rain', null, 'Freesound 869851, SignatureSoundsOrg'),
  'rain-heavy': bed('weather rain, heavy when forced', null, 'Freesound 717572, TRP'),
  wind: bed('snow', null, 'Freesound 591664, Nox_Sound'),
  'dawn-birds': bed('05:15-08:30', 'street', 'Freesound 524595, Matislav'),
  'night-crickets': bed('night, outside in view', 'street', 'Freesound 521843, MrFossy'),
  'server-fans': bed('server room in view; faster under load', 'server', 'Freesound 637377, kyles'),
  'canteen-murmur': bed('lunch, canteen in view', 'canteen', 'Freesound 210589, Agonda'),
};

export const SOUND_IDS = Object.keys(SOUNDS) as readonly SoundId[];

export const isSoundId = (id: string): id is SoundId => Object.hasOwn(SOUNDS, id);
