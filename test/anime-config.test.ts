import { afterEach, describe, expect, it } from 'vitest';
import { artOf, validateCharacters } from '../src/core/sprite-pack';
import { withArt } from '../src/web/pack-picker';
import { animeOn, figureLift, setArt } from '../src/web/people/art';

describe('Classic or Anime in characters.json', () => {
  it('is anime when the file does not say, also for files saved before', () => {
    expect(artOf(null)).toBe('anime');
    expect(artOf(validateCharacters({ version: 1, pack: null }))).toBe('anime');
    expect(artOf(validateCharacters({ version: 1, pack: null, art: 'classic' }))).toBe('classic');
  });

  it('keeps the choice, next to a pack and a scale too', () => {
    expect(validateCharacters({ version: 1, pack: 'folk', scale: 2, art: 'classic' })).toEqual({ version: 1, pack: 'folk', scale: 2, art: 'classic' });
    expect(validateCharacters({ version: 1, pack: null, art: 'anime' })).toEqual({ version: 1, pack: null, art: 'anime' });
  });

  it('adds nothing to a file without it', () => {
    expect(validateCharacters({ version: 1, pack: 'folk' })).toEqual({ version: 1, pack: 'folk' });
  });

  it('refuses anything else', () => {
    for (const art of ['manga', '', 3, null, {}]) expect(validateCharacters({ version: 1, pack: null, art })).toBeNull();
  });
});

describe('which people are drawn', () => {
  afterEach(() => setArt('anime'));
  it('anime by default, classic when chosen, and a pack wins over both', () => {
    expect(animeOn(false)).toBe(true);
    expect(animeOn(true)).toBe(false);
    setArt('classic');
    expect(animeOn(false)).toBe(false);
  });
  it('classic keeps its own head height', () => {
    setArt('classic');
    expect(figureLift(30)).toBe(30);
    setArt('anime');
    expect(figureLift(30)).toBeGreaterThanOrEqual(30);
  });
});

describe('choosing in the Look panel', () => {
  it('Anime and Classic leave a pack; a pack remembers which people come back', () => {
    expect(withArt({ version: 1, pack: 'folk', scale: 2 }, { pack: null, art: 'classic' })).toEqual({ version: 1, pack: null, scale: 2, art: 'classic' });
    expect(withArt({ version: 1, pack: null, art: 'classic' }, { pack: 'folk' })).toEqual({ version: 1, pack: 'folk', art: 'classic' });
    expect(withArt(null, { pack: 'folk' })).toEqual({ version: 1, pack: 'folk' });
  });
});
