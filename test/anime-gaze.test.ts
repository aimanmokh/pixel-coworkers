import { describe, expect, it } from 'vitest';
import { idleGlance, pickGaze, type GazeInput } from '../src/web/anime-life/gaze';
import { Noticer, type Onlooker } from '../src/web/anime-life/noticer';

const NOBODY: GazeInput = { body: 0, base: 0, rooted: false, walking: false, asleep: false, talkedTo: null, boss: null, partner: null, viewer: false, arrival: null, idle: 0 };

describe('who a head turns to', () => {
  it('follows the order: boss, partner, arrival, then a quiet glance', () => {
    const full: GazeInput = { ...NOBODY, talkedTo: 10, boss: 20, partner: 30, arrival: 40, idle: 50 };
    expect(pickGaze(full).turn).toBe(10);
    expect(pickGaze({ ...full, talkedTo: null }).turn).toBe(20);
    expect(pickGaze({ ...full, talkedTo: null, boss: null }).turn).toBe(30);
    expect(pickGaze({ ...full, talkedTo: null, boss: null, partner: null }).turn).toBe(40);
    expect(pickGaze({ ...NOBODY, idle: 50 }).turn).toBe(50);
    expect(pickGaze(NOBODY)).toMatchObject({ turn: 0, body: null });
  });

  it('looks at the viewer when they need you, unless the boss is there', () => {
    expect(pickGaze({ ...NOBODY, body: 45, viewer: true }).turn).toBe(-45);
    expect(pickGaze({ ...NOBODY, body: 45, viewer: true, talkedTo: 60 }).turn).toBe(15);
  });

  it('never turns the head past 85 degrees, the short way', () => {
    expect(pickGaze({ ...NOBODY, body: 350, partner: 20 }).turn).toBe(30);
    expect(pickGaze({ ...NOBODY, rooted: true, partner: 100 }).turn).toBe(85);
    expect(pickGaze({ ...NOBODY, rooted: true, partner: 260 }).turn).toBe(-85);
  });

  it('does not see someone right behind, unless spoken to', () => {
    expect(pickGaze({ ...NOBODY, rooted: true, boss: 180 }).turn).toBe(0);
    expect(Math.abs(pickGaze({ ...NOBODY, rooted: true, talkedTo: 179 }).turn)).toBe(85);
  });

  it('a standing person turns the body to talk; someone seated or walking does not', () => {
    expect(pickGaze({ ...NOBODY, partner: 120 }).body).toBe(120);
    expect(pickGaze({ ...NOBODY, partner: 30 }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, rooted: true }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, walking: true }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, boss: 80 }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, body: 118 }).body).toBe(120);
  });

  it('someone asleep looks at nobody', () => {
    expect(pickGaze({ ...NOBODY, asleep: true, talkedTo: 60, idle: 30 })).toMatchObject({ turn: 0, body: null });
  });
});

describe('a quiet glance around', () => {
  const share = (busy: boolean): number => Array.from({ length: 600 }, (_, i) => idleGlance('sid', i * 200, busy)).filter((a) => a !== 0).length / 600;
  it('happens now and then, less when busy', () => {
    expect(share(false)).toBeGreaterThan(0.05);
    expect(share(false)).toBeLessThan(0.3);
    expect(share(true)).toBeLessThan(share(false));
  });
  it('is each person on their own time', () => {
    const line = (sid: string): number[] => Array.from({ length: 200 }, (_, i) => idleGlance(sid, i * 200, false));
    expect(line('a')).not.toEqual(line('b'));
  });
});

describe('noticing the boss walk by', () => {
  const RULES = { reach: 50, most: 2, coolMs: 10_000, delayMs: [100, 600], holdMs: [1000, 2000], busyShare: 0.4 } as const;
  const onlooker = (id: string, x = 0, over: Partial<Onlooker> = {}): Onlooker => ({ id, x, y: 0, room: 'studio', busy: false, ...over });
  const boss = { id: 'boss', x: 10, y: 0, room: 'studio' };
  const watch = (people: Onlooker[], ms: number, source: typeof boss | null = boss): { most: number; first: Map<string, number>; times: Map<string, number> } => {
    const n = new Noticer(RULES);
    const first = new Map<string, number>();
    const times = new Map<string, number>();
    const was = new Set<string>();
    let most = 0;
    for (let t = 0; t < ms; t += 50) {
      n.update(t, source ? [source] : [], people);
      const now = people.filter((p) => n.targetOf(p.id));
      most = Math.max(most, now.length);
      for (const p of people) {
        const looking = now.includes(p);
        if (looking && !was.has(p.id)) {
          if (!first.has(p.id)) first.set(p.id, t);
          times.set(p.id, (times.get(p.id) ?? 0) + 1);
        }
        if (looking) was.add(p.id);
        else was.delete(p.id);
      }
    }
    return { most, first, times };
  };

  it('never more than two at once, however many are near', () => {
    const r = watch(Array.from({ length: 12 }, (_, i) => onlooker(`p${i}`)), 20_000);
    expect(r.most).toBeGreaterThan(0);
    expect(r.most).toBeLessThanOrEqual(2);
  });

  it('not at once, and not again until the cooldown is over', () => {
    const r = watch([onlooker('p1')], 9000);
    expect(r.first.get('p1')).toBeGreaterThanOrEqual(100);
    expect(r.times.get('p1')).toBe(1);
  });

  it('only close by and in the same room', () => {
    expect(watch([onlooker('far', 200)], 5000).first.size).toBe(0);
    expect(watch([onlooker('wall', 0, { room: 'library' })], 5000).first.size).toBe(0);
    expect(watch([onlooker('p')], 5000, null).first.size).toBe(0);
  });

  it('nobody notices themselves', () => {
    expect(watch([onlooker('boss')], 5000).first.size).toBe(0);
  });

  it('follows whoever was noticed, and lets go', () => {
    const n = new Noticer(RULES);
    const me = [onlooker('p1')];
    for (let t = 0; t <= 700; t += 50) n.update(t, [boss], me);
    expect(n.targetOf('p1')).toMatchObject({ x: 10 });
    n.update(750, [{ ...boss, x: 30 }], me);
    expect(n.targetOf('p1')).toMatchObject({ x: 30 });
    for (let t = 800; t <= 3000; t += 50) n.update(t, [boss], me);
    expect(n.targetOf('p1')).toBeNull();
  });
});
