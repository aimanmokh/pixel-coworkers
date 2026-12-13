import { describe, expect, it } from 'vitest';
import {
  AUTO_SCENE,
  EASE_MS,
  SEASON_MONTH,
  SPEEDS,
  TIME_PRESETS,
  easeToward,
  easedHour,
  effectiveMonth,
  effectiveWeather,
  hhmm,
  hourOfMs,
  initialAnchor,
  nextAnchor,
  parseScene,
  presetAt,
  rateOf,
  sceneMsAt,
  shortestDelta,
  wetnessAt,
  wrapHour,
  type SceneSettings,
  type UrlScene,
} from '../src/web/scene-time';

const H = 3_600_000;
/** 2026-03-10 (a Tuesday) at `h` local time. */
const at = (h: number, day = 10): number => new Date(2026, 2, day).getTime() + h * H;
const NO_URL: UrlScene = { hour: null, weather: null, month: null, weekday: null };
const scene = (patch: Partial<SceneSettings>): SceneSettings => ({ ...AUTO_SCENE, ...patch });

describe('hour maths', () => {
  it('wraps any hour into 0..24', () => {
    expect(wrapHour(25.5)).toBe(1.5);
    expect(wrapHour(-1)).toBe(23);
    expect(wrapHour(24)).toBe(0);
  });

  it('takes the short way round the clock', () => {
    expect(shortestDelta(13, 22)).toBe(9);
    expect(shortestDelta(22, 7)).toBe(9);
    expect(shortestDelta(7, 22)).toBe(-9);
    expect(shortestDelta(23.5, 0.5)).toBe(1);
  });

  it('reads the local hour of a timestamp with minutes as a fraction', () => {
    expect(hourOfMs(at(13.25))).toBeCloseTo(13.25, 6);
  });

  it('formats the hour as HH:MM', () => {
    expect(hhmm(0)).toBe('00:00');
    expect(hhmm(13.25)).toBe('13:15');
    expect(hhmm(23.999)).toBe('23:59');
    expect(hhmm(24)).toBe('00:00');
  });
});

describe('presets and speeds', () => {
  it('maps each time preset into its part of the day', () => {
    expect(TIME_PRESETS.dawn).toBeGreaterThanOrEqual(6.5);
    expect(TIME_PRESETS.dawn).toBeLessThan(8.25);
    expect(TIME_PRESETS.day).toBeGreaterThan(10);
    expect(TIME_PRESETS.day).toBeLessThan(16);
    expect(TIME_PRESETS.dusk).toBeGreaterThan(16.75);
    expect(TIME_PRESETS.dusk).toBeLessThan(19.25);
    expect(TIME_PRESETS.night >= 19.25 || TIME_PRESETS.night < 6.5).toBe(true);
  });

  it('names the preset an hour sits on', () => {
    expect(presetAt(TIME_PRESETS.dusk)).toBe('dusk');
    expect(presetAt(9.75)).toBeNull();
  });

  it('maps each season to a month the season rules agree with', () => {
    expect(SEASON_MONTH).toEqual({ spring: 3, summer: 6, autumn: 9, winter: 0 });
  });

  it('runs a scene day in the advertised number of minutes', () => {
    const minutesPerDay = (id: (typeof SPEEDS)[number]['id']): number => (24 * 60) / rateOf(id);
    expect(rateOf('real')).toBe(1);
    expect(minutesPerDay('day24')).toBe(24);
    expect(minutesPerDay('day12')).toBe(12);
    expect(minutesPerDay('day6')).toBe(6);
    expect(minutesPerDay('day2')).toBe(2);
  });
});

