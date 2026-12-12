import { describe, expect, it } from 'vitest';
import { AGENT_TOPS, BOSS_LOOK, cuesFor, freeLeadHue, LEAD_HUES, lookFor, paletteOf, TEAM_HUES, teamHueOf, type Look } from '../src/web/people/look';

const sids = Array.from({ length: 4000 }, (_, i) => `session-${i * 7919}-${(i * 31) % 97}`);
const share = (looks: readonly Look[], test: (l: Look) => boolean): number => looks.filter(test).length / looks.length;

describe('lookFor: deterministic per session', () => {
  it('gives the same look for the same id and role, every time', () => {
    for (const sid of sids.slice(0, 50)) {
      expect(lookFor(sid)).toEqual(lookFor(sid));
      expect(lookFor(sid, { kind: 'lead' }).key).toBe(lookFor(sid, { kind: 'lead' }).key);
    }
  });
  it('gives different people different looks', () => {
    const keys = new Set(sids.slice(0, 500).map((s) => lookFor(s).key));
    expect(keys.size).toBeGreaterThan(480);
  });
  it('keeps traits independent: a role changes colours and cues, not build, hair or skin', () => {
    for (const sid of sids.slice(0, 100)) {
      const base = lookFor(sid);
      const hire = lookFor(sid, { kind: 'hire', type: 'Plan', team: TEAM_HUES.sky.top[0] });
      expect([hire.build, hire.hair, hire.skin, hire.outfit]).toEqual([base.build, base.hair, base.skin, base.outfit]);
    }
  });
});

describe('lookFor: exclusions', () => {
  const looks = sids.map((s) => lookFor(s));
  it('never puts a beard or a cap with a tudung, nor a cap on a bun', () => {
    for (const l of looks) {
      if (l.hair === 'tudung') expect(l.extras).not.toContain('beard');
      if (l.hair === 'tudung' || l.hair === 'bun') expect(l.extras).not.toContain('cap');
    }
  });
  it('never wears headphones and a cap together', () => {
    for (const l of looks) expect(l.extras.includes('headphones') && l.extras.includes('cap')).toBe(false);
  });
  it('uses a scarf colour (not a hair colour) for the tudung', () => {
    const tudung = looks.find((l) => l.hair === 'tudung')!;
    expect(['#3a2f3a', '#4a2f27', '#7a4a2c', '#b0532f', '#e8c36a', '#d8d2ca']).not.toContain(tudung.hairColour[0]);
  });
});

describe('lookFor: distribution sanity (section 8 weights)', () => {
  const looks = sids.map((s) => lookFor(s));
  const near = (got: number, want: number, tol = 0.03): void => expect(Math.abs(got - want)).toBeLessThan(tol);
  it('tudung about 12 %', () => near(share(looks, (l) => l.hair === 'tudung'), 0.12));
  it('builds about 35 / 45 / 20 (no tall variant for chibis)', () => {
    near(share(looks, (l) => l.build === 'slim'), 0.35);
    near(share(looks, (l) => l.build === 'average'), 0.45);
    near(share(looks, (l) => l.build === 'broad'), 0.2);
    expect(looks.every((l) => !('tall' in l))).toBe(true);
  });
  it('glasses about 28 %, beards about 18 % of the non-tudung', () => {
    near(share(looks, (l) => l.extras.includes('glasses')), 0.28);
    near(share(looks.filter((l) => l.hair !== 'tudung'), (l) => l.extras.includes('beard')), 0.18);
  });
  it('blazers are rare (about 8 %) and every outfit shows up', () => {
    near(share(looks, (l) => l.outfit === 'blazer'), 0.08);
    expect(new Set(looks.map((l) => l.outfit)).size).toBe(6);
    expect(new Set(looks.map((l) => l.hair)).size).toBe(10);
  });
});

