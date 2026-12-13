import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import { BED_IDS, isSoundId, ONE_SHOT_IDS, SOUNDS, STATUS_IDS } from '../src/web/audio/manifest';
import { bedLevels, type BedInput } from '../src/web/audio/bed-levels';
import { effectTriggers, eventTriggers, TRIGGERS, type TriggerId } from '../src/web/audio/triggers';
import { worldFires, type PersonSample, type WorldSample } from '../src/web/audio/world-sample';

const ev = (e: Record<string, unknown>): AgentEvent => ({ sid: 'a', ts: 0, ...e }) as unknown as AgentEvent;
const day = { night: false, toolKind: () => undefined };

const person = (over: Partial<PersonSample> = {}): PersonSample => ({
  sid: 'a', x: 100, y: 100, seated: false, walking: false, atCoffee: false, activity: null, waiting: false, inServerRoom: false, atDoor: false, atKiosk: false, ...over,
});
const world = (over: Partial<WorldSample> = {}): WorldSample => ({ people: [], vehicles: [], crossing: false, microwave: false, followed: null, ...over });
const fired = (prev: WorldSample | null, next: WorldSample): TriggerId[] => worldFires(prev, next).map((f) => f.trigger);

describe('event map', () => {
  it('maps every trigger to known sounds', () => {
    for (const [trigger, ids] of Object.entries(TRIGGERS)) {
      expect(ids.length, trigger).toBeGreaterThan(0);
      for (const id of ids) expect(isSoundId(id), `${trigger} → ${id}`).toBe(true);
    }
  });

  it('reaches every one-shot and status cue from some trigger, and never a bed', () => {
    const reached = new Set(Object.values(TRIGGERS).flat());
    for (const id of [...STATUS_IDS, ...ONE_SHOT_IDS]) expect(reached.has(id), id).toBe(true);
    for (const id of BED_IDS) expect(reached.has(id), id).toBe(false);
  });

  it('turns session events into triggers', () => {
    expect(eventTriggers(ev({ t: 'prompt', text: 'hi' }), day)).toEqual(['prompt']);
    expect(eventTriggers(ev({ t: 'tool_start', id: '1', kind: 'edit', tool: 'Edit', label: '', lines: [] }), day)).toEqual(['edit']);
    expect(eventTriggers(ev({ t: 'tool_start', id: '1', kind: 'read', tool: 'Grep', label: '', lines: [] }), day)).toEqual(['read']);
    expect(eventTriggers(ev({ t: 'tool_start', id: '1', kind: 'publish', tool: 'x', label: '', lines: [] }), day)).toEqual(['publish']);
    expect(eventTriggers(ev({ t: 'tool_start', id: '1', kind: 'bash', tool: 'Bash', label: '', lines: [] }), day)).toEqual([]);
    expect(eventTriggers(ev({ t: 'compact' }), day)).toEqual(['compact']);
    expect(eventTriggers(ev({ t: 'api_error' }), day)).toEqual(['api-error']);
    expect(eventTriggers(ev({ t: 'thinking' }), day)).toEqual([]);
  });

  it('marks failed tool calls, a failed publish jams the copier, a refusal is not a failure', () => {
    const end = (ok: boolean, denied = false): AgentEvent => ev({ t: 'tool_end', id: '7', ok, output: [], denied });
    expect(eventTriggers(end(true), day)).toEqual([]);
    expect(eventTriggers(end(false), day)).toEqual(['tool-failed']);
    expect(eventTriggers(end(false, true), day)).toEqual([]);
    expect(eventTriggers(end(false), { night: false, toolKind: () => 'publish' })).toEqual(['tool-failed', 'publish-failed']);
  });

  it('sends a shooting star only for a turn that ends at night', () => {
    expect(eventTriggers(ev({ t: 'turn_end' }), day)).toEqual(['turn-end']);
    expect(eventTriggers(ev({ t: 'turn_end' }), { ...day, night: true })).toEqual(['turn-end', 'night-turn-end']);
  });

  it('turns flashes and confetti into status triggers', () => {
    expect(effectTriggers('pass')).toEqual(['tests-pass']);
    expect(effectTriggers('ship')).toEqual(['tests-pass']);
    expect(effectTriggers('fail')).toEqual(['tests-fail']);
    expect(effectTriggers('confetti')).toEqual(['todos-done']);
    expect(effectTriggers('puff')).toEqual([]);
  });
});