describe('the scene clock', () => {
  it('follows the real clock on Auto', () => {
    const a = initialAnchor(NO_URL, AUTO_SCENE, at(9));
    expect(sceneMsAt(a, at(9.5))).toBe(at(9.5));
  });

  it('starts a chosen hour today and runs it at the chosen speed', () => {
    const a = initialAnchor(NO_URL, scene({ time: 21, speed: 'day2' }), at(9));
    expect(hourOfMs(sceneMsAt(a, at(9)))).toBeCloseTo(21, 6);
    // 1 day = 2 min: one real minute is twelve scene hours.
    expect(hourOfMs(sceneMsAt(a, at(9) + 60_000))).toBeCloseTo(9, 6);
  });

  it('wraps past midnight into the next scene day', () => {
    const a = initialAnchor(NO_URL, scene({ time: 23, speed: 'day24' }), at(9));
    const later = sceneMsAt(a, at(9) + 2 * 60_000); // two real minutes = two scene hours
    expect(hourOfMs(later)).toBeCloseTo(1, 6);
    expect(new Date(later).getDate()).toBe(11);
  });

  it('holds a ?hour= from the URL still, whatever the saved settings say', () => {
    const a = initialAnchor({ ...NO_URL, hour: 6 }, scene({ time: 21, speed: 'day2' }), at(9));
    expect(hourOfMs(sceneMsAt(a, at(9) + 60 * 60_000))).toBeCloseTo(6, 6);
  });

  it('jumps to a preset the short way and keeps running from there', () => {
    const a = initialAnchor(NO_URL, AUTO_SCENE, at(23));
    const b = nextAnchor(a, AUTO_SCENE, scene({ time: 1 }), NO_URL, at(23));
    expect(sceneMsAt(b, at(23))).toBe(at(25));
  });

  it('speeds up from the current scene time without a jump', () => {
    const a = initialAnchor(NO_URL, scene({ time: 18 }), at(9));
    const b = nextAnchor(a, scene({ time: 18 }), scene({ time: 18, speed: 'day12' }), NO_URL, at(9) + 30 * 60_000);
    expect(hourOfMs(sceneMsAt(b, at(9) + 30 * 60_000))).toBeCloseTo(18.5, 6);
    expect(hourOfMs(sceneMsAt(b, at(9) + 31 * 60_000))).toBeCloseTo(20.5, 6);
  });

  it('goes back to the real clock when Auto runs in real time again', () => {
    const fast = scene({ speed: 'day6' });
    const a = initialAnchor(NO_URL, fast, at(9));
    const b = nextAnchor(a, fast, AUTO_SCENE, NO_URL, at(9) + 60_000);
    expect(sceneMsAt(b, at(10))).toBe(at(10));
  });

  it('ignores time changes while the URL holds the hour', () => {
    const url = { ...NO_URL, hour: 6 };
    const a = initialAnchor(url, AUTO_SCENE, at(9));
    expect(nextAnchor(a, AUTO_SCENE, scene({ time: 22, speed: 'day2' }), url, at(9))).toBe(a);
  });
});

describe('easing a jump', () => {
  it('slides the shown hour from where it was to the new hour over the ease', () => {
    const e = easeToward(13, 22, 1000);
    expect(e).not.toBeNull();
    expect(easedHour(22, e, 1000)).toBeCloseTo(13, 6);
    const mid = easedHour(22, e, 1000 + EASE_MS / 2);
    expect(mid).toBeGreaterThan(13);
    expect(mid).toBeLessThan(22);
    expect(easedHour(22, e, 1000 + EASE_MS)).toBe(22);
  });

  it('eases through midnight the short way, never outside 0..24', () => {
    const e = easeToward(22, 7, 0);
    for (let t = 0; t <= EASE_MS; t += 100) {
      const h = easedHour(7, e, t);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(24);
      expect(h >= 22 || h <= 7).toBe(true);
    }
  });

  it('needs no ease when the hour barely moves', () => {
    expect(easeToward(12, 12.001, 0)).toBeNull();
  });
});

