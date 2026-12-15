import { clampCentre, easeTo, fitScale, fitWithin, FOLLOW_ZOOM, followCentre, followScale, growBy, lowestScale, MIN_SCALE, openAround, nextFollowZoom, offsetOf, panBy, passedThreshold, takingIn, toAuto, usableInsets, wheelFactor, zoomAbout, type Cam, type Insets, type Rect } from './camera';
import { cameraLabel } from './camera-label';
import { editorSubject, FrameHold, framedSubject, onEditorFrame } from './editor-frame';
import { stageCover } from './stage-cover';
import { insetsOf, visibleStageRect } from './visible-stage';

/**
 * User control of the iso camera: wheel and pinch zoom toward the cursor, middle-drag to move the
 * camera (everywhere, the layout editor included), left-drag in the normal view (a plain click
 * still selects), Space+drag in the editor, one-finger drag and two-finger pinch on touch,
 * WASD and arrow keys. Any of these switches to Manual; the indicator (or 1) returns to Auto.
 */

const STORE = 'bullpen.camera';
const KEY_STEP = 64;
const KEY_ZOOM = 1.25;
const FOLLOW_EASE = 1.5;
/** Scene pixels kept round the building when the editor frames it (the street is not what you edit). */
const EDIT_PAD = 24;
const NO_INSETS: Insets = { l: 0, t: 0, r: 0, b: 0 };

export interface CameraHost {
  readonly stage: HTMLCanvasElement;
  readonly indicator: HTMLButtonElement;
  /** The layout editor is open (left-drag moves furniture there; arrows nudge it). */
  editing(): boolean;
  /** The building plus a tile of pavement (fit framing), the building alone (pan clamp), and the whole scene. */
  frames(): { readonly fit: Rect; readonly building: Rect; readonly scene: Rect };
  /** The part of the stage not under the drawer, the banner, the editor's panels or an overlay (device px; visible-stage.ts by default): a followed person is centred in it, and the office framed in it while the editor or an overlay is up. */
  visible?(): Rect;
}

interface Press {
  readonly id: number;
  x: number;
  y: number;
  readonly startX: number;
  readonly startY: number;
  dragging: boolean;
}

const centreOf = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];

export class CameraControl {
  private cam: Cam;
  private readonly presses = new Map<number, Press>();
  private pinchGap = 0;
  private space = false;
  private dragged = false;
  /** Following someone the user clicked: zoomed in, in Auto, until they take the camera back. */
  private tracking = false;
  /** Who the camera follows, for the badge. */
  private trackName = '';
  /** How far in a follow is zoomed (a multiple of the fit); wheel, pinch and keys change it without ending the follow. */
  private followZoom = FOLLOW_ZOOM;
  /** The camera as it was when the layout editor opened, put back when it closes. */
  private beforeEditing: Cam | null = null;
  /** What the editor's panels or a page overlay (the welcome) hide of the stage this frame; none otherwise (visible-stage.ts). */
  private insets: Insets = NO_INSETS;
  /** The editor's framing, measured when the editor asks (editor-frame.ts) and then held while panels change size. */
  private readonly editorFrame = new FrameHold<{ scale: number; cx: number; cy: number }>();

  constructor(private readonly host: CameraHost) {
    this.cam = this.load();
    this.listen();
    host.indicator.addEventListener('click', () => this.auto());
    onEditorFrame(() => this.reframeEditor());
    this.paintIndicator();
  }

  get mode(): Cam['mode'] {
    return this.cam.mode;
  }

  /** Scale and offset for this frame (device pixels). */
  view(stageW: number, stageH: number): { scale: number; ox: number; oy: number } {
    const { ox, oy } = offsetOf(this.cam, stageW, stageH);
    return { scale: this.cam.scale, ox, oy };
  }