describe('world triggers', () => {
  it('fires nothing on the first look, so turning sound on is quiet', () => {
    expect(fired(null, world({ people: [person({ seated: true, waiting: true, atCoffee: true })] }))).toEqual([]);
  });

  it('fires on changes: sitting, waiting, coffee (then the fridge), the door, the server room, a kiosk', () => {
    const before = world({ people: [person()] });
    expect(fired(before, world({ people: [person({ seated: true })] }))).toEqual(['sit-stand']);
    expect(fired(before, world({ people: [person({ waiting: true })] }))).toEqual(['waiting']);
    expect(fired(before, world({ people: [person({ atCoffee: true })] }))).toEqual(['coffee', 'fridge']);
    expect(fired(before, world({ people: [person({ atDoor: true })] }))).toEqual(['door']);
    expect(fired(before, world({ people: [person({ inServerRoom: true })] }))).toEqual(['server-door']);
    expect(fired(before, world({ people: [person({ atKiosk: true })] }))).toEqual(['kiosk']);
    expect(fired(before, world({ people: [person({ activity: 'snack' })] }))).toEqual(['snack-run']);
    expect(fired(world({ people: [person({ seated: true })] }), world({ people: [person()] }))).toEqual(['sit-stand']);
  });

  it('waits a moment before the fridge opens', () => {
    const fires = worldFires(world({ people: [person()] }), world({ people: [person({ atCoffee: true })] }));
    expect(fires.find((f) => f.trigger === 'fridge')?.delayMs).toBeGreaterThan(0);
  });

  it('ignores a newcomer (no chair sound for someone who just appeared seated)', () => {
    expect(fired(world(), world({ people: [person({ seated: true })] }))).toEqual([]);
  });

  it('keeps going while a state lasts: a rally needs both ends, the arcade one player, footsteps the followed walker', () => {
    const pair = [person({ sid: 'a', activity: 'pingpong' }), person({ sid: 'b', activity: 'pingpong' })];
    expect(fired(world(), world({ people: pair }))).toContain('rally');
    expect(fired(world(), world({ people: [pair[0]!] }))).not.toContain('rally');
    expect(fired(world(), world({ people: [person({ activity: 'arcade' })] }))).toEqual(['arcade']);
    expect(fired(world(), world({ people: [person({ walking: true })], followed: 'a' }))).toEqual(['followed-walks']);
    expect(fired(world(), world({ people: [person({ walking: true })], followed: 'b' }))).toEqual([]);
    expect(fired(world(), world({ crossing: true }))).toEqual(['crossing']);
  });

  it('follows the street: a bus pulls in, stops, opens; a taxi stops; the sweeper comes by', () => {
    const bus = { id: 1, kind: 'bus' as const, x: 10, y: 30, stopped: false, doorsOpen: false };
    expect(fired(world(), world({ vehicles: [bus] }))).toEqual(['bus-arrives']);
    expect(fired(world({ vehicles: [bus] }), world({ vehicles: [{ ...bus, stopped: true }] }))).toEqual(['bus-stops']);
    expect(fired(world({ vehicles: [{ ...bus, stopped: true }] }), world({ vehicles: [{ ...bus, stopped: true, doorsOpen: true }] }))).toEqual(['bus-doors']);
    expect(fired(world({ vehicles: [{ ...bus, stopped: true, doorsOpen: true }] }), world({ vehicles: [{ ...bus, stopped: true }] }))).toEqual(['bus-doors']);
    const taxi = { ...bus, id: 2, kind: 'taxi' as const };
    expect(fired(world({ vehicles: [taxi] }), world({ vehicles: [{ ...taxi, stopped: true }] }))).toEqual(['taxi-arrives']);
    expect(fired(world(), world({ vehicles: [{ ...bus, id: 3, kind: 'sweeper' as const }] }))).toEqual(['sweeper']);
    expect(fired(world(), world({ vehicles: [{ ...bus, id: 4, kind: 'van' as const }] }))).toEqual([]);
  });

  it('fires the microwave when it starts, with its place', () => {
    const fires = worldFires(world(), world({ microwave: true }));
    expect(fires.map((f) => f.trigger)).toEqual(['microwave']);
    expect(fires[0]!.at).toBeNull();
  });
});