describe('precedence: URL, then saved, then Auto', () => {
  const roll = (): 'cloudy' => 'cloudy';
  it('picks the weather', () => {
    expect(effectiveWeather({ ...NO_URL, weather: 'snow' }, scene({ weather: 'rain' }), roll)).toBe('snow');
    expect(effectiveWeather(NO_URL, scene({ weather: 'rain' }), roll)).toBe('rain');
    expect(effectiveWeather(NO_URL, AUTO_SCENE, roll)).toBe('cloudy');
  });

  it('picks the month', () => {
    expect(effectiveMonth({ ...NO_URL, month: 4 }, scene({ season: 'winter' }), 7)).toBe(4);
    expect(effectiveMonth(NO_URL, scene({ season: 'autumn' }), 7)).toBe(9);
    expect(effectiveMonth(NO_URL, AUTO_SCENE, 7)).toBe(7);
  });
});

describe('puddles', () => {
  it('is wet in rain and dry in snow', () => {
    expect(wetnessAt({ weather: 'rain', auto: false, rainedLastHour: false, dryUntil: null, sceneMs: 0 })).toBe(1);
    expect(wetnessAt({ weather: 'snow', auto: false, rainedLastHour: false, dryUntil: 10, sceneMs: 0 })).toBe(0);
  });

  it('dries for a scene hour after the rain is switched off, then is dry', () => {
    const base = { weather: 'clear' as const, auto: false, rainedLastHour: false, dryUntil: 2 * H, sceneMs: H };
    expect(wetnessAt(base)).toBe(0.6);
    expect(wetnessAt({ ...base, sceneMs: 2 * H })).toBe(0);
    expect(wetnessAt({ ...base, dryUntil: null })).toBe(0);
  });

  it('on Auto dries for an hour after the date-based rain', () => {
    expect(wetnessAt({ weather: 'cloudy', auto: true, rainedLastHour: true, dryUntil: null, sceneMs: 0 })).toBe(0.6);
    expect(wetnessAt({ weather: 'cloudy', auto: true, rainedLastHour: false, dryUntil: null, sceneMs: 0 })).toBe(0);
  });
});

describe('saved settings', () => {
  it('round-trips what it saves', () => {
    const s = scene({ time: 18.5, weather: 'snow', season: 'winter', speed: 'day6', bubbles: 'important' });
    expect(parseScene(JSON.stringify(s))).toEqual(s);
  });

  it('falls back to Auto field by field on bad values', () => {
    expect(parseScene(null)).toEqual(AUTO_SCENE);
    expect(parseScene('not json')).toEqual(AUTO_SCENE);
    expect(parseScene('[1,2]')).toEqual(AUTO_SCENE);
    expect(parseScene(JSON.stringify({ time: 99, weather: 'hail', season: 'monsoon', speed: 'warp' }))).toEqual(AUTO_SCENE);
    expect(parseScene(JSON.stringify({ time: 'noon', weather: 'rain' }))).toEqual(scene({ weather: 'rain' }));
    expect(parseScene(JSON.stringify({ time: 24 }))).toEqual(scene({ time: 0 }));
    expect(parseScene(JSON.stringify({ time: -0.5 })).time).toBe('auto');
  });

  it('keeps a saved chat-bubble mode, and falls back to Always (the default) on a bad or missing one', () => {
    expect(AUTO_SCENE.bubbles).toBe('always');
    expect(parseScene(JSON.stringify({ bubbles: 'important' })).bubbles).toBe('important');
    expect(parseScene(JSON.stringify({ bubbles: 'auto' })).bubbles).toBe('auto');
    expect(parseScene(JSON.stringify({ bubbles: 'shout' })).bubbles).toBe('always');
    expect(parseScene(JSON.stringify({ bubbles: 3 })).bubbles).toBe('always');
    expect(parseScene(JSON.stringify({ time: 9 })).bubbles).toBe('always');
  });

  it('snaps a saved hour to the slider steps', () => {
    expect(parseScene(JSON.stringify({ time: 13.3 })).time).toBe(13.25);
  });
});
