import { describe, expect, it } from 'vitest';
import { clampCentre, growBy, offsetOf, openAround, zoomAbout, type Cam } from '../src/web/camera';
import { FRAME_SETTLE_S, FrameHold, framedSubject, onEditorFrame, planBounds, requestEditorFrame } from '../src/web/editor-frame';

describe('the editor frames the building only when asked (R1)', () => {
  it('follows the panels while a request settles, then holds the target when a panel changes size', () => {
    const hold = new FrameHold<number>();
    hold.request();
    expect(hold.target(0.1, () => 1)).toBe(1);
    expect(hold.target(0.1, () => 2)).toBe(2);
    expect(hold.target(FRAME_SETTLE_S, () => 3)).toBe(3);
    // the problems panel opens: the measured target changes, the camera's does not
    expect(hold.target(0.016, () => 4)).toBe(3);
    expect(hold.target(0.016, () => 5)).toBe(3);
  });

  it('measures again on the next request (a template switch, a turn, a resize, an explicit fit)', () => {
    const hold = new FrameHold<number>();
    hold.request();
    hold.target(1, () => 1);
    hold.request();
    expect(hold.target(1, () => 7)).toBe(7);
    expect(hold.target(1, () => 8)).toBe(7);
  });

  it('passes requests to whoever listens', () => {
    let n = 0;
    const off = onEditorFrame(() => n++);
    requestEditorFrame();
    off();
    requestEditorFrame();
    expect(n).toBe(1);
  });
});

describe('the first wheel zoom in the editor keeps the point under the cursor (R3)', () => {
  // the numbers measured in the browser: the editor's framing shows sky above the scene
  const STAGE = { w: 1060, h: 849 };
  const SCENE = { x: 0, y: 0, w: 1584, h: 822 };
  const BUILDING = { x: 416, y: 88, w: 1120, h: 624 };
  const INSETS = { l: 62, t: 64, r: 306, b: 110 };
  const framed: Cam = { mode: 'auto', scale: 0.5925, cx: 1181.9, cy: 291.1 };
  const under = (c: Cam, px: number, py: number): [number, number] => {
    const { ox, oy } = offsetOf(c, STAGE.w, STAGE.h);
    return [(px - ox) / c.scale, (py - oy) / c.scale];
  };

  it('does not push the view down to hide the sky the framing already showed', () => {
    const zoomed = zoomAbout(framed, 1.43, 400, 399, STAGE.w, STAGE.h);
    const kept = clampCentre(zoomed, STAGE.w, STAGE.h, growBy(openAround(SCENE, 4000), INSETS, zoomed.scale), BUILDING);
    const [bx, by] = under(framed, 400, 399);
    const [ax, ay] = under(kept, 400, 399);
    expect(Math.abs(ax - bx)).toBeLessThan(2);
    expect(Math.abs(ay - by)).toBeLessThan(2);
  });

  it('leaves the framing where it is when the problems panel collapses', () => {
    const shut = { ...INSETS, b: 30 };
    const c = clampCentre(framed, STAGE.w, STAGE.h, growBy(openAround(SCENE, 4000), shut, framed.scale), BUILDING);
    expect(c).toEqual(framed);
  });

  it('still keeps the centre of the view over the building', () => {
    const lost = clampCentre({ ...framed, cx: -9000, cy: 9000 }, STAGE.w, STAGE.h, growBy(openAround(SCENE, 4000), INSETS, framed.scale), BUILDING);
    expect(lost.cx).toBe(BUILDING.x);
    expect(lost.cy).toBe(BUILDING.y + BUILDING.h);
  });
});

describe('a template switch frames the new plan too, not only the saved building', () => {
  it('frames the saved building and the draft plan together', () => {
    const building = { x: 400, y: 80, w: 1100, h: 600 };
    expect(framedSubject(building, null)).toEqual(building);
    expect(framedSubject(building, { x: 300, y: 200, w: 1500, h: 300 })).toEqual({ x: 300, y: 80, w: 1500, h: 600 });
  });

  it('measures the plan on the canvas from its outline', () => {
    const proj = { tilePolygon: (x: number, y: number, w: number, h: number): [number, number][] => [[x * 10, y * 10], [(x + w) * 10, y * 10], [(x + w) * 10, (y + h) * 10], [x * 10, (y + h) * 10]] };
    expect(planBounds(proj, [{ x: 0, y: 0, w: 2, h: 1 }, { x: 1, y: 1, w: 3, h: 2 }])).toEqual({ x: 0, y: 0, w: 40, h: 30 });
  });
});
