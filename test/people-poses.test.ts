import { describe, expect, it } from 'vitest';
import type { Arms, Pose } from '../src/web/person';
import { PERSON_NAMING } from '../src/web/people/names';
import { PEOPLE_SPRITES } from '../src/web/sprites/people/index';
import { bodyFrame, fallbackChain, facingOf, postureOf, resolveBody, wantedAnim, type Activity } from '../src/web/people/poses';

const pose = (p: Partial<Pose>): Pose => ({ dir: 'right', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, ...p });
const ARMS: readonly Arms[] = ['down', 'swing', 'type', 'raise', 'cheer', 'chin', 'facepalm', 'hold', 'reach', 'write', 'phone', 'cup', 'box', 'folder'];
const ACTIVITIES: readonly (Activity | null)[] = [null, 'pingpong', 'arcade', 'snack', 'terrace', 'coat', 'chat', 'stretch'];

describe('pose -> animation', () => {
  it('maps the game states to the art animations', () => {
    expect(wantedAnim(pose({ moving: true, arms: 'swing' }))).toBe('walk');
    expect(wantedAnim(pose({ moving: true, arms: 'box' }))).toBe('carry-box');
    expect(wantedAnim(pose({ seated: true, arms: 'type' }))).toBe('sit-type');
    expect(wantedAnim(pose({ seated: true, arms: 'raise' }))).toBe('sit-raise-hand');
    expect(wantedAnim(pose({ seated: true, headDown: true }))).toBe('sit-sleep');
    expect(wantedAnim(pose({ arms: 'raise' }))).toBe('raise-hand');
    expect(wantedAnim(pose({ arms: 'raise' }), 'pingpong')).toBe('pingpong');
    expect(wantedAnim(pose({ arms: 'cheer' }), 'stretch')).toBe('stretch');
    expect(wantedAnim(pose({ arms: 'reach' }), 'coat')).toBe('hang-coat');
    expect(wantedAnim(pose({ arms: 'facepalm' }))).toBe('facepalm');
    expect(wantedAnim(pose({ arms: 'hold', headDown: true }))).toBe('bow');
    expect(wantedAnim(pose({ seated: true, arms: 'hold' }), 'snack')).toBe('eat');
  });
  it('keeps every fallback chain in the same posture until idle', () => {
    for (const seated of [false, true])
      for (const moving of [false, true])
        for (const arms of ARMS)
          for (const act of ACTIVITIES) {
            const chain = fallbackChain(wantedAnim(pose({ seated, moving, arms }), act));
            expect(chain[chain.length - 1]).toBe('idle');
            const body = chain.slice(0, -1).filter((a) => a !== 'sit' && a !== 'sit-sleep');
            const first = postureOf(chain[0]!);
            if (first !== 'asleep') for (const a of body) expect(postureOf(a)).toBe(first);
          }
  });
});

describe('resolving a body sprite', () => {
  it('finds the build\'s own body for every pose in the production library', () => {
    const has = (n: string): boolean => PEOPLE_SPRITES.has(n);
    for (const arms of ARMS)
      for (const seated of [false, true])
        for (const act of ACTIVITIES) {
          const b = resolveBody(pose({ arms, seated, dir: 'up' }), 'ne', 'broad', PERSON_NAMING, has, act)!;
          expect(b.name.startsWith('person-broad-')).toBe(true);
          expect(b.view).toBe('ne');
        }
  });
  it('prefers the build, then the average body, then a simpler pose, then the other view', () => {
    const set = new Set(['person-slim-sit-se', 'person-average-sit-se', 'person-average-sit-raise-hand-se', 'person-average-idle-ne', 'person-average-idle-se']);
    const has = (n: string): boolean => set.has(n);
    expect(resolveBody(pose({ seated: true }), 'se', 'slim', PERSON_NAMING, has)!.name).toBe('person-slim-sit-se');
    expect(resolveBody(pose({ seated: true, arms: 'raise' }), 'se', 'slim', PERSON_NAMING, has)!.name).toBe('person-average-sit-raise-hand-se');
    expect(resolveBody(pose({ seated: true, arms: 'phone' }), 'se', 'broad', PERSON_NAMING, has)).toMatchObject({ name: 'person-average-sit-se', anim: 'sit', wanted: 'sit-phone' });
    expect(resolveBody(pose({ seated: true }), 'ne', 'average', PERSON_NAMING, has)).toMatchObject({ name: 'person-average-idle-ne', view: 'ne' });
    expect(resolveBody(pose({}), 'se', 'average', PERSON_NAMING, () => false)).toBeNull();
  });
  it('takes the other view only when nothing exists in the facing view', () => {
    const has = (n: string): boolean => n === 'person-average-idle-se';
    expect(resolveBody(pose({ dir: 'up' }), 'ne', 'average', PERSON_NAMING, has)).toMatchObject({ view: 'se' });
  });
});

describe('frames and facing', () => {
  const body = { name: 'x', anim: 'walk', wanted: 'walk', view: 'se' } as const;
  it('walks on the step, holds a walk body still when standing, loops otherwise', () => {
    expect(bodyFrame(pose({ moving: true, step: 3 }), body, 4, () => 99)).toBe(3);
    expect(bodyFrame(pose({}), body, 4, () => 99)).toBe(0);
    expect(bodyFrame(pose({}), { ...body, anim: 'idle', wanted: 'idle' }, 2, () => 7)).toBe(1);
  });
  it('holds the last frame of one-shot animations', () => {
    expect(bodyFrame(pose({}), { ...body, anim: 'bow', wanted: 'bow' }, 2, () => 9)).toBe(1);
  });
  it('mirrors se for down and ne for left', () => {
    expect(facingOf('right')).toEqual({ view: 'se', flip: false });
    expect(facingOf('down')).toEqual({ view: 'se', flip: true });
    expect(facingOf('up')).toEqual({ view: 'ne', flip: false });
    expect(facingOf('left')).toEqual({ view: 'ne', flip: true });
  });
});

describe('two-person moments', () => {
  const standing: Pose = { dir: 'down', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false };
  it.each([
    ['give', 'hand-give'],
    ['receive', 'hand-receive'],
    ['highfive', 'high-five'],
  ] as const)('%s plays %s', (activity, anim) => {
    expect(wantedAnim(standing, activity as Activity)).toBe(anim);
  });
});
