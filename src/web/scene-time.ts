import type { Season } from './season';
import type { Weather } from './weather-roll';

/**
 * The maths of the scene clock (scene-clock.ts holds the state): what the Scene settings can be,
 * how a saved copy is checked, how scene time runs from an anchor at a chosen speed and wraps past
 * midnight, how a jump in the hour is eased, and which source wins (URL, then saved, then Auto).
 */

export type SpeedId = 'real' | 'day24' | 'day12' | 'day6' | 'day2';
export type TimePreset = 'dawn' | 'day' | 'dusk' | 'night';
/** How speech bubbles show (chat-bubbles.ts): everyone in full, by zoom, or only those who matter. */
export type ChatBubbles = 'always' | 'auto' | 'important';

export interface SceneSettings {
  /** 'auto' follows the real clock; a number is the hour (0..24, quarter steps) the scene starts at. */
  readonly time: 'auto' | number;
  readonly weather: 'auto' | Weather;
  readonly season: 'auto' | Season;
  readonly speed: SpeedId;
  readonly bubbles: ChatBubbles;
}

/** What `?hour=`, `?weather=`, `?month=` and `?day=` force (null: not in the URL). */
export interface UrlScene {
  readonly hour: number | null;
  readonly weather: Weather | null;
  readonly month: number | null;
  readonly weekday: number | null;
}

/** Scene time is `sceneMs` at wall time `wallMs`, running `rate` times as fast as the real clock (0: held still). */
export interface ClockAnchor {
  readonly wallMs: number;
  readonly sceneMs: number;
  readonly rate: number;
}

/** A jump being eased: the shown hour trails the target by `offset` hours, closing over EASE_MS. */
export interface HourEase {
  readonly startMs: number;
  readonly offset: number;
}

/** The defaults Reset restores: Auto for the scene, and Always for the chat bubbles (the office should look alive). */
export const AUTO_SCENE: SceneSettings = { time: 'auto', weather: 'auto', season: 'auto', speed: 'real', bubbles: 'always' };
export const CHAT_BUBBLES: readonly ChatBubbles[] = ['always', 'auto', 'important'];
export const WEATHERS: readonly Weather[] = ['clear', 'cloudy', 'rain', 'snow'];
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** Each preset sits well inside its part of the day (world.ts isNight, scene-grade.ts duskWarmth). */
export const TIME_PRESETS: Readonly<Record<TimePreset, number>> = { dawn: 7, day: 12.5, dusk: 18.5, night: 22 };

/** A representative 0-based month for each season (season.ts seasonOf): April, July, October, January. */
export const SEASON_MONTH: Readonly<Record<Season, number>> = { spring: 3, summer: 6, autumn: 9, winter: 0 };

export const SPEEDS: readonly { readonly id: SpeedId; readonly label: string; readonly rate: number }[] = [
  { id: 'real', label: 'Real time', rate: 1 },
  { id: 'day24', label: '1 day = 24 min', rate: 60 },
  { id: 'day12', label: '1 day = 12 min', rate: 120 },
  { id: 'day6', label: '1 day = 6 min', rate: 240 },
  { id: 'day2', label: '1 day = 2 min', rate: 720 },
];

export const EASE_MS = 1500;
const HOUR_MS = 3_600_000;
const SLIDER_STEP = 0.25;

export const rateOf = (id: SpeedId): number => SPEEDS.find((s) => s.id === id)?.rate ?? 1;
export const wrapHour = (h: number): number => ((h % 24) + 24) % 24;

/** The signed way from one hour to another, the short way round the clock: (-12, 12]. */
export function shortestDelta(from: number, to: number): number {
  const d = wrapHour(to - from);
  return d > 12 ? d - 24 : d;
}

/** The local hour of a timestamp, minutes and seconds as a fraction. */
export function hourOfMs(ms: number): number {
  const d = new Date(ms);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / HOUR_MS;
}

