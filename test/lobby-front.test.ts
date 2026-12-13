import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { SPRITES } from '../src/web/sprites';
import { interiorPools, spinePools } from '../src/web/interior-light';
import { mailSignSpot, receptionChair } from '../src/web/iso-lobby';

const piece = (kind: string) => MAIN.furniture.find((f) => f.kind === kind)!;

describe('the lobby front of house (client request)', () => {
  it('has a big feature wall behind reception, five tiles wide and nearly the wall height', () => {
    const wall = piece('logoWall');
    expect(wall.rect.w).toBe(5);
    const sprite = SPRITES.get('iso-logo-wall-5')!;
    expect(sprite).toBeDefined();
    // zMax 48: the rows above the footprint's north corner
    expect(sprite.anchor[1]).toBeGreaterThanOrEqual(48);
  });

  it('puts a four-tile counter in front of it, the receptionist seated between them, the door within its span', () => {
    const desk = piece('reception').rect;
    const wall = piece('logoWall').rect;
    const chair = MAIN.furniture.find((f) => f.kind === 'staffChair' && f.rect.x >= desk.x && f.rect.x < desk.x + desk.w)!.rect;
    expect(desk.w).toBe(4);
    expect(chair.y).toBe(desk.y - 1);
    expect(chair.y).toBe(wall.y + 1);
    expect(MAIN.entrance!.x).toBeGreaterThanOrEqual(desk.x);
    expect(MAIN.entrance!.x).toBeLessThan(desk.x + desk.w);
    expect(Math.abs(desk.x + desk.w / 2 - (wall.x + wall.w / 2))).toBeLessThanOrEqual(0.5);
  });

  it('lights the feature wall at night with a lit layer and a warm pool in front of it', () => {
    expect(SPRITES.get('iso-logo-wall-5-glow')).toBeDefined();
    const wall = piece('logoWall').rect;
    expect(interiorPools(MAIN).some((p) => p.y > wall.y + 1 && Math.abs(p.x - (wall.x + wall.w / 2)) < 0.01)).toBe(true);
  });

  it('hangs a ceiling light down the spine every few tiles (ENG-14)', () => {
    const pools = spinePools(MAIN);
    expect(pools.length).toBeGreaterThanOrEqual(4);
    for (const p of pools) expect(p.x).toBe(15);
  });

  it("seats the receptionist on the chair behind reception, not the archive clerk's (FRONT-07)", () => {
    const desk = piece('reception').rect;
    expect(receptionChair(MAIN)!.rect).toEqual({ x: desk.x + 1, y: desk.y - 1, w: 1, h: 1 });
  });
});

describe('the MAIL blade sign (FRONT-05)', () => {
  const mail = MAIN.rooms.find((r) => r.name === 'Mail & print')!.rect;
  const doors = MAIN.doorways.filter((d) => (d.x === mail.x + mail.w || d.x === mail.x - 1) && d.y >= mail.y && d.y < mail.y + mail.h);

  it('hangs off the jamb of the mail room\'s real door, on the side wall it moved to with the rotation', () => {
    expect(doors.length).toBeGreaterThan(0);
    const spot = mailSignSpot(MAIN)!;
    expect(spot).toBeDefined();
    expect(spot.sprite).toBe('iso-sign-mail-x');
    expect(spot.y).toBe(Math.min(...doors.map((d) => d.y)));
    // Off the wall's outer (lobby) face, out into the room it names the door to
    expect(spot.x).toBeGreaterThan(doors[0]!.x + 0.5);
    expect(spot.x).toBeLessThan(doors[0]!.x + 1.5);
    expect(SPRITES.get('iso-sign-mail-x')).toBeDefined();
  });

  it('still hangs off a back-wall door when a plan puts the mail room\'s door there', () => {
    const plan = { ...MAIN, doorways: [{ x: 3, y: mail.y - 1 }, { x: 4, y: mail.y - 1 }] };
    const spot = mailSignSpot(plan)!;
    expect(spot.sprite).toBe('iso-sign-mail');
    expect(spot.x).toBe(5);
  });

  it('hangs no sign when the mail room has no door', () => {
    expect(mailSignSpot({ ...MAIN, doorways: [] })).toBeUndefined();
  });
});
