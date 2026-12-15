import { describe, expect, it } from 'vitest';
import { hire, lead, office, OfficePerson } from './helpers/anime-people';
import { wrapDeg } from '../src/web/anime-life/heading';

/** Run the office for `ms`, returning each frame's state of `who`. */
const FRAME = 1000 / 60;

describe('one person over time', () => {
  it('a person at a desk faces it, works and looks at nobody in particular', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'up', seated: true, act: 'type', arms: 'type' });
    const seen = o.run([a], 5000);
    expect(seen.every((s) => s.body === 135 && s.pose === 'sit-type' && s.phase === null)).toBe(true);
    expect(Math.max(...seen.map((s) => Math.abs(s.turn)))).toBeLessThan(40);
  });

  it('drawing the same person twice in a frame does not move them twice', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100 });
    o.run([a], 200);
    const first = { ...o.state(a) };
    expect(o.state(a)).toEqual(first);
  });

  it('needs you: surprised first, then looks out at the viewer', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'right', seated: true });
    o.run([a], 500);
    a.waiting = true;
    const seen = o.run([a], 2500);
    expect(seen[2]!.mood).toBe('surprised');
    expect(seen.at(-1)!.turn).toBeCloseTo(-45, -1);
    expect(seen.at(-1)!.mood).not.toBe('surprised');
  });

  it('looks at the boss instead when the boss is on foot in the room', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'right', seated: true });
    const boss = { x: 140, y: 80 };
    o.run([a], 500, boss);
    a.waiting = true;
    expect(o.run([a], 2500, boss).at(-1)!.turn).toBeGreaterThan(20);
  });

  it('a failed test shakes the head once', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, act: 'bash', seated: true });
    o.run([a], 500);
    o.life.note(a.sid, 'failed', o.now);
    const seen = o.run([a], 8000);
    expect(seen.some((s) => s.mood === 'worried')).toBe(true);
    expect(Math.max(...seen.slice(0, 120).map((s) => s.turn))).toBeGreaterThan(30);
    expect(Math.max(...seen.slice(200).map((s) => Math.abs(s.turn)))).toBeLessThan(40);
  });

  it('the mouth moves while the bubble is being typed, then stops', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, act: 'speak' });
    o.run([a], 300);
    a.bubbleNow = { kind: 'speak', text: 'hello there', since: o.now, typeMs: 1000 };
    const seen = o.run([a], 3000);
    expect(seen.slice(0, 55).some((s) => s.mouth === 'open')).toBe(true);
    expect(seen.slice(70).every((s) => s.mouth === 'closed')).toBe(true);
  });

  it('thinking does not move the mouth', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, act: 'think' });
    a.bubbleNow = { kind: 'thought', text: 'hmm', since: 0, typeMs: 9000 };
    expect(o.run([a], 2000).every((s) => s.mouth === 'closed')).toBe(true);
  });

  it('turns the short way to the next walk and never snaps', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'down' });
    o.run([a], 300);
    a.walking = true;
    let last = o.state(a).body;
    let most = 0;
    for (let i = 0; i < 90; i++) {
      a.x += 1.1;
      o.run([a], FRAME);
      most = Math.max(most, Math.abs(wrapDeg(o.state(a).body - last)));
      last = o.state(a).body;
    }
    expect(most).toBeLessThan(12);
    expect(wrapDeg(last - 45)).toBeCloseTo(0, 0);
    expect(o.state(a).phase).not.toBeNull();
  });
});

describe('people together', () => {
  it('someone spoken to turns to the speaker', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'right' });
    a.glance = { x: 100, y: 130, until: Infinity };
    expect(wrapDeg(o.run([a], 2500).at(-1)!.body - 315)).toBeCloseTo(0, 0);
  });

  it('people look at the boss who is near, also while they walk', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'right' });
    a.walking = true;
    const boss = { x: 130, y: 70, moving: true };
    o.run([a], 100, boss);
    let turned = 0;
    for (let i = 0; i < 60; i++) {
      a.x += 0.5;
      boss.x += 0.5;
      turned = Math.max(turned, o.run([a], FRAME, boss)[0]!.turn);
    }
    expect(turned).toBeGreaterThan(30);
    expect(o.state(a).phase).not.toBeNull();
  });

  it('someone at work looks up at the boss for a moment, then goes back to it', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'right', seated: true, act: 'type', arms: 'type' });
    const turns = o.run([a], 4000, { x: 130, y: 75, moving: false }).map((s) => s.turn);
    expect(Math.max(...turns.slice(0, 120))).toBeGreaterThan(30);
    expect(Math.abs(turns.at(-1)!)).toBeLessThan(30);
  });

  it('the cast has no clones and a man is never drawn as a woman', () => {
    const o = office();
    const people = Array.from({ length: 24 }, (_, i) => (i % 3 ? hire(`h${i}`, { x: i * 10, y: 50 }) : lead(`l${i}`, { x: i * 10, y: 90 })));
    people.forEach((p, i) => (p.given = i % 2 ? 'Adam' : 'Zara'));
    o.run(people, 100);
    const looks = people.map((p) => o.life.lookOf(p));
    expect(new Set(looks.map((l) => `${l.hair}${l.hairColours.join()}`)).size).toBe(24);
    looks.forEach((l, i) => expect(l.sex).toBe(i % 2 ? 'm' : 'f'));
  });

  it('with reduced motion heads do not shake, nod or wander', () => {
    const o = office(true);
    const a = lead('a', { x: 100, y: 100, seated: true });
    o.run([a], 300);
    o.life.note(a.sid, 'failed', o.now);
    const seen = o.run([a], 20_000);
    expect(seen.every((s) => s.turn === 0 && s.nod === 0 && s.tilt === 0)).toBe(true);
    expect(seen.some((s) => s.mood === 'worried')).toBe(true);
  });

  it('keeps no memory of people who left', () => {
    const o = office();
    const a: OfficePerson = lead('a', { x: 100, y: 100 });
    o.run([a], 300);
    o.life.forget('a');
    o.run([], 20_000);
    expect(o.life.size()).toBe(0);
  });
});