describe('role looks', () => {
  it('boss: walnut blazer, white shirt, mustard tie, silver short hair', () => {
    const boss = lookFor('anything', { kind: 'boss' });
    expect(boss).toBe(BOSS_LOOK);
    expect(boss).toMatchObject({ outfit: 'blazer', hair: 'short', accent: '#f0b43c', outer: ['#8c5638', '#5e3824'] });
    expect(boss.extras).toEqual(['tie']);
  });
  it('lead: lanyard, top in a team hue, accent and strap from that hue', () => {
    for (const sid of sids.slice(0, 200)) {
      const lead = lookFor(sid, { kind: 'lead' });
      expect(lead.extras).toContain('lanyard');
      expect(lead.team).not.toBeNull();
      const hue = TEAM_HUES[lead.team!];
      expect(lead.top).toEqual(hue.top);
      expect([lead.accent, lead.strap]).toEqual([hue.accent, hue.strap]);
      expect(lead.extras).not.toContain('tie');
    }
  });
  it('hire: its own colour (never the team colour), the team on the lanyard, and the team follows the lead shirt', () => {
    for (const sid of sids.slice(0, 200)) {
      const lead = lookFor(sid, { kind: 'lead' });
      const shirt = paletteOf(lead).shirt;
      const hire = lookFor(`${sid}-hire`, { kind: 'hire', type: 'general-purpose', team: shirt });
      expect(hire.team).toBe(lead.team);
      expect(AGENT_TOPS).toContainEqual(hire.top);
      expect(hire.top[0]).not.toBe(shirt);
      expect(hire.strap).toBe(TEAM_HUES[lead.team!].strap);
      expect(hire.extras).toContain('lanyard');
      expect(paletteOf(hire, shirt).shirt).toBe(hire.top[0]);
    }
  });
  it('a team of hires wears several colours, not one', () => {
    const team = TEAM_HUES.sky.top[0];
    const tops = new Set(Array.from({ length: 14 }, (_, i) => lookFor(`hire-${i}`, { kind: 'hire', type: 'general-purpose', team }).top[0]));
    expect(tops.size).toBeGreaterThanOrEqual(6);
  });
  it('gives each lead in the room its own hue while hues last', () => {
    const own = lookFor('lead-x', { kind: 'lead' }).team!;
    expect(freeLeadHue('lead-x', [])).toBe(own);
    const second = freeLeadHue('lead-x', [own]);
    expect(second).not.toBe(own);
    expect(LEAD_HUES).toContain(second);
    expect(freeLeadHue('lead-x', [...LEAD_HUES])).not.toMatch(/^(coral|teal|sky|pink)$/);
  });
  it('leads default to hues away from the reserved status colours', () => {
    const teams = new Set(sids.slice(0, 300).map((s) => lookFor(s, { kind: 'lead' }).team));
    expect([...teams].sort()).toEqual([...LEAD_HUES].sort());
  });
  it('type cues: Explore cap, Plan pencil, reviewers glasses + pen, general-purpose none', () => {
    expect(cuesFor('Explore')).toEqual(['cap']);
    expect(cuesFor('Plan')).toEqual(['pencil']);
    expect(cuesFor('code-reviewer')).toEqual(['glasses', 'pen']);
    expect(cuesFor('security-reviewer')).toEqual(['glasses', 'pen']);
    expect(cuesFor('general-purpose')).toEqual([]);
    expect(cuesFor('')).toEqual([]);
  });
  it('hires carry their cue and no random cap that would read as Explore', () => {
    const team = TEAM_HUES.leaf.top[0];
    for (const sid of sids.slice(0, 400)) {
      const gp = lookFor(sid, { kind: 'hire', type: 'general-purpose', team });
      expect(gp.extras).not.toContain('cap');
      expect(gp.extras).not.toContain('pen');
      const rev = lookFor(sid, { kind: 'hire', type: 'code-reviewer', team });
      expect(rev.extras).toEqual(expect.arrayContaining(['glasses', 'pen', 'lanyard']));
      expect(lookFor(sid, { kind: 'hire', type: 'Plan', team }).extras).toContain('pencil');
      const ex = lookFor(sid, { kind: 'hire', type: 'Explore', team });
      if (ex.hair === 'tudung' || ex.hair === 'bun') expect(ex.extras).not.toContain('cap');
      else expect(ex.extras).toContain('cap');
      expect(ex.extras.includes('cap') && ex.extras.includes('headphones')).toBe(false);
    }
  });
  it('maps any shirt colour to the nearest team hue', () => {
    expect(teamHueOf(TEAM_HUES.coral.top[0])).toBe('coral');
    expect(teamHueOf('#5fa9ef')).toBe('sky');
    expect(teamHueOf('not a colour')).toBeTypeOf('string');
  });
});
