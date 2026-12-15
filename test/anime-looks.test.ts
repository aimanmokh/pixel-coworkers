import { describe, expect, it } from 'vitest';
import { HAIR_IDS, hairStyle, suits } from '../src/web/anime/hair/registry';
import { animeLookFor } from '../src/web/anime/looks';
import { renderAnime } from '../src/web/anime/person';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { ANIME_STILL, ANIME_W, type AnimeLook, type AnimePose, type AnimeState } from '../src/web/anime/types';
import { BOSS_LOOK, lookFor, TEAM_HUES, type Look } from '../src/web/people/look';

const HELD: readonly AnimePose[] = [
  'phone', 'sit-phone', 'drink', 'sit-drink', 'eat', 'read', 'sit-read', 'carry', 'hold-paper', 'point', 'write-board', 'give', 'stretch',
  'facepalm', 'sit-facepalm', 'think-chin', 'sit-think', 'pingpong', 'pet',
];

/** How many separate groups of touching pixels there are, corners included. */
function pieces(data: Uint32Array): number {
  const seen = new Set<number>();
  let count = 0;
  for (let start = 0; start < data.length; start++) {
    if (data[start] === 0 || seen.has(start)) continue;
    count++;
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const i = queue.pop()!;
      for (const step of [-1, 1, -ANIME_W, ANIME_W, -ANIME_W - 1, -ANIME_W + 1, ANIME_W - 1, ANIME_W + 1]) {
        const next = i + step;
        if (!data[next] || seen.has(next) || Math.abs((next % ANIME_W) - (i % ANIME_W)) > 1) continue;
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return count;
}

const ids = Array.from({ length: 400 }, (_, i) => `session-${i}`);
const people = ids.map((id) => lookFor(id));
const men = people.map((l) => animeLookFor(l, 'm'));
const women = people.map((l) => animeLookFor(l, 'f'));
const hire = (type: string): Look => lookFor('hire-3', { kind: 'hire', type, team: '#3fb8a5' });

describe('anime looks', () => {
  it('gives the same person every time', () => {
    expect(animeLookFor(lookFor('a'), 'f')).toEqual(animeLookFor(lookFor('a'), 'f'));
    expect(animeLookFor(lookFor('a'), 'f').key).not.toBe(animeLookFor(lookFor('a'), 'm').key);
  });

  it('never gives a man a scarf, skirt or bow, nor a woman a beard', () => {
    for (const m of men) {
      expect(suits(m.hair, 'm')).toBe(true);
      expect(m.legs).toBe('trousers');
      expect(m.extras).not.toContain('bow');
    }
    for (const w of women) {
      expect(suits(w.hair, 'f')).toBe(true);
      expect(w.extras).not.toContain('beard');
    }
  });

  it('keeps a tudung a tudung, with long sleeves and no cap or short skirt', () => {
    people.forEach((l, i) => {
      const w = women[i]!;
      expect(hairStyle(w.hair).scarf === true).toBe(l.hair === 'tudung');
      if (l.hair !== 'tudung') return;
      expect(w.longSleeves).toBe(true);
      expect(w.legs).not.toBe('skirt');
      expect(w.extras).not.toContain('cap');
    });
  });

  it('keeps the team colour as the main colour of the top', () => {
    const lead = lookFor('lead-1', { kind: 'lead' });
    expect(`#${animeLookFor(lead, 'm').top[1]}`).toBe(TEAM_HUES[lead.team!].top[0]);
    expect(`#${animeLookFor(hire('Explore'), 'f').strap}`).toBe(hire('Explore').strap);
  });

  it('keeps the role cues', () => {
    expect(animeLookFor(hire('Plan'), 'f').tool).toBe('pencil');
    expect(animeLookFor(hire('code-reviewer'), 'm')).toMatchObject({ tool: 'pen' });
    expect(animeLookFor(hire('code-reviewer'), 'm').extras).toEqual(expect.arrayContaining(['glasses', 'lanyard']));
  });

  it('keeps the boss recognisable', () => {
    const boss = animeLookFor(BOSS_LOOK, 'm');
    expect(boss).toMatchObject({ hair: 'messy', top: expect.arrayContaining(['8c5638']), accent: 'f0b43c', longSleeves: true });
    expect(boss.extras).toContain('tie');
    expect(boss.hairColours[1]).toBe('d3cdc5');
  });

  it('uses every style and makes a varied office', () => {
    expect(new Set([...men, ...women].map((l) => l.hair))).toEqual(new Set(HAIR_IDS));
    const shape = (l: (typeof men)[number]): string => [l.hair, l.hairColours[1], l.top[1], l.legs, l.seed].join();
    expect(new Set([...men, ...women].map(shape)).size).toBeGreaterThan(600);
  });
});

describe('what people wear and hold', () => {
  const turns = Array.from({ length: 24 }, (_, i) => i * 15);
  const frame = (over: Partial<AnimeLook>, state: Partial<AnimeState>): string => renderAnime({ ...ANIME_PRESETS[0]!, ...over }, { ...ANIME_STILL, ...state }).data.join();

  it.each(['glasses', 'beard'] as const)('%s show on a face and not from behind', (extra) => {
    for (const body of [0, 45, 90, 270, 315]) expect(frame({ extras: [extra] }, { body })).not.toBe(frame({ extras: [] }, { body }));
    expect(frame({ extras: [extra] }, { body: 180 })).toBe(frame({ extras: [] }, { body: 180 }));
  });

  it.each(['cap', 'headphones'] as const)('%s show from every angle', (extra) => {
    for (const body of turns) expect(frame({ extras: [extra] }, { body })).not.toBe(frame({ extras: [] }, { body }));
  });

  it.each(HELD)('%s differs from standing at every angle', (pose) => {
    const rest = pose.startsWith('sit-') ? 'sit' : 'stand';
    for (const look of ANIME_PRESETS) for (const body of turns) expect(frame(look, { body, pose })).not.toBe(frame(look, { body, pose: rest }));
  });

  it.each(HELD)('%s leaves nothing floating', (pose) => {
    const loose = ANIME_PRESETS.flatMap((look, i) => turns.flatMap((body) => [0, 1, 2, 3].filter((tick) => pieces(renderAnime(look, { ...ANIME_STILL, body, pose, tick }).data) > 1).map((tick) => [i, body, tick].join())));
    expect(loose).toEqual([]);
  });

  it('moves the mouth while a mood is shown', () => {
    for (const body of [0, 45, 90]) expect(frame({}, { body, mood: 'happy', mouth: 'open' })).not.toBe(frame({}, { body, mood: 'happy' }));
  });
});
