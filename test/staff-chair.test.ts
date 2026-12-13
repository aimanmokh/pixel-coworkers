import { describe, expect, it } from 'vitest';
import { expandPiece } from '../src/core/pieces';
import { ROTATIONS } from '../src/core/layout-doc';
import type { FloorPlan } from '../src/core/floorplan';
import { MAIN } from '../src/core/floors/main';
import { staffChair, staffFacing } from '../src/web/iso-lobby';

/** The receptionist and the clerks are found from their desks in any rotation, facing the desk. */
describe('staff at turned desks', () => {
  it.each(ROTATIONS)('finds the chair of a reception desk turned %i and faces the desk', (rot) => {
    const parts = expandPiece({ kind: 'reception', x: 10, y: 10, ...(rot ? { rot } : {}) });
    const plan: FloorPlan = { ...MAIN, furniture: [...parts.furniture] };
    const chair = staffChair(plan, 'reception');
    expect(chair).toBeDefined();
    const desk = plan.furniture.find((f) => f.kind === 'reception')!.rect;
    const face = staffFacing(desk, chair!.rect);
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[face];
    const ahead = { x: chair!.rect.x + dx!, y: chair!.rect.y + dy! };
    expect(ahead.x >= desk.x && ahead.x < desk.x + desk.w && ahead.y >= desk.y && ahead.y < desk.y + desk.h).toBe(true);
  });
});