export function hhmm(hour: number): string {
  const total = Math.floor(wrapHour(hour) * 60 + 1e-6) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function presetAt(hour: number): TimePreset | null {
  const hit = (Object.keys(TIME_PRESETS) as TimePreset[]).find((p) => Math.abs(TIME_PRESETS[p] - hour) < 1e-6);
  return hit ?? null;
}

export function sceneMsAt(a: ClockAnchor, wallMs: number): number {
  return a.sceneMs + (wallMs - a.wallMs) * a.rate;
}

/** Today (by the wall clock) at `hour`. */
function todayAt(wallMs: number, hour: number): number {
  const d = new Date(wallMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() + hour * HOUR_MS;
}

/** Where the clock starts on load: a URL hour holds still, a saved hour starts today, Auto is the real clock. */
export function initialAnchor(url: UrlScene, s: SceneSettings, wallMs: number): ClockAnchor {
  if (url.hour !== null) return { wallMs, sceneMs: todayAt(wallMs, url.hour), rate: 0 };
  if (s.time === 'auto') return { wallMs, sceneMs: wallMs, rate: rateOf(s.speed) };
  return { wallMs, sceneMs: todayAt(wallMs, s.time), rate: rateOf(s.speed) };
}

/** The clock after the settings change from `prev` to `next` at `wallMs`: a new hour is reached the short way; a new speed carries on from now. */
export function nextAnchor(a: ClockAnchor, prev: SceneSettings, next: SceneSettings, url: UrlScene, wallMs: number): ClockAnchor {
  if (url.hour !== null) return a;
  const rate = rateOf(next.speed);
  const now = sceneMsAt(a, wallMs);
  if (next.time === 'auto' && rate === 1) return { wallMs, sceneMs: wallMs, rate };
  if (next.time === 'auto' && prev.time !== 'auto') return { wallMs, sceneMs: wallMs, rate };
  if (next.time !== 'auto' && next.time !== prev.time) return { wallMs, sceneMs: now + shortestDelta(hourOfMs(now), next.time) * HOUR_MS, rate };
  return { wallMs, sceneMs: now, rate };
}

/** Smooth start and stop (cubic). */
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Start easing the shown hour from `shown` to `target`; null when the change is too small to see. */
export function easeToward(shown: number, target: number, wallMs: number): HourEase | null {
  const offset = shortestDelta(target, shown);
  return Math.abs(offset) < 1 / 60 ? null : { startMs: wallMs, offset };
}

/** The hour to show: the target, less what is left of an ease in progress. */
export function easedHour(target: number, ease: HourEase | null, wallMs: number): number {
  if (!ease) return target;
  const t = (wallMs - ease.startMs) / EASE_MS;
  if (t >= 1) return target;
  return wrapHour(target + ease.offset * (1 - easeInOut(Math.max(0, t))));
}

export function effectiveWeather(url: UrlScene, s: SceneSettings, auto: () => Weather): Weather {
  return url.weather ?? (s.weather === 'auto' ? auto() : s.weather);
}

export function effectiveMonth(url: UrlScene, s: SceneSettings, realMonth: number): number {
  return url.month ?? (s.season === 'auto' ? realMonth : SEASON_MONTH[s.season]);
}

export interface WetInput {
  readonly weather: Weather;
  /** The weather comes from the date (it then dries for an hour after date-based rain). */
  readonly auto: boolean;
  readonly rainedLastHour: boolean;
  /** Scene time the puddles left by rain switched off in the settings are dry at. */
  readonly dryUntil: number | null;
  readonly sceneMs: number;
}

/** Puddles: 1 in rain, 0.6 while drying for a scene hour after it, 0 when dry or under snow. */
export function wetnessAt(w: WetInput): number {
  if (w.weather === 'rain') return 1;
  if (w.weather === 'snow') return 0;
  if (w.auto) return w.rainedLastHour ? 0.6 : 0;
  return w.dryUntil !== null && w.sceneMs < w.dryUntil ? 0.6 : 0;
}

function parseTime(v: unknown): SceneSettings['time'] {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 24) return 'auto';
  return wrapHour(Math.round(v / SLIDER_STEP) * SLIDER_STEP);
}

const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | 'auto' => (options.includes(v as T) ? (v as T) : 'auto');

/** A saved copy, checked field by field: anything unknown or out of range falls back to Auto. */
export function parseScene(raw: string | null): SceneSettings {
  let doc: unknown;
  try {
    doc = raw === null ? null : JSON.parse(raw);
  } catch {
    return AUTO_SCENE;
  }
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) return AUTO_SCENE;
  const o = doc as Record<string, unknown>;
  const speed = SPEEDS.some((s) => s.id === o.speed) ? (o.speed as SpeedId) : 'real';
  const bubbles = CHAT_BUBBLES.includes(o.bubbles as ChatBubbles) ? (o.bubbles as ChatBubbles) : AUTO_SCENE.bubbles;
  return { time: parseTime(o.time), weather: oneOf(o.weather, WEATHERS), season: oneOf(o.season, SEASONS), speed, bubbles };
}
