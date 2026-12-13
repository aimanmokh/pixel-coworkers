import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { snapshotName } from '../src/web/snapshot-name';

describe('snapshot file name (1.0.1)', () => {
  let tz: string | undefined;
  beforeEach(() => {
    tz = process.env.TZ;
    process.env.TZ = 'Asia/Kuala_Lumpur';
  });
  afterEach(() => {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  });

  it('stamps the local date and time, not UTC', () => {
    const at = new Date(Date.UTC(2026, 11, 13, 20, 10));
    expect(snapshotName(at)).toBe('pixel-coworkers-202612140410.png');
  });

  it('pads single-digit months, days, hours and minutes', () => {
    const at = new Date(Date.UTC(2026, 0, 1, 0, 5));
    expect(snapshotName(at)).toBe('pixel-coworkers-202601010805.png');
  });
});
