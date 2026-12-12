import { describe, expect, it } from 'vitest';
import { HAIRS, lookFor, SCARVES, SKINS, TEAM_HUES, BOTTOMS, OUTERS, SHOES, withChoice } from '../src/web/people/look';

const SID = 'lead-session-1';

describe('a chosen look for a project', () => {
  it('changes nothing without a choice', () => {
    const base = lookFor(SID, { kind: 'lead' });
    expect(withChoice(base, undefined)).toBe(base);
    expect(withChoice(base, {})).toEqual(base);
  });

  it('applies every chosen trait and colour', () => {
    const look = withChoice(lookFor(SID, { kind: 'lead' }), {
      build: 'broad', outfit: 'hoodie', hair: 'curly', hairColour: 4, skin: 5, team: 'sky', bottom: 'khaki', outer: 'olive', shoe: 2, extras: ['glasses', 'headphones'],
    });
    expect(look).toMatchObject({ build: 'broad', outfit: 'hoodie', hair: 'curly', hairColour: HAIRS[4], skin: SKINS[5], bottom: BOTTOMS.khaki, outer: OUTERS.olive, shoe: SHOES[2] });
    expect(look.top).toEqual(TEAM_HUES.sky.top);
    expect(look.team).toBe('sky');
    expect(look.accent).toBe(TEAM_HUES.sky.accent);
    expect([...look.extras].sort()).toEqual(['glasses', 'headphones', 'lanyard']);
  });

  it('uses scarf colours with a tudung and never puts a cap or beard on it', () => {
    const look = withChoice(lookFor(SID, { kind: 'lead' }), { hair: 'tudung', hairColour: 1, extras: ['cap', 'beard', 'glasses'] });
    expect(look.hairColour).toEqual(SCARVES[1]);
    expect(look.extras).not.toContain('cap');
    expect(look.extras).not.toContain('beard');
    expect(look.extras).toContain('glasses');
  });

  it('keeps the key in step, so the renderer caches the new pixels', () => {
    const base = lookFor(SID, { kind: 'lead' });
    const changed = withChoice(base, { hair: base.hair === 'bob' ? 'curly' : 'bob' });
    expect(changed.key).not.toBe(base.key);
  });

  it('clamps a colour index that no longer fits the chosen hair', () => {
    const look = withChoice(lookFor(SID, { kind: 'lead' }), { hair: 'tudung', hairColour: 7 });
    expect(SCARVES).toContainEqual(look.hairColour);
  });
});
