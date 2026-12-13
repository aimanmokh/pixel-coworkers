import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { firstRoomOfType, roomAtTile, roomTypeAt, roomsOfType, typeOfRoom, withRoomTypes } from '../src/core/room-types';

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
