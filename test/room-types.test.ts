import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { firstRoomOfType, isFloorPatch, roomAtTile, roomTypeAt, roomsOfType, typeOfRoom, withRoomTypes } from '../src/core/room-types';

describe('room types', () => {
  it('reads a typed room, and falls back to the shipped names', () => {
    expect(typeOfRoom({ name: 'Anything', type: 'canteen' })).toBe('canteen');
    expect(typeOfRoom({ name: 'Lobby' })).toBe('lobby');
    expect(typeOfRoom({ name: 'Sunroof', outdoor: true })).toBe('terrace');
    expect(typeOfRoom({ name: 'Mystery' })).toBe('other');
  });

  it('finds rooms of a type in the shipped office', () => {
    expect(firstRoomOfType(MAIN, 'lobby')?.name).toBe('Lobby');
    expect(roomsOfType(MAIN, 'server').map((r) => r.name)).toEqual(['Server room']);
    const lobby = firstRoomOfType(MAIN, 'lobby')!;
    expect(roomTypeAt(MAIN, lobby.rect.x, lobby.rect.y)).toBe('lobby');
    expect(roomAtTile(MAIN, -5, -5)).toBeUndefined();
    expect(roomTypeAt(MAIN, -5, -5)).toBeNull();
  });

  it('keeps behaviour when rooms are renamed', () => {
    const renamed = withRoomTypes({ ...MAIN, rooms: MAIN.rooms.map((r) => ({ ...r, name: `${r.name} (ours)` })) }, MAIN.rooms.map((r) => typeOfRoom(r)));
    expect(firstRoomOfType(renamed, 'canteen')?.name).toBe('Canteen (ours)');
    expect(firstRoomOfType(renamed, 'library')?.name).toBe('Library (ours)');
  });
});

describe('floor patches', () => {
  it('finds the real room, not a floor painted on part of it', () => {
    const patch = { name: 'Canteen floor', rect: { x: 20, y: 5, w: 2, h: 2 }, floor: 'iso-floor-oak', colour: '#fff', type: 'canteen' as const };
    const plan = { ...MAIN, rooms: [patch, ...MAIN.rooms] };
    expect(firstRoomOfType(plan, 'canteen')?.name).toBe('Canteen');
    expect(roomsOfType(plan, 'canteen').map((r) => r.name)).toEqual(['Canteen', 'Canteen floor']);
    expect(roomTypeAt(plan, 20, 5)).toBe('canteen');
    expect(isFloorPatch(patch, plan)).toBe(true);
    expect(isFloorPatch({ name: 'Dance floor' }, plan)).toBe(false);
  });

  it('gives a floor patch no sign of its own', async () => {
    const { roomSigns } = await import('../src/core/room-signs');
    const lobby = MAIN.rooms.find((r) => r.name === 'Lobby')!;
    const patch = { ...lobby, name: 'Lobby floor', rect: { ...lobby.rect, w: 3, h: 3 }, more: undefined };
    const signs = roomSigns({ ...MAIN, rooms: [patch, ...MAIN.rooms] }, () => false);
    expect(signs.some((s) => s.name === 'Lobby floor')).toBe(false);
  });
});

describe('a room wholly covered by an earlier one', () => {
  it('gets no sign, and does not break the others', async () => {
    const { roomSigns } = await import('../src/core/room-signs');
    const lobby = MAIN.rooms.find((r) => r.name === 'Lobby')!;
    const hidden = { ...lobby, name: 'Hidden', rect: { ...lobby.rect, w: 2, h: 2 }, more: undefined };
    const signs = roomSigns({ ...MAIN, rooms: [...MAIN.rooms, hidden] }, () => false);
    expect(signs.some((s) => s.name === 'Hidden')).toBe(false);
    expect(signs.some((s) => s.name === 'Lobby')).toBe(true);
  });
});