  /** Auto mode eases to the fit framing, or to `follow` (a scene point) while following someone; zoomed in while tracking. */
  tick(dt: number, follow: readonly [number, number] | null): void {
    const { stage } = this.host;
    // measured every frame, even in Manual: it also centres the "needs you" banner over the view
    const visible = this.host.visible?.() ?? visibleStageRect(stage);
    // the plain overview keeps the whole stage, so it does not re-zoom as the banner comes and goes
    this.insets = this.host.editing() || stageCover() ? insetsOf(stage.width, stage.height, visible) : NO_INSETS;
    this.watchEditor();
    if (this.cam.mode !== 'auto') return;
    if (this.beforeEditing) return this.easeToEditorFit(dt);
    const { fit } = this.host.frames();
    const framed = fitWithin(stage.width, stage.height, this.insets, fit);
    const base = follow ? fitScale(stage.width, stage.height, fit) : framed.scale;
    const target = this.tracking && follow ? followScale(base, this.followZoom) : base;
    const [tx, ty] = follow ? followCentre(follow, target, stage.width, stage.height, visible) : [framed.cx, framed.cy];
    const k = Math.min(1, dt * FOLLOW_EASE);
    const eased = { ...this.cam, scale: easeTo(this.cam.scale, target, k), cx: easeTo(this.cam.cx, tx, k), cy: easeTo(this.cam.cy, ty, k) };
    // The boss may be out on the street: centre on them there, and ease back without a jump afterwards
    this.cam = this.clamped(eased, [[this.cam.cx, this.cam.cy], ...(follow ? [follow] : [])]);
  }

  /**
   * Opening the layout editor frames the building in the room its panels leave; closing it puts
   * the camera back as it was, so a zoom made while editing does not stay behind.
   */
  private watchEditor(): void {
    const editing = this.host.editing();
    if (editing && !this.beforeEditing) {
      this.beforeEditing = this.cam;
      this.set({ ...this.cam, mode: 'auto' });
      this.editorFrame.request();
    } else if (!editing && this.beforeEditing) {
      const back = this.beforeEditing;
      this.beforeEditing = null;
      this.set(back);
    }
  }

  private easeToEditorFit(dt: number): void {
    const target = this.editorFrame.target(dt, () => this.editorFit());
    const k = Math.min(1, dt * FOLLOW_EASE * 2);
    this.cam = this.clamped({ ...this.cam, scale: easeTo(this.cam.scale, target.scale, k), cx: easeTo(this.cam.cx, target.cx, k), cy: easeTo(this.cam.cy, target.cy, k) });
  }

  /** The building framed in the part of the stage the editor's panels leave free. */
  private editorFit(): { scale: number; cx: number; cy: number } {
    const { stage } = this.host;
    // a reshaped draft is drawn as a plan over the saved office: frame both (a template, a resize)
    const b = framedSubject(this.host.frames().building, editorSubject());
    const around = { x: b.x - EDIT_PAD, y: b.y - EDIT_PAD, w: b.w + 2 * EDIT_PAD, h: b.h + 2 * EDIT_PAD };
    return fitWithin(stage.width, stage.height, this.insets, around);
  }

  /** The editor asked to frame the building again (template, turn, resize, or a fit key). */
  private reframeEditor(): void {
    if (!this.beforeEditing) return;
    this.tracking = false;
    this.set({ ...this.cam, mode: 'auto' });
    this.editorFrame.request();
  }

  /** Follow the clicked person: back to Auto, zooming in; zooming keeps the follow, a pan ends it. */
  track(name = ''): void {
    if (this.cam.mode === 'manual') this.set({ ...this.cam, mode: 'auto' });
    this.tracking = true;
    this.trackName = name;
    this.followZoom = FOLLOW_ZOOM;
    this.paintIndicator();
  }

  untrack(): void {
    if (!this.tracking) return;
    this.tracking = false;
    this.paintIndicator();
  }

  /** Following someone (the one named, if given). */
  isTracking(name = this.trackName): boolean {
    return this.tracking && this.trackName === name;
  }

