import { describe, expect, it } from 'vitest';
import { sortItems, type Item } from '../src/web/iso-proj';

const item = (name: string, box: [number, number, number, number], depth = box[2] - 1 + box[3] - 1 + 0.9): Item & { name: string } => ({
  name,
  box,
  depth,
  draw: () => undefined,
});
const order = (items: (Item & { name: string })[]): string[] => sortItems(items).map((i) => (i as Item & { name: string }).name);

describe('iso painter order', () => {
  it('draws a person standing in front of a wide shelf after the shelf', () => {
    const shelf = item('shelf', [2, 2, 6, 3]);
    const person = item('person', [3.05, 3.05, 3.95, 3.95], 7);
    expect(order([shelf, person])).toEqual(['shelf', 'person']);
  });

  it('draws a person on the far side of a meeting table before the table', () => {
    const table = item('table', [17, 19, 20, 21]);
    const north = item('north', [17.05, 18.05, 17.95, 18.95], 36);
    const south = item('south', [17.05, 21.05, 17.95, 21.95], 39);
    expect(order([south, table, north])).toEqual(['north', 'table', 'south']);
  });
});
