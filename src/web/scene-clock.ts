import { forcedHour, forcedMonth, forcedWeather, forcedWeekday } from './preview';
import {
  AUTO_SCENE,
  easedHour,
  easeToward,
  effectiveMonth,
  effectiveWeather,
  hourOfMs,
  initialAnchor,
  nextAnchor,
  parseScene,
  sceneMsAt,
  wetnessAt,
  type ClockAnchor,
  type HourEase,
  type SceneSettings,
  type UrlScene,
} from './scene-time';
import { weatherFor, type Weather } from './weather-roll';

/**
 * The scene clock: the one place the office reads the time of day, the weather, the season and
 * the weekday from. The URL (`?hour=`, `?weather=`, `?month=`, `?day=`) wins, then the Scene
 * settings (saved as `bullpen.scene`), then Auto (the real clock and the date). A jump in the hour
 * eases over 1.5 s; a faster speed runs the clock on from the current scene time.
 */

export const SCENE_KEY = 'bullpen.scene';
const HOUR_MS = 3_600_000;

const URL_SCENE: UrlScene = (() => {
  const search = typeof location === 'undefined' ? '' : location.search;
  return { hour: forcedHour(search), weather: forcedWeather(search), month: forcedMonth(search), weekday: forcedWeekday(search) };
})();

function loadSettings(): SceneSettings {
  try {
    return typeof localStorage === 'undefined' ? AUTO_SCENE : parseScene(localStorage.getItem(SCENE_KEY));
  } catch {
    return AUTO_SCENE;
  }
}

let settings = loadSettings();
let anchor: ClockAnchor = initialAnchor(URL_SCENE, settings, Date.now());
let ease: HourEase | null = null;
/** Scene time the puddles from rain switched off in the settings have dried by. */
let dryUntil: number | null = null;
const listeners = new Set<() => void>();

export const sceneNowMs = (): number => sceneMsAt(anchor, Date.now());
/** The scene's date and time (the hour is the target, not the eased one). */
export const sceneDate = (): Date => new Date(sceneNowMs());
/** The hour the scene shows (0..24), eased through a jump. */
export const sceneHour = (): number => easedHour(hourOfMs(sceneNowMs()), ease, Date.now());
export const sceneWeather = (): Weather => effectiveWeather(URL_SCENE, settings, () => weatherFor(sceneDate()));
/** The month the scene shows, 0-based like Date.getMonth(). */
export const sceneMonth = (): number => effectiveMonth(URL_SCENE, settings, sceneDate().getMonth());
/** 0 = Sunday ... 6 = Saturday. */
export const sceneWeekday = (): number => URL_SCENE.weekday ?? sceneDate().getDay();
export const isSceneWorkday = (): boolean => sceneWeekday() > 0 && sceneWeekday() < 6;
/** A key that changes once per scene day (lunch once a day, the street's daily tally). */
export const sceneDayKey = (): string => sceneDate().toDateString();

/** Puddles: 1 raining, 0.6 drying for a scene hour after, 0 dry. */
export function sceneWetness(): number {
  const sceneMs = sceneNowMs();
  const auto = URL_SCENE.weather === null && settings.weather === 'auto';
  const rainedLastHour = auto && weatherFor(new Date(sceneMs - HOUR_MS)) === 'rain';
  return wetnessAt({ weather: sceneWeather(), auto, rainedLastHour, dryUntil, sceneMs });
}

export const sceneSettings = (): SceneSettings => settings;
/** What the page address (`?hour=`, `?weather=`, `?month=`, `?day=`) holds. */
export const urlScene = (): UrlScene => URL_SCENE;
/** Which settings the URL holds (the panel shows those as locked). */
export const urlLocks = (): { readonly time: boolean; readonly weather: boolean; readonly season: boolean } => ({
  time: URL_SCENE.hour !== null,
  weather: URL_SCENE.weather !== null,
  season: URL_SCENE.month !== null,
});

export function onSceneChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function save(next: SceneSettings): void {
  try {
    localStorage.setItem(SCENE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be off (private windows, some webviews): the settings still apply for this visit.
  }
}

/** Apply new settings now: ease the hour, start puddles drying if the rain was switched off, save, tell the panel. */
export function setSceneSettings(patch: Partial<SceneSettings>): void {
  const next: SceneSettings = { ...settings, ...patch };
  const wall = Date.now();
  const shown = sceneHour();
  const wasRain = sceneWeather() === 'rain';
  anchor = nextAnchor(anchor, settings, next, URL_SCENE, wall);
  settings = next;
  ease = easeToward(shown, hourOfMs(sceneNowMs()), wall);
  if (wasRain && sceneWeather() !== 'rain') dryUntil = sceneNowMs() + HOUR_MS;
  else if (sceneWeather() === 'rain' || sceneWeather() === 'snow') dryUntil = null;
  save(next);
  listeners.forEach((fn) => fn());
}

export const resetScene = (): void => setSceneSettings(AUTO_SCENE);
