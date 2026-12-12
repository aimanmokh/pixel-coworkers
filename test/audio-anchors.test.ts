import { describe, expect, it } from 'vitest';
import '../src/core/layout-register';
import { ANCHOR_IDS, anchorPoint } from '../src/web/audio/anchors';
import { SOUND_IDS, SOUNDS } from '../src/web/audio/manifest';
import { ISO_H, ISO_W, projectWorld } from '../src/web/iso-proj';

describe('sound anchors', () => {
  it('finds every place sounds come from, inside the drawn scene', () => {
    for (const id of ANCHOR_IDS) {
      const at = anchorPoint(id);
      expect(at, id).not.toBeNull();
      const [x, y] = projectWorld(at!.x, at!.y);
      expect(x >= 0 && x <= ISO_W && y >= 0 && y <= ISO_H, `${id} at ${x},${y}`).toBe(true);
    }
  });

  it('only names anchors that exist', () => {
    for (const id of SOUND_IDS) {
      const at = SOUNDS[id].at;
      if (at !== null && at !== 'source') expect(ANCHOR_IDS, id).toContain(at);
    }
  });
});
