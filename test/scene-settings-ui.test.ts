import { describe, expect, it } from 'vitest';
import { choiceOf, GROUPS, pick } from '../src/web/scene-settings-ui';
import { AUTO_SCENE, TIME_PRESETS } from '../src/web/scene-time';

describe('Scene popover', () => {
  it('offers Auto first in every group, then the approved choices', () => {
    expect(GROUPS.time.map((c) => c.label)).toEqual(['Auto', 'Dawn', 'Day', 'Dusk', 'Night']);
    expect(GROUPS.weather.map((c) => c.label)).toEqual(['Auto', 'Clear', 'Cloudy', 'Rain', 'Snow']);
    expect(GROUPS.season.map((c) => c.label)).toEqual(['Auto', 'Spring', 'Summer', 'Autumn', 'Winter']);
  });

  it('turns a picked preset into settings and back', () => {
    expect(pick('time', 'dusk')).toEqual({ time: TIME_PRESETS.dusk });
    expect(pick('time', 'auto')).toEqual({ time: 'auto' });
    expect(pick('weather', 'snow')).toEqual({ weather: 'snow' });
    expect(choiceOf({ ...AUTO_SCENE, ...pick('time', 'dusk') }, 'time')).toBe('dusk');
    expect(choiceOf({ ...AUTO_SCENE, ...pick('season', 'autumn') }, 'season')).toBe('autumn');
  });

  it('offers the chat-bubble modes, Always first, and maps them both ways', () => {
    expect(GROUPS.bubbles.map((c) => c.label)).toEqual(['Always', 'Auto', 'Important only']);
    expect(pick('bubbles', 'important')).toEqual({ bubbles: 'important' });
    expect(choiceOf({ ...AUTO_SCENE, bubbles: 'auto' }, 'bubbles')).toBe('auto');
    expect(choiceOf(AUTO_SCENE, 'bubbles')).toBe('always');
  });

  it('checks no preset for an hour set on the slider', () => {
    expect(choiceOf({ ...AUTO_SCENE, time: 9.75 }, 'time')).toBe('');
    expect(choiceOf(AUTO_SCENE, 'time')).toBe('auto');
  });

  it('checks the value the page address holds, not Auto, in a group the URL overrides', () => {
    const url = { hour: TIME_PRESETS.night, weather: 'rain', month: 9, weekday: null } as const;
    expect(choiceOf(AUTO_SCENE, 'time', url)).toBe('night');
    expect(choiceOf(AUTO_SCENE, 'weather', url)).toBe('rain');
    expect(choiceOf(AUTO_SCENE, 'season', url)).toBe('autumn');
    expect(choiceOf(AUTO_SCENE, 'time', { ...url, hour: 21 })).toBe('');
    expect(choiceOf({ ...AUTO_SCENE, weather: 'snow' }, 'weather', { ...url, weather: null })).toBe('snow');
  });
});
