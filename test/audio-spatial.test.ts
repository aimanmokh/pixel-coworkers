import { describe, expect, it } from 'vitest';
import { screenOffset, spatialMix, zoomGain, ZOOM_FULL, ZOOM_SILENT, type AudioView } from '../src/web/audio/spatial';

/** A 1000×600 stage at fit scale 2: world (x, y) lands at (2x, 2y). */
const view = (scale = 2, centre: [number, number] = [250, 150]): AudioView => ({
  scale,
  fitScale: 2,
  width: 1000,
  height: 600,
  ox: 500 - centre[0] * scale,
  oy: 300 - centre[1] * scale,
  project: (x, y) => [x, y],
});

describe('spatial voice', () => {
  it('measures where a point sits on screen, -1..1 across each axis', () => {
    expect(screenOffset(view(), 250, 150)).toEqual([0, 0]);
    expect(screenOffset(view(), 500, 150)[0]).toBeCloseTo(1);
    expect(screenOffset(view(), 0, 0)).toEqual([-1, -1]);
  });

  it('is loudest on screen near the centre and quieter toward the edge', () => {
    const zoomed = view(4);
    const centre = spatialMix(zoomed, { x: 250, y: 150 }, 'world');
    const edge = spatialMix(zoomed, { x: 360, y: 150 }, 'world');
    expect(centre.gain).toBeCloseTo(1);
    expect(edge.gain).toBeGreaterThan(0);
    expect(edge.gain).toBeLessThan(centre.gain);
  });

  it('pans with the screen x', () => {
    const zoomed = view(4);
    expect(spatialMix(zoomed, { x: 200, y: 150 }, 'world').pan).toBeLessThan(0);
    expect(spatialMix(zoomed, { x: 300, y: 150 }, 'world').pan).toBeGreaterThan(0);
    expect(Math.abs(spatialMix(zoomed, { x: 250, y: 150 }, 'world').pan)).toBe(0);
  });

  it('is silent off screen', () => {
    expect(spatialMix(view(4), { x: 900, y: 150 }, 'world').gain).toBe(0);
    expect(spatialMix(view(4), { x: 250, y: -400 }, 'bed').gain).toBe(0);
  });

  it('keeps only beds and status cues when zoomed out', () => {
    const out = view(2 * ZOOM_SILENT * 0.9);
    expect(spatialMix(out, { x: 250, y: 150 }, 'world').gain).toBe(0);
    expect(spatialMix(out, { x: 250, y: 150 }, 'bed').gain).toBeGreaterThan(0.9);
    expect(spatialMix(out, { x: 250, y: 150 }, 'status').gain).toBe(1);
  });

  it('plays status cues at full level wherever they are, panned only when on screen', () => {
    expect(spatialMix(view(4), { x: 9999, y: 150 }, 'status')).toEqual({ gain: 1, pan: 0 });
    expect(spatialMix(view(4), { x: 300, y: 150 }, 'status').pan).toBeGreaterThan(0);
    expect(spatialMix(view(4), null, 'status')).toEqual({ gain: 1, pan: 0 });
  });

  it('plays beds without a place everywhere, and world sounds without a place nowhere', () => {
    expect(spatialMix(view(), null, 'bed')).toEqual({ gain: 1, pan: 0 });
    expect(spatialMix(view(), null, 'world').gain).toBe(0);
  });

  it('fades world sounds in between zoomed-out and close-up', () => {
    expect(zoomGain(ZOOM_SILENT)).toBe(0);
    expect(zoomGain(ZOOM_FULL)).toBe(1);
    expect(zoomGain(1)).toBeGreaterThan(0);
    expect(zoomGain(1)).toBeLessThan(1);
    expect(zoomGain(10)).toBe(1);
  });
});
