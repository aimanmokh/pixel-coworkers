import { describe, expect, it } from 'vitest';
import { followCentre, offsetOf } from '../src/web/camera';
import { cutBy, insetsOf, visibleArea } from '../src/web/visible-stage';

const STAGE = { left: 0, top: 50, right: 1100, bottom: 900 };

describe('the part of the stage you can see', () => {
  it('is the whole stage with nothing over it', () => {
    expect(visibleArea(STAGE, [])).toEqual(STAGE);
  });

  it('stops at the open drawer down the right-hand side', () => {
    const drawer = { left: 540, top: 50, right: 1100, bottom: 900 };
    expect(visibleArea(STAGE, [drawer])).toEqual({ ...STAGE, right: 540 });
  });

  it('starts below a banner or a minimised drawer bar across the top', () => {
    const banner = { left: 400, top: 62, right: 540, bottom: 92 };
    const bar = { left: 700, top: 50, right: 1100, bottom: 100 };
    expect(visibleArea(STAGE, [banner])).toEqual({ ...STAGE, top: 92 });
    expect(visibleArea(STAGE, [bar])).toEqual({ ...STAGE, top: 100 });
  });

  it('ignores whatever is not over the stage', () => {
    expect(visibleArea(STAGE, [{ left: 1100, top: 50, right: 1440, bottom: 900 }])).toEqual(STAGE);
  });
});

describe('following someone with the drawer open', () => {
  it('puts them in the middle of what is visible, not of the whole stage', () => {
    const visible = { x: 0, y: 92, w: 540, h: 758 };
    const scale = 2;
    const [cx, cy] = followCentre([300, 200], scale, 1100, 850, visible);
    const { ox, oy } = offsetOf({ mode: 'auto', scale, cx, cy }, 1100, 850);
    expect(Math.abs(ox + 300 * scale - 270)).toBeLessThanOrEqual(1);
    expect(Math.abs(oy + 200 * scale - 471)).toBeLessThanOrEqual(1);
  });

  it('is the plain centre when the whole stage shows', () => {
    expect(followCentre([300, 200], 2, 1100, 850, { x: 0, y: 0, w: 1100, h: 850 })).toEqual([300, 200]);
  });
});

describe('one visible stage for the drawer, the editor panels and the welcome', () => {
  const drawer = { left: 540, top: 50, right: 1100, bottom: 900 };

  it('takes the editor panels off as well as the drawer, keeping the deeper edge', () => {
    const panels = { l: 70, t: 40, r: 320, b: 100 };
    expect(cutBy(visibleArea(STAGE, [drawer]), STAGE, [panels])).toEqual({ left: 70, top: 90, right: 540, bottom: 800 });
  });

  it('takes a welcome dialog off the bottom', () => {
    expect(cutBy(STAGE, STAGE, [{ l: 0, t: 0, r: 0, b: 340 }])).toEqual({ ...STAGE, bottom: 560 });
  });

  it('is unchanged by no bands', () => {
    expect(cutBy(STAGE, STAGE, [])).toEqual(STAGE);
  });

  it('turns back into the insets the camera frames with', () => {
    expect(insetsOf(1100, 850, { x: 70, y: 40, w: 470, h: 710 })).toEqual({ l: 70, t: 40, r: 560, b: 100 });
  });
});
