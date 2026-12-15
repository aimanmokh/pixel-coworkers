import { describe, expect, it } from 'vitest';
import { PACK_ANIM_IDS } from '../src/core/sprite-pack';
import type { Activity } from '../src/web/people/poses';
import type { Arms, Pose } from '../src/web/person';
import { chatEvent, effectEvent, REACTIONS, Reactions, steadyMood, type AnimeEvent, type MoodFacts } from '../src/web/anime-life/moods';
import { ANIME_POSES, animePose } from '../src/web/anime-life/poses';
import { Watcher, type Watched } from '../src/web/anime-life/watcher';

const CALM: MoodFacts = { sid: 's', asleep: false, waiting: false, failStreak: 0, act: null, petting: false, idleMs: 0, face: 'neutral' };
const seen = (f: Partial<MoodFacts>): Set<string | null> => new Set(Array.from({ length: 400 }, (_, i) => steadyMood({ ...CALM, ...f }, i * 100)));

describe('steady moods', () => {
  it('come from what the person is doing', () => {
    expect(seen({})).toEqual(new Set([null]));
    expect(seen({ asleep: true })).toEqual(new Set(['sleep']));
    expect(seen({ petting: true })).toEqual(new Set(['love']));
    expect(seen({ act: 'think' })).toContain('think');
    expect(seen({ act: 'plan' })).toContain('think');
    expect(seen({ idleMs: 100_000 })).toEqual(new Set(['sleepy', null]));
    expect(seen({ act: 'type', idleMs: 100_000 })).toEqual(new Set([null]));
  });

  it('someone waiting for you never looks pleased, angry or asleep', () => {
    expect(seen({ waiting: true, petting: true, asleep: true, act: 'think', face: 'happy' })).toEqual(new Set(['worried', null]));
  });
});

describe('one gesture per event', () => {
  it('passing nods happily, failing shakes worried, failing again and again is a sigh or anger', () => {
    expect(REACTIONS.done).toMatchObject({ gesture: 'nod', mood: 'happy' });
    expect(REACTIONS.failed).toMatchObject({ gesture: 'shake', mood: 'worried' });
    expect(REACTIONS.stuck.mood).toBe('angry');
    expect(REACTIONS['needs-you'].mood).toBe('surprised');
    expect(REACTIONS.told.gesture).toBe('listen');
    expect(REACTIONS.asked).toMatchObject({ gesture: 'tilt', mood: 'huh' });
    expect(effectEvent('fail', 1)).toBe('failed');
    expect(effectEvent('error', 3)).toBe('stuck');
    expect(effectEvent('pass', 0)).toBe('passed');
    expect(effectEvent('sweat', 4)).toBeNull();
  });

  it('plays once and ends', () => {
    const r = new Reactions();
    r.play('failed', 1000);
    expect(r.mood(1100)).toBe('worried');
    expect(r.gesture(1400, false)).not.toBeNull();
    expect(r.gesture(9000, false)).toBeNull();
    expect(r.mood(9000)).toBeNull();
  });

  it('does not start over while the same thing keeps happening', () => {
    const r = new Reactions();
    const moving = (t: number): boolean => r.gesture(t, false) !== null;
    let runs = 0;
    let was = false;
    for (let t = 0; t < 4000; t += 50) {
      r.play('failed', t);
      if (moving(t) && !was) runs += 1;
      was = moving(t);
    }
    expect(runs).toBe(1);
  });

  it('something that matters more cuts in, something that matters less waits', () => {
    const r = new Reactions();
    r.play('passed', 0);
    r.play('needs-you', 100);
    expect(r.mood(200)).toBe('surprised');
    r.play('greeted', 300);
    expect(r.mood(400)).toBe('surprised');
  });

  it('with reduced motion the mood stays and the head keeps still', () => {
    const r = new Reactions();
    r.play('failed', 0);
    expect(r.gesture(300, true)).toBeNull();
    expect(r.mood(300)).toBe('worried');
  });

  it('every event has a reaction that ends', () => {
    for (const e of Object.keys(REACTIONS) as AnimeEvent[]) expect(REACTIONS[e].ms, e).toBeGreaterThan(0);
  });

  it('reads small talk', () => {
    expect(chatEvent('haha')).toBe('joke');
    expect(chatEvent('👍')).toBe('agreed');
    expect(chatEvent('…')).toBeNull();
  });
});

describe('noticing what happened', () => {
  const at = (w: Partial<Watched>): Watched => ({ act: null, arrived: false, hire: false, waiting: false, activity: null, line: null, question: false, ...w });
  it('tells each change once, and nothing on first sight', () => {
    const w = new Watcher();
    expect(w.see(at({ waiting: true }))).toEqual([]);
    expect(w.see(at({}))).toEqual([]);
    expect(w.see(at({ waiting: true }))).toEqual(['needs-you']);
    expect(w.see(at({ waiting: true }))).toEqual([]);
  });

  it('knows a report, a brief, a word from the boss, a question and a high five', () => {
    const from = (next: Partial<Watched>): string[] => {
      const w = new Watcher();
      w.see(at({}));
      return [...w.see(at(next))];
    };
    expect(from({ act: 'report', arrived: true })).toEqual(['done']);
    expect(from({ act: 'report' })).toEqual([]);
    expect(from({ act: 'note', arrived: true })).toEqual(['told']);
    expect(from({ act: 'note', arrived: true, hire: true })).toEqual(['briefed']);
    expect(from({ act: 'message', arrived: true, question: true })).toEqual(['asked']);
    expect(from({ activity: 'highfive' })).toEqual(['high-five']);
    expect(from({ line: 'haha' })).toEqual(['joke']);
  });
});

describe('every pose has an anime pose', () => {
  it('for each animation the office can ask for', () => {
    expect(Object.keys(ANIME_POSES).sort()).toEqual([...PACK_ANIM_IDS].sort());
  });

  const ARMS: readonly Arms[] = ['down', 'swing', 'type', 'raise', 'cheer', 'chin', 'facepalm', 'hold', 'reach', 'write', 'phone', 'cup', 'box', 'folder'];
  const ACTIVITIES: readonly (Activity | null)[] = [null, 'pingpong', 'arcade', 'snack', 'terrace', 'coat', 'chat', 'stretch', 'give', 'receive', 'highfive', 'read-book', 'watch-tv', 'wave'];
  const pose = (p: Partial<Pose>): Pose => ({ dir: 'down', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, ...p });

  it('a seated person always sits, a standing one never does', () => {
    for (const arms of ARMS) {
      for (const activity of ACTIVITIES) {
        expect(animePose(pose({ arms, seated: true }), activity), `${arms} ${activity}`).toMatch(/^(sit|eat)/);
        expect(animePose(pose({ arms }), activity), `${arms} ${activity}`).not.toMatch(/^(sit|eat)/);
      }
    }
  });

  it('keeps the everyday ones', () => {
    expect(animePose(pose({ arms: 'type', seated: true }), null)).toBe('sit-type');
    expect(animePose(pose({ arms: 'swing', moving: true }), null)).toBe('stand');
    expect(animePose(pose({ arms: 'box', moving: true }), null)).toBe('carry');
    expect(animePose(pose({ arms: 'write' }), null)).toBe('write-board');
    expect(animePose(pose({ arms: 'raise', seated: true }), null)).toBe('sit-hand');
  });
});