  /** True once after a press that turned into a drag, so the click that ends it selects nothing. */
  consumeClick(): boolean {
    const was = this.dragged;
    this.dragged = false;
    return was;
  }

  auto(): void {
    if (this.beforeEditing) return this.reframeEditor();
    this.tracking = false;
    const { stage } = this.host;
    const { fit } = this.host.frames();
    const [cx, cy] = centreOf(fit);
    this.set(toAuto(this.cam, { scale: fitScale(stage.width, stage.height, fit), cx, cy }));
  }

  /** Fit the building in Manual mode (key 0). */
  fit(): void {
    if (this.beforeEditing) return this.reframeEditor();
    this.auto();
    this.set({ ...this.cam, mode: 'manual' });
  }

  /** Centre on a scene point (N: whoever needs you). In Auto the follow does this; in Manual we pan there. */
  lookAt(x: number, y: number): void {
    if (this.cam.mode === 'manual') this.set({ ...this.cam, cx: x, cy: y });
  }

  zoomStep(dir: 1 | -1): void {
    if (this.zoomFollow(dir > 0 ? KEY_ZOOM : 1 / KEY_ZOOM)) return;
    const { stage } = this.host;
    this.set(zoomAbout(this.cam, dir > 0 ? KEY_ZOOM : 1 / KEY_ZOOM, stage.width / 2, stage.height / 2, stage.width, stage.height));
  }

  /** WASD and arrows in the normal view; none of them pan while the layout editor is open. Returns whether the key was used. */
  panKey(key: string): boolean {
    const arrows: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const wasd: Record<string, [number, number]> = { a: [1, 0], d: [-1, 0], w: [0, 1], s: [0, -1] };
    // In the editor W and D pick tools and the arrows nudge, so the keys do not pan there at all
    const dir = this.host.editing() ? undefined : (wasd[key] ?? arrows[key]);
    if (!dir) return false;
    const step = KEY_STEP * (window.devicePixelRatio || 1);
    this.set(panBy(this.cam, dir[0] * step, dir[1] * step));
    return true;
  }

  private set(next: Cam): void {
    const before = this.cam.mode;
    if (next.mode === 'manual') this.tracking = false;
    this.cam = this.clamped(next);
    localStorage.setItem(STORE, JSON.stringify(this.cam));
    localStorage.setItem('bullpen.zoom', this.cam.mode === 'auto' ? '0' : String(this.cam.scale));
    if (before !== this.cam.mode) this.paintIndicator();
  }

  /**
   * Keep the view on the scene and never zoom out past its width. While the editor's panels or a
   * page overlay cover the stage's edges, the scene only has to fill the part they leave free. The
   * centre stays over the building, or reaches out to `also` (someone followed outside).
   */
  private clamped(c: Cam, also: readonly (readonly [number, number])[] = []): Cam {
    const { stage } = this.host;
    const { building, scene: whole, fit } = this.host.frames();
    // in the editor only the building has to stay in view: zooms stay anchored and panels may change size (R1, R3)
    const scene = this.beforeEditing ? openAround(whole, Math.max(stage.width, stage.height) / MIN_SCALE) : whole;
    const ins = usableInsets(stage.width, stage.height, this.insets);
    const [w, h] = [stage.width - ins.l - ins.r, stage.height - ins.t - ins.b];
    const scale = Math.max(c.scale, lowestScale(w, scene, fitScale(w, h, fit)));
    return clampCentre({ ...c, scale }, stage.width, stage.height, growBy(scene, ins, scale), takingIn(building, also));
  }

