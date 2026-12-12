import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import type { Character } from '../src/web/character';
import type { Effect } from '../src/web/character-types';
import { SoundDirector, type DirectorHost } from '../src/web/audio/director';
import type { AudioEngine } from '../src/web/audio/engine';
import type { AudioView, WorldPoint } from '../src/web/audio/spatial';
import type { Traffic } from '../src/web/traffic';

interface Played {
  readonly id: string;
  readonly at: WorldPoint | null;
}

function stubEngine(on = true): { engine: AudioEngine; played: Played[]; beds: Map<string, number> } {
  const played: Played[] = [];
  const beds = new Map<string, number>();
  const engine = {
    isEnabled: () => on,
    play: (id: string, at: WorldPoint | null) => (played.push({ id, at }), 'played'),
    bed: (id: string, level: number) => void beds.set(id, level),
  } as unknown as AudioEngine;
  return { engine, played, beds };
}

/** Just enough of a Character for the sound wire to read. */
function fakePerson(sid: string, over: { seated?: boolean; waiting?: boolean } = {}): Character {
  return {
    sid, x: 40, y: 60, desk: null, seated: over.seated ?? false, intent: null,
    isHidden: () => false,
    pose: () => ({ seated: over.seated ?? false, moving: false }),
    currentTile: () => ({ x: 2, y: 3 }),
    isAtCoffee: () => false,
    activity: () => null,
    isWaiting: () => over.waiting ?? false,
    act: () => null,
    isUsing: () => false,
  } as unknown as Character;
}

const view: AudioView = { scale: 4, fitScale: 2, width: 1000, height: 600, ox: 0, oy: 0, project: (x, y) => [x, y] };

function setUp(on = true): { director: SoundDirector; host: DirectorHost & { chars: Map<string, Character>; effects: Effect[] }; played: Played[]; beds: Map<string, number> } {
  const { engine, played, beds } = stubEngine(on);
  const host = {
    chars: new Map<string, Character>([['a', fakePerson('a')]]),
    effects: [] as Effect[],
    traffic: { vehicles: [], crossingOccupied: false } as unknown as Traffic,
    followed: () => null,
    view: () => view,
  };
  const director = new SoundDirector(engine, host, { hour: () => 12, weather: () => 'clear', forcedRain: false });
  return { director, host, played, beds };
}

const ev = (e: Record<string, unknown>): AgentEvent => ({ sid: 'a', ts: 0, ...e }) as unknown as AgentEvent;

describe('sound director', () => {
  it('plays the mapped sound for an event, from the person who caused it', () => {
    const { director, played } = setUp();
    director.event(ev({ t: 'tool_start', id: '1', kind: 'edit', tool: 'Edit', label: '', lines: [] }), 0);
    expect(played).toEqual([{ id: 'typing', at: { x: 40, y: 60 } }]);
  });

  it('rings the reception bell at reception, not at the person', () => {
    const { director, played } = setUp();
    director.event(ev({ t: 'prompt', text: 'hi' }), 0);
    expect(played[0]!.id).toBe('desk-bell');
    expect(played[0]!.at).not.toEqual({ x: 40, y: 60 });
  });

  it('remembers what a tool call was, so a failed publish jams the copier', () => {
    const { director, played } = setUp();
    director.event(ev({ t: 'tool_start', id: '9', kind: 'publish', tool: 'x', label: '', lines: [] }), 0);
    director.event(ev({ t: 'tool_end', id: '9', ok: false, output: [] }), 10);
    expect(played.map((p) => p.id)).toEqual(['printer', 'paper-bin', 'copier-jam']);
  });

  it('plays nothing while sound is off', () => {
    const { director, played } = setUp(false);
    director.event(ev({ t: 'prompt', text: 'hi' }), 0);
    director.tick(0);
    expect(played).toEqual([]);
  });

  it('chimes for new flashes once, and not for those already there when sound came on', () => {
    const { director, host, played } = setUp();
    host.effects.push({ kind: 'pass', x: 1, y: 2, born: 0 });
    director.reset();
    host.effects.push({ kind: 'fail', x: 1, y: 2, born: 100 });
    director.tick(100);
    director.tick(200);
    expect(played.map((p) => p.id)).toEqual(['fail']);
  });

  it('hears someone start waiting on you: the chime, and the boss phone', () => {
    const { director, host, played } = setUp();
    director.tick(0);
    host.chars.set('a', fakePerson('a', { waiting: true }));
    director.tick(100);
    expect(played.map((p) => p.id)).toEqual(['needs-you', 'phone-ring']);
  });

  it('keeps the beds up to date', () => {
    const { director, beds } = setUp();
    director.tick(0);
    expect(beds.get('room-tone')).toBeGreaterThan(0);
    expect(beds.get('rain-light')).toBe(0);
  });
});