describe('beds', () => {
  const base: BedInput = { hour: 12, weather: 'clear', heavyRain: false, atDesks: 0, inCanteen: 0, serverLoad: 0, rush: false };

  it('gives every bed a level from 0 to 1', () => {
    const levels = bedLevels(base);
    expect(Object.keys(levels).sort()).toEqual([...BED_IDS].sort());
    for (const v of Object.values(levels)) expect(v >= 0 && v <= 1).toBe(true);
    for (const id of BED_IDS) expect(SOUNDS[id].kind).toBe('bed');
  });

  it('always has room tone and street; activity grows with people at desks', () => {
    expect(bedLevels(base)['room-tone']).toBeGreaterThan(0);
    expect(bedLevels(base)['street-traffic']).toBeGreaterThan(0);
    expect(bedLevels(base)['office-activity']).toBe(0);
    expect(bedLevels({ ...base, atDesks: 3 })['office-activity']).toBeGreaterThan(0);
    expect(bedLevels({ ...base, rush: true })['street-traffic']).toBeGreaterThan(bedLevels(base)['street-traffic']);
  });

  it('follows the weather', () => {
    expect(bedLevels(base)['rain-light']).toBe(0);
    expect(bedLevels({ ...base, weather: 'rain' })['rain-light']).toBeGreaterThan(0);
    expect(bedLevels({ ...base, weather: 'rain', heavyRain: true })['rain-heavy']).toBeGreaterThan(0);
    expect(bedLevels({ ...base, weather: 'rain', heavyRain: true })['rain-light']).toBe(0);
    expect(bedLevels({ ...base, weather: 'snow' }).wind).toBeGreaterThan(0);
  });

  it('follows the clock: birds at dawn, crickets at night, murmur at lunch', () => {
    expect(bedLevels({ ...base, hour: 6 })['dawn-birds']).toBeGreaterThan(0);
    expect(bedLevels({ ...base, hour: 9 })['dawn-birds']).toBe(0);
    expect(bedLevels({ ...base, hour: 6, weather: 'rain' })['dawn-birds']).toBe(0);
    expect(bedLevels({ ...base, hour: 22 })['night-crickets']).toBeGreaterThan(0);
    expect(bedLevels(base)['night-crickets']).toBe(0);
    expect(bedLevels({ ...base, inCanteen: 2 })['canteen-murmur']).toBeGreaterThan(0);
    expect(bedLevels({ ...base, hour: 16, inCanteen: 2 })['canteen-murmur']).toBe(0);
  });

  it('spins the server fans up under load', () => {
    expect(bedLevels({ ...base, serverLoad: 1 })['server-fans']).toBeGreaterThan(bedLevels(base)['server-fans']);
  });
});

describe('petting the office dog', () => {
  const petted = (count: number): WorldSample => world({ pet: { count, at: { x: 40, y: 70 } } });

  it('boofs where the dog is each time it is petted, not on the first look', () => {
    expect(worldFires(null, petted(1))).toEqual([]);
    expect(worldFires(petted(0), petted(1))).toContainEqual({ trigger: 'dog-petted', at: { x: 40, y: 70 } });
    expect(fired(petted(1), petted(1))).not.toContain('dog-petted');
    expect(fired(world(), petted(1))).not.toContain('dog-petted');
  });

  it('is a soft one-shot heard from the dog', () => {
    expect(TRIGGERS['dog-petted']).toEqual(['dog-boof']);
    expect(SOUNDS['dog-boof']).toMatchObject({ kind: 'oneshot', at: 'source', recording: null });
  });
});