  private load(): Cam {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Cam | null;
      if (saved && (saved.mode === 'auto' || saved.mode === 'manual') && [saved.scale, saved.cx, saved.cy].every(Number.isFinite)) return saved;
    } catch {
      // A broken saved camera just starts in Auto.
    }
    const [cx, cy] = centreOf(this.host.frames().fit);
    return { mode: 'auto', scale: 1, cx, cy };
  }

  private paintIndicator(): void {
    const b = this.host.indicator;
    const manual = this.cam.mode === 'manual';
    b.dataset.mode = this.cam.mode;
    b.setAttribute('aria-pressed', String(!manual));
    b.dataset.tracking = String(this.tracking && !manual);
    b.querySelector('[data-cam-label]')!.textContent = cameraLabel(this.cam.mode, this.tracking && !manual, this.trackName);
  }

  /* -------------------------------------------------------------- input */

  private listen(): void {
    const { stage } = this.host;
    stage.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    stage.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault());
    stage.addEventListener('auxclick', (e) => e.button === 1 && e.preventDefault());
    stage.addEventListener('pointerdown', (e) => this.down(e), { capture: true });
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('keydown', (e) => e.key === ' ' && this.host.editing() && !isTyping(e) && ((this.space = true), e.preventDefault()));
    window.addEventListener('keyup', (e) => e.key === ' ' && (this.space = false));
    window.addEventListener('blur', () => (this.space = false));
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault();
    const dpr = window.devicePixelRatio || 1;
    const delta = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
    if (this.zoomFollow(wheelFactor(delta, e.ctrlKey))) return;
    const { stage } = this.host;
    this.set(zoomAbout(this.cam, wheelFactor(delta, e.ctrlKey), e.offsetX * dpr, e.offsetY * dpr, stage.width, stage.height));
  }

  /** While following in Auto, a zoom changes how close the follow is and keeps it going. */
  private zoomFollow(factor: number): boolean {
    if (!this.tracking || this.cam.mode !== 'auto') return false;
    this.followZoom = nextFollowZoom(this.followZoom, factor);
    return true;
  }

  /** Which presses move the camera: middle always; left outside the editor (after the threshold) or with Space held; touch. */
  private pans(e: PointerEvent): 'now' | 'after-threshold' | null {
    if (e.pointerType === 'touch') return 'after-threshold';
    if (e.button === 1) return 'now';
    if (e.button !== 0) return null;
    if (this.host.editing()) return this.space ? 'now' : null;
    return 'after-threshold';
  }

  private down(e: PointerEvent): void {
    this.dragged = false;
    const how = this.pans(e);
    if (!how) return;
    if (how === 'now') {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    this.presses.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, dragging: how === 'now' });
    if (this.presses.size === 2) this.pinchGap = this.gap();
  }

  private move(e: PointerEvent): void {
    const p = this.presses.get(e.pointerId);
    if (!p) return;
    const dpr = window.devicePixelRatio || 1;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.presses.size === 2) return this.pinch(dpr);
    if (!p.dragging && passedThreshold(e.clientX - p.startX, e.clientY - p.startY)) {
      p.dragging = true;
      this.set(panBy(this.cam, (e.clientX - p.startX) * dpr, (e.clientY - p.startY) * dpr));
      return;
    }
    if (p.dragging) this.set(panBy(this.cam, dx * dpr, dy * dpr));
  }

  private gap(): number {
    const [a, b] = [...this.presses.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private pinch(dpr: number): void {
    const [a, b] = [...this.presses.values()];
    const now = this.gap();
    if (!a || !b || this.pinchGap <= 0 || now <= 0) return;
    const r = this.host.stage.getBoundingClientRect();
    const mx = ((a.x + b.x) / 2 - r.left) * dpr;
    const my = ((a.y + b.y) / 2 - r.top) * dpr;
    if (!this.zoomFollow(now / this.pinchGap)) this.set(zoomAbout(this.cam, now / this.pinchGap, mx, my, this.host.stage.width, this.host.stage.height));
    this.pinchGap = now;
    a.dragging = b.dragging = true;
  }

  private up(e: PointerEvent): void {
    const p = this.presses.get(e.pointerId);
    if (!p) return;
    if (p.dragging) this.dragged = true;
    this.presses.delete(e.pointerId);
    this.pinchGap = this.presses.size === 2 ? this.gap() : 0;
  }
}

function isTyping(e: KeyboardEvent): boolean {
  return !!(e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]');
}
