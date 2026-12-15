import type { FloorPlan } from '../core/floorplan';
import { TILE, type Dir, type Furniture, type FurnitureKind } from '../core/office';
import { FRAME } from '../core/building';
import { drawSprite, frameCount, hasSprite, type DrawOptions, type Recolor } from './atlas';
import type { Character } from './character';
import type { OfficeDog } from './dog';
import type { Vehicle } from './traffic';
import { windAt } from './anime-life/engine';
import { LIFE } from './anime-life/stage';
import { drawIsoPerson } from './iso-person';
import { drawsAnime } from './people/pack-draw';
import { drawDoorPost, podDoorPosts } from './pod-door';
import { bossChairShift, chairDepth, chairFamily, chairPose, chairRecolor, deskView, furnitureSprite, runAxis, turnedLook } from './iso-furniture';
import { drawTerraceLights, pergolaItems } from './iso-terrace';
import { canteenFrame, canteenRecolor, drawPropExtras, parasolItems } from './iso-canteen';
import { vendingFrame } from './canteen-life';
import { drawBox, fitPicture, groundPoint, isoPoint, ISO_H, ISO_W, projectWorld, sortItems, type Block, type Item } from './iso-proj';
import { drawGround, drawPrecipitation } from './iso-outside';
import { groundWeatherAt } from './ground-weather';
import { QUIET_STREET, type StreetLife } from './street-state';
import { drawSkyLife } from './sky-life';
import { streetItems } from './iso-street';
// Stream B lighting hooks (docs/JUDGE-REVIEW.md B1): sky, ground light, night ambient and pools.
import { drawSkyB } from './iso-sky';
import { drawIndoorAmbient, drawIndoorLight, drawIndoorMask, indoorMaskKey, drawOutside, gradeOpenAirFloor, lightGround } from './iso-light';
import { sceneGrade, type SceneGrade } from './scene-grade';
import { drawCachedSky, finishGrade, gradeTarget } from './grade-layer';
import { sceneMonth } from './season';
import { timed } from './frame-probe';
import { resetBoardOcclusion, trackBoardOcclusion } from './board-occluder';
import { drawOfficeItems, drawPanes, paneItems } from './iso-panes';
import { drawRoomDecals, roomPlateItems } from './room-decals';
import { chairShift, drawLife, lifeFrame, updateLife } from './room-life';
import type { Weather } from './weather';
import { sceneWeather, sceneWetness } from './scene-clock';
/** The weather the scene shows now (scene-clock.ts: the URL, the Scene settings, else the date's). */
export { sceneWeather };
import { doorTiles, drawFloor, drawSlabs, drawThresholds, drawLeftWallDecor, leftWindowAt, drawWallDecor, leftDecorBox, interiorRuns, interiorWallItems, facadeSpill, outerLowRuns, outerWallItems, roomsInUse, sillItems } from './iso-shell';
import { drawFeetShadow, drawStaticShadows, drawStatusGlow } from './iso-shadows';
import { weatherNow } from './weather';
import { BOSS_PALETTE, type Pose } from './person';
import { bossDress } from './people/boss-look';
import { blinking } from '../core/mood';
import { isNight, type WorldState } from './world';
import { shownPlan, shownVersion, signsVersion } from './shown-plan';
import { CachedLayer, groundKey } from './ground-layer';
import { bossWalkItems } from './iso-boss';
import { layerAt, splitOutdoors, type Walker } from './outdoor-items';
import { armchairLook, bossReaction, drawBackroomGlow, drawBackroomProps, rugLook } from './iso-backrooms';
import { spineSignItems } from './spine-signs';
import { drawDaylight, drawLobbyOverlay, drawSwayingPlant, isLobbyRoom, lobbyDrawOptions, lobbyFrame, mailSignItems, matItem, entranceMatItem, receptionistItems, revolvingDoorItems, roomAt, staffChairFace } from './iso-lobby';
import { canShowThrough } from './iso-fade';
import { STAND_PX } from '../core/room-sign-cover';
import { beginXray, drawXray, markDrawn, type XrayTarget } from './iso-xray';
import { glowItem } from './iso-panes';
import { riseAbove } from './atlas';
import { deskChairBack, hasDeskFinish, terminalFrame } from './eng-detail';
import { deskSpot, drawBinPapers, drawDeskExtras, rackFrameOf, serverDoorItems, terminalVerdict } from './eng-room';

export { ISO_H, ISO_W, isoPoint, projectWorld } from './iso-proj';

/**
 * Isometric view of the office building: sky and street, the closed ground floor,
 * and the open office floor above it. The grid, characters and furniture are
 * the same as the plan in core/office; only the drawing is projected 2:1.
 */

const BLOCKS: Partial<Record<FurnitureKind, Block>> = {
  desk: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  shelf: { top: '#8a6142', left: '#6b4a33', right: '#4e3524', height: 34 },
  cabinet: { top: '#b9c0cc', left: '#8d95a6', right: '#6d7486', height: 30 },
  terminal: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  rack: { top: '#4c4566', left: '#2d2a38', right: '#1f1c28', height: 40 },
  plant: { top: '#5fb36f', left: '#3f8f55', right: '#2e6e3f', height: 22 },
  bossDesk: { top: '#7a5038', left: '#5b3a29', right: '#432a1d', height: 13 },
  archive: { top: '#d9a46b', left: '#c08a52', right: '#9c6b3c', height: 12 },
  mail: { top: '#a87850', left: '#7d5a3c', right: '#5e4029', height: 12 },
  coffee: { top: '#b9bdc7', left: '#8a8f9c', right: '#6c7180', height: 14 },
  table: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 11 },
  bench: { top: '#b08a62', left: '#8d6b4a', right: '#6b4f36', height: 11 },
  coatrack: { top: '#7e573a', left: '#5e4029', right: '#4a3020', height: 26 },
  kiosk: { top: '#6b6380', left: '#4a4458', right: '#36314a', height: 14 },
  printer: { top: '#e2ded6', left: '#d4d0c8', right: '#a8a49c', height: 12 },
  easel: { top: '#f7f6f0', left: '#d9cfb8', right: '#b5a88c', height: 26 },
  glass: { top: '#cfe9f3', left: '#a8d4e4', right: '#8bbfd3', height: 30 },
  sofa: { top: '#4f6ea8', left: '#3f5a8c', right: '#30466e', height: 12 },
  fridge: { top: '#e8ecef', left: '#cfd5da', right: '#aab2ba', height: 34 },
  cooler: { top: '#cfe9f3', left: '#a8d4e4', right: '#8bbfd3', height: 24 },
};


function deskFrame(index: number, w: WorldState): number {
  const mode = w.screens.get(index)?.mode ?? 'off';
  return mode === 'code' || mode === 'term' ? 2 : mode === 'off' ? 0 : 1;
}

/** Which frame a stateful prop shows; undefined lets the sprite animate on its own clock. */
function stateFrame(f: Furniture, w: WorldState): number | undefined {
  const own = canteenFrame(f, w, sceneWeather);
  if (own !== null) return own;
  switch (f.kind) {
    case 'floorLamp':
      return isNight(w.hour) ? 1 : 0;
    case 'desk':
    case 'deskBack':
      return deskFrame(f.desk ?? 0, w);
    case 'tvStand':
      return lifeFrame(f) ?? (w.occupied.has(roomAt(shownPlan(), f.rect.x, f.rect.y) ?? '') ? 1 : 0);
    case 'terminal':
      return terminalFrame(w.terminalBusy, isNight(w.hour));
    case 'rack':
      return rackFrameOf(f, w);
    case 'cooler':
      return w.eng.inUse(f.rect) ? 1 : 0;
    case 'mail':
      return w.mailBusy ? 1 : 0;
    case 'archive':
      return w.archived > 0 && w.t % 20_000 < 2_000 ? 1 : 0;
    case 'coatrack':
      return Math.min(2, w.coats.length);
    case 'kiosk':
      return w.kioskBusy ? 1 : 0;
    case 'printer':
      return w.printBusy ? 1 + (Math.floor(w.t / 700) % 2) : 0;
    case 'easel':
      return lifeFrame(f) ?? (w.studioBusy ? 2 : 1);
    case 'sofa':
    case 'armchair':
      return 0;
    case 'reception':
      return 1;
    case 'beanbag':
      return (f.rect.x + f.rect.y) % 3;
    default:
      return undefined;
  }
}

/** Repeating segments (glass, benches, file cabinets): first, middle and last pieces along the sprite's own axis, mirrored when turned. */
function drawRun(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, sprite: string): void {
  const { x, y, w: fw, h: fh } = f.rect;
  const turned = f.kind === 'glass' ? undefined : turnedLook(f);
  const along = runAxis(sprite);
  const step = f.kind === 'cabinet' ? 2 : 1;
  const n = Math.max(fw, fh);
  const draw = (): void => {
    for (let i = 0; i < n; i += step) {
      const [sx, sy] = along === 'x' ? isoPoint(x + i, y) : isoPoint(x, y + i);
      const frame = f.kind === 'cabinet' ? (i === 0 && w.cabinetBusy ? 1 : 0) : i === 0 ? 1 : i === n - 1 ? 2 : 0;
      drawSprite(ctx, sprite, sx, sy, { frame, ...(turned ? { recolor: turned.recolor, recolorKey: turned.recolorKey } : {}) });
    }
  };
  if (turned) mirrored(ctx, isoPoint(x, y)[0] + turned.dx, draw);
  else draw();
}

/** Draw mirrored about the screen column `axis` (a turned piece and everything on it). */
function mirrored<T>(ctx: CanvasRenderingContext2D, axis: number, draw: () => T): T {
  ctx.save();
  ctx.translate(2 * axis, 0);
  ctx.scale(-1, 1);
  const out = draw();
  ctx.restore();
  return out;
}

function drawDogBed(ctx: CanvasRenderingContext2D, f: Furniture): void {
  drawSprite(ctx, 'iso-dog-bed', ...isoPoint(f.rect.x, f.rect.y));
}

/** The office dog: asleep in its bed, trotting about, or sitting by someone wagging its tail. */
function dogItem(dog: OfficeDog, now: number): Walker {
  const { x, y } = dog;
  return {
    at: [x, y],
    depth: x + y,
    box: [x - 0.3, y - 0.3, x + 0.3, y + 0.3],
    draw: (ctx) => {
      if (dog.state === 'sleep') {
        const [bx, by] = isoPoint(Math.floor(x), Math.floor(y));
        drawSprite(ctx, 'iso-dog-sleep', bx, by + 8, { t: now });
        return;
      }
      const [px, py] = projectWorld(dog.feet().x, dog.feet().y);
      drawFeetShadow(ctx, px, py, 14);
      const view = dog.dir === 'up' || dog.dir === 'left' ? 'ne' : 'se';
      const flip = dog.dir === 'left' || dog.dir === 'down';
      const name = dog.state === 'walk' ? `iso-dog-walk-${view}` : 'iso-dog-sit-se';
      drawSprite(ctx, name, Math.round(px), Math.round(py), dog.state === 'walk' ? { frame: dog.step, flip } : { t: now, flip });
    },
  };
}

function drawFurniture(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  const sprite = f.kind === 'glass' ? 'iso-glass' : furnitureSprite(f);
  if (sprite && hasSprite(sprite)) {
    if (f.kind === 'glass' || f.kind === 'bench' || f.kind === 'cabinet') return drawRun(ctx, f, w, sprite);
    if (f.kind === 'dogbed') return drawDogBed(ctx, f);
    if (drawPiece(ctx, f, w, sprite)) return;
  }
  const block = BLOCKS[f.kind];
  if (block) drawBox(ctx, f.rect.x, f.rect.y, f.rect.w, f.rect.h, block);
}

/** One piece as one sprite with its state, finish and overlays; a turned piece is all drawn mirrored. */
function drawPiece(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, sprite: string): boolean {
  const { x, y } = f.rect;
  const [ax, ay] = isoPoint(x, y);
  const room = roomAt(shownPlan(), x, y);
  const ours = isLobbyRoom(room);
  const frame = (ours ? lobbyFrame(f, w, room) : undefined) ?? stateFrame(f, w);
  const name = f.kind === 'plant' ? plantVariant(x, y) : sprite;
  if (f.kind === 'plant' && ours) {
    drawSwayingPlant(ctx, name, ax, ay, x, y, w.t);
    return true;
  }
  const paint = hasDeskFinish(f.kind) ? deskFinish() : f.kind === 'terminal' ? (terminalVerdict(w) ?? {}) : {};
  const base: DrawOptions = { ...(frame === undefined ? { t: w.t } : { frame }), ...paint, ...(f.kind === 'armchair' ? armchairLook(f, shownPlan()) : {}), ...(ours ? lobbyDrawOptions(f, w) : {}), ...canteenRecolor(f, sceneMonth()) };
  const turned = turnedLook(f, base.recolor);
  const painted = (o: DrawOptions): boolean => paintPiece(ctx, f, w, name, [ax, ay], o, ours ? room : null);
  if (!turned) return painted(base);
  return mirrored(ctx, ax + turned.dx, () => painted({ ...base, recolor: turned.recolor, recolorKey: `${base.recolorKey ?? ''}|${turned.recolorKey}` }));
}

function paintPiece(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, name: string, [ax, ay]: [number, number], look: DrawOptions, lobby: string | null): boolean {
  if (!drawSprite(ctx, name, ax, ay, look)) return false;
  if (lobby !== null) drawLobbyOverlay(ctx, f, ax, ay, w, lobby);
  if (hasDeskFinish(f.kind)) {
    const desk = { ...f, kind: deskView(f) };
    drawDeskClutter(ctx, f.desk ?? 0, desk.kind === 'deskBack', ax, ay, w);
    drawDeskExtras(ctx, desk, w, ax, ay);
  }
  if (f.kind === 'recycleBins') drawBinPapers(ctx, f, w, ax, ay);
  drawBackroomProps(ctx, f, ax, ay, w, shownPlan());
  drawPropExtras(ctx, f, w, ax, ay);
  drawLife(ctx, f, ax, ay);
  return true;
}

const tileHash = (x: number, y: number): number => (Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0) % 1000;

/** Each potted plant picks one of the plant designs, by its tile. */
function plantVariant(x: number, y: number): string {
  const names = ['iso-plant', 'iso-plant-2', 'iso-plant-3', 'iso-plant-4'].filter(hasSprite);
  return names[tileHash(x, y) % names.length] ?? 'iso-plant';
}

/** Desk clutter grows with work: a mug once someone sits there, papers while busy, notes and a second screen after a long spell or failures. */
function drawDeskClutter(ctx: CanvasRenderingContext2D, desk: number, back: boolean, ax: number, ay: number, w: WorldState): void {
  const mode = w.screens.get(desk)?.mode ?? 'off';
  const h = tileHash(desk, 7);
  const put: PutClutter = (name, spot, frame) => {
    const [dx, dy] = deskSpot(back, spot);
    if (hasSprite(name)) drawSprite(ctx, name, ax + dx, ay + dy, { frame });
  };
  if (mode === 'off') return drawOwnerTouch(put, h);
  const busy = w.busyDesks.has(desk);
  const papers = w.deskPapers.get(desk) ?? 0;
  // A second monitor faces its sitter: on a back-row desk it would turn its back to them.
  if (h % 3 === 0 && !back) put('iso-desk-monitor2', 'monitor2', deskFrame(desk, w));
  else if (h % 3 !== 2) put('iso-desk-succulent', 'succulent', 0);
  put('iso-desk-mug', 'mug', h % 3);
  if (busy || papers > 0) put('iso-desk-papers', 'papers', papers > 1 ? 1 : 0);
  if (papers > 0) put('iso-desk-notes', 'notes', h % 2);
}

type PutClutter = (name: string, spot: Parameters<typeof deskSpot>[1], frame: number) => void;

/** White laminate: the honey wood keys of a desk, one step into the warm neutrals. */
const WHITE_DESK = { m: '#fbf6ee', n: '#efe6d6', p: '#ddd0bb', q: '#bfb09a' } as const;

/** One desk finish across engineering (round 2): every desk in white laminate. */
const deskFinish = (): { recolor: typeof WHITE_DESK; recolorKey: string } => ({ recolor: WHITE_DESK, recolorKey: 'white-desk' });

/** An empty desk still looks owned: a plant, a stack of papers or a note, picked per desk, so a room of desks is not twelve copies. */
function drawOwnerTouch(put: PutClutter, h: number): void {
  const touch = h % 4;
  if (touch === 0) put('iso-desk-succulent', 'succulent', 0);
  else if (touch === 1) put('iso-desk-papers', 'papers', 0);
  else if (touch === 2) put('iso-desk-notes', 'notes', h % 2);
  else put('iso-desk-mug', 'mug', h % 3);
}

/** Chairs suit their room: one chair family per room (see iso-furniture). */
function chairSprite(x: number, y: number): { name: string; recolor?: Recolor } {
  const room = shownPlan().rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h));
  const name = chairFamily(room);
  const recolor = chairRecolor(room);
  return { name: hasSprite(name) ? name : 'iso-chair', ...(recolor ? { recolor } : {}) };
}

function furnitureItems(f: Furniture, w: WorldState): Item[] {
  if (f.kind === 'whiteboard' || f.kind === 'podGlass' || f.kind === 'rug') return [];
  const { x, y, w: fw, h: fh } = f.rect;
  if (f.kind === 'staffChair' || f.kind === 'bossChair') return [chairItem(x, y, f.kind === 'staffChair' ? staffChairFace(shownPlan(), f.rect) : 'down', f.kind === 'bossChair' ? bossChairShift(!!w.bossWalk) : undefined)];
  if (f.kind === 'guestChair') return [chairItem(x, y, 'up')];
  if (f.kind === 'pod') return podItems(x, y, fw, fh);
  if (f.kind === 'mat') return [matItem(f, w)];
  if (f.kind === 'pergola') return pergolaItems(x, y, fw, fh, sceneWeather() === 'snow');
  const box = [x, y, x + fw, y + fh] as const;
  const depth = x + fw - 1 + y + fh - 1 + 0.9;
  const glow = nightGlow(f, w);
  return [{ depth, box, draw: showsThrough(f, w) }, ...(glow ? [glowItem(glow, depth + 0.001, box)] : []), ...parasolItems(f, w, sceneWeather)];
}

/** Draw a piece; a tall one shows whoever who matters it hides through itself (iso-fade, iso-xray). */
function showsThrough(f: Furniture, w: WorldState): (ctx: CanvasRenderingContext2D) => void {
  const sprite = furnitureSprite(f);
  // Its standing height, not its art's reach: a desk's thin monitor never makes the desk tall.
  const rise = STAND_PX[f.kind] ?? (sprite ? riseAbove(sprite) : 0);
  const paint = (g: CanvasRenderingContext2D): void => drawFurniture(g, f, w);
  if (!canShowThrough(f.kind, rise)) return paint;
  const { x, y, w: fw, h: fh } = f.rect;
  const box = [x, y, x + fw, y + fh] as const;
  const room = roomAt(shownPlan(), x, y);
  return (ctx) => {
    paint(ctx);
    drawXray(ctx, `f:${f.kind}:${box.join(',')}`, box, rise, room, paint);
  };
}

/** A round glass pod: its back half goes behind the table and people inside, its front half in front of them. */
function podItems(x: number, y: number, w: number, h: number): Item[] {
  const at = (): [number, number] => isoPoint(x, y);
  const [back, front] = w === 5 ? ['iso-pod5-back', 'iso-pod5-front'] : ['iso-round-pod-back', 'iso-round-pod-front'];
  if (w !== 5) {
    return [
      { depth: x + y - 0.5, box: [x, y, x + w, y + 0.01] as const, draw: (ctx) => void drawSprite(ctx, back, ...at()) },
      { depth: x + w + y + h - 1.1, box: [x, y + h - 0.01, x + w, y + h] as const, draw: (ctx) => void drawSprite(ctx, front, ...at()) },
    ];
  }
  // The 5x5 pod's front glass in two parts either side of its door, a 1 m opening framed by two
  // posts, so someone just outside either side is drawn in front of it while people inside stay
  // behind it (lobby pass, LOB-29).
  const door = x + Math.floor(w / 2);
  const posts = podDoorPosts(x, y, w, h);
  const half = (left: boolean) => (ctx: CanvasRenderingContext2D): void => {
    const [px, py] = posts[left ? 0 : 1];
    ctx.save();
    ctx.beginPath();
    ctx.rect(left ? px - 200 : px, 0, 200, ISO_H);
    ctx.clip();
    drawSprite(ctx, front, ...at());
    ctx.restore();
    drawDoorPost(ctx, left ? px - 1 : px, py);
  };
  return [
    { depth: x + y - 0.5, box: [x, y, x + w, y + 0.01] as const, draw: (ctx) => void drawSprite(ctx, back, ...at()) },
    { depth: door + y + h - 1.5, box: [x, y + h - 0.01, door, y + h] as const, draw: half(true) },
    { depth: x + w + y + h - 3.7, box: [door + 1, y + h - 0.01, x + w, y + h] as const, draw: half(false) },
  ];
}

function chairItem(x: number, y: number, face: Dir, shift?: number): Item {
  const { name: sprite, recolor } = chairSprite(x, y);
  const pose = chairPose(face, frameCount(sprite));
  return {
    depth: chairDepth(x, y, pose.back),
    box: [x + 0.15, y + 0.15, x + 0.85, y + 0.85],
    draw: (ctx) => {
      const [ax, ay] = isoPoint(x, y + (shift || chairShift(x, y, face)));
      const finish = recolor ? { recolor, recolorKey: 'outdoor' } : {};
      if (drawSprite(ctx, sprite, Math.round(ax), Math.round(ay), { frame: pose.frame, flip: pose.flip, ...finish })) return;
      const [cx, cy] = isoPoint(x + 0.5, y + 0.5);
      ctx.fillStyle = '#1b1622';
      ctx.fillRect(cx - 6, cy - 13, 12, 9);
      ctx.fillStyle = '#3b5fa0';
      ctx.fillRect(cx - 5, cy - 12, 10, 7);
    },
  };
}

/** The boss at their desk: a full person with face and hair, turning toward whoever comes to report. */
function bossItems(plan: FloorPlan, w: WorldState, now: number): Item[] {
  if (w.bossWalk) return [];
  const chair = plan.furniture.find((f) => f.kind === 'bossChair');
  if (!chair) return [];
  const { x: bx, y: by } = chair.rect;
  const boss = { sid: 'boss', dir: 'down' as const, ...bossDress(), palette: BOSS_PALETTE, x: (bx + 0.5) * TILE, y: (by + 0.5) * TILE + 6 };
  const pose: Pose = {
    dir: w.bossLook === 'right' ? 'right' : 'down',
    step: 0,
    seated: true,
    arms: 'down',
    frame: 0,
    headDown: false,
    lift: 0,
    blink: blinking('boss', now),
    face: w.bossLook === 'down' ? 'neutral' : 'focused',
    ...bossReaction(w),
  };
  return [{ depth: bx + by + 0.8, box: [bx + 0.1, by + 0.1, bx + 0.9, by + 0.9], draw: (g) => drawIsoPerson(g, boss, pose, now, () => undefined) }];
}

export interface IsoScene {
  readonly people: readonly { readonly c: Character; readonly pose: Pose }[];
  readonly dog: OfficeDog;
  readonly vehicles: readonly Vehicle[];
  /** Civilians and pigeons on the street (npc/population). */
  readonly street?: { items(now: number): Item[] };
  /** Today's work as the street shows it (bikes, the shelter's screen and poster). */
  readonly streetLife?: StreetLife;
  readonly now: number;
  drawPerson(ctx: CanvasRenderingContext2D, c: Character, pose: Pose, x: number, y: number): void;
  /** A status colour to glow on the floor under someone (zoomed out), or null (UI-F09). */
  glow?(c: Character): string | null;
  /** Someone who matters enough to show through what hides them: a lead, someone waiting on you, the followed or hovered person. */
  focus?(c: Character): boolean;
}

/** This frame's people who show through tall pieces and walls that hide them (iso-xray). */
function xrayTargets(scene: IsoScene): XrayTarget[] {
  return scene.people
    .filter(({ c }) => scene.focus?.(c) ?? false)
    .map(({ c, pose }) => {
      const [x, y] = tileOf(c);
      const draw = (g: CanvasRenderingContext2D): void => drawIsoPerson(g, c, pose, scene.now, (px, py) => scene.drawPerson(g, c, pose, px, py));
      return { key: c.sid, x, y, room: roomAt(shownPlan(), Math.floor(x), Math.floor(y)), colour: c.palette.shirt, feet: projectWorld(c.x, c.y), draw };
    });
}


/** Floor-local tile position of a person, and their storey. */
const tileOf = (c: Character): [number, number] => [c.x / TILE, (c.y - 6) / TILE];

/** Everyone on foot and the dog: sorted with the office, or with the street once outside (outdoor-items). */
function walkers(w: WorldState, people: IsoScene['people'], scene: IsoScene): Walker[] {
  return [
    ...(w.bossWalk ? bossWalkItems(w.bossWalk, scene.now) : []),
    dogItem(scene.dog, scene.now),
    ...people.map(({ c, pose }): Walker => {
      const [x, y] = tileOf(c);
      const draw = (g: CanvasRenderingContext2D): void => {
        const glow = scene.glow?.(c);
        if (glow) drawStatusGlow(g, ...projectWorld(c.x, c.y), glow);
        if (!pose.seated) drawFeetShadow(g, ...projectWorld(c.x, c.y));
        drawIsoPerson(g, c, pose, scene.now, (px, py) => scene.drawPerson(g, c, pose, px, py));
        markDrawn(c.sid);
      };
      return { at: [x, y], depth: x + y, box: [x - 0.45, y - 0.45, x + 0.45, y + 0.45] as const, draw };
    }),
  ];
}

function officeItems(plan: FloorPlan, w: WorldState, people: IsoScene['people'], scene: IsoScene, night: boolean): Item[] {
  return [
    ...outerWallItems(night, people.map(({ c }) => tileOf(c)), people.filter(({ c }) => c.isWaiting(scene.now)).map(({ c }) => tileOf(c)), scene.now, sceneWeather() === 'snow'),
    ...plan.furniture.flatMap((f) => furnitureItems(f, w)),
    ...plan.desks.map((d) => chairItem(d.seat.x, d.seat.y, d.seat.face)),
    ...plan.seats.map((s) => chairItem(s.x, s.y, s.face)),
    ...interiorWallItems(people.map(({ c }) => tileOf(c))),
    ...serverDoorItems(people.map(({ c }) => tileOf(c))),
    ...bossItems(plan, w, scene.now),
    ...sillItems(sceneWeather() === 'snow'),
    ...(plan.entrance ? [...revolvingDoorItems(plan.entrance, w), entranceMatItem(plan.entrance, w)] : []),
    ...receptionistItems(plan, w),
    ...mailSignItems(plan),
    ...spineSignItems(plan),
    ...roomPlateItems(),
  ];
}

/**
 * The parts of the scene that never move (sky, ground, floor, the floor's edge) are drawn once into
 * offscreen canvases and reused: the ground when the minute (sky colour), weather or live office
 * changes; the floor over it also when the drawn plan does (the editor's draft).
 */
const groundLayer = new CachedLayer(undefined, { willReadFrequently: true });
const backdrop = new CachedLayer();

function drawBackdrop(ctx: CanvasRenderingContext2D, hour: number, used: ReadonlySet<string>, grade: SceneGrade, weather: Weather): void {
  // At night the facade's light on the ground follows which rooms are in use
  const spill = isNight(hour) ? facadeSpill(used).map((c) => `${c.x},${c.y}${c.axis}${c.lit ? 1 : 0}${c.on ? 1 : 0}`).join(' ') : '';
  const scene = `${Math.floor(hour * 60)}|${weather}|${sceneMonth()}|${sceneWetness()}|${spill}`;
  backdrop.draw(ctx, `${scene}|${shownVersion()}|${signsVersion()}`, (g) => {
    groundLayer.draw(g, groundKey(scene), (gg) => {
      drawGround(gg, groundWeatherAt(hour));
      lightGround(gg, isNight(hour), used, grade);
    });
    drawFloor(g);
    if (isNight(hour)) gradeOpenAirFloor(g, shownPlan());
    drawThresholds(g);
    drawRugs(g, shownPlan());
    drawRoomDecals(g);
    drawStaticShadows(g, castsShadow(shownPlan()), [...interiorRuns(), ...outerLowRuns()], doorTiles());
    drawSlabs(g);
  });
}

/** Let the anime people look about, react and turn, once per picture. */
function liveFrame(w: WorldState, scene: IsoScene): void {
  const b = w.bossWalk;
  const plan = shownPlan();
  const wind = windAt(scene.now / 1000, weatherNow() === 'rain' ? 1 : 0);
  LIFE.frame({
    now: scene.now,
    people: scene.people,
    boss: b ? { x: b.x, y: b.y, moving: b.pose.moving === true } : null,
    petAt: scene.dog.petAt,
    roomOf: (x, y) => roomAt(plan, Math.floor(x / TILE), Math.floor((y - 6) / TILE)),
    windOf: (x, y) => (layerAt(x / TILE, (y - 6) / TILE) === 'office' ? 0 : wind),
  });
}

export function drawIsoWorld(ctx: CanvasRenderingContext2D, w: WorldState, scene: IsoScene): void {
  // The picture follows the building's frame: a resized or turned office resizes the canvas (onPlanApplied)
  fitPicture(ctx.canvas);
  const here = scene.people;
  if (drawsAnime()) timed('anime life', () => liveFrame(w, scene));
  const night = isNight(w.hour);
  timed('life', () => updateLife(shownPlan(), w, here.map(({ c, pose }) => ({ x: tileOf(c)[0], y: tileOf(c)[1], seated: pose.seated })), night, scene.now));
  const weather = weatherNow();
  const grade = sceneGrade(w.hour, weather);
  timed('sky', () => {
    drawCachedSky(ctx, `${Math.floor(w.hour * 60)}|${weather}`, (g) => drawSkyB(g, w.hour, grade, weather === 'snow'));
    drawSkyLife(ctx, w.hour, scene.now, weather);
  });
  // Everything but the sky takes the scene grade (dusk, rain, snow): drawn on a layer when graded.
  const sky = ctx;
  ctx = gradeTarget(sky, grade);
  timed('backdrop', () => {
    drawBackdrop(ctx, w.hour, roomsInUse(here.map(({ c }) => tileOf(c))), grade, weather);
    drawDaylight(ctx, shownPlan(), w, (y) => leftWindowAt(1, y));
  });
  const byDepth = (p: { depth: number }, q: { depth: number }): number => p.depth - q.depth;
  const ground = groundWeatherAt(w.hour);
  const street = timed('street items', () => streetItems({ night, t: w.t, now: scene.now, month: sceneMonth(), weather, wet: ground.wet, lamps: grade.lamps, life: scene.streetLife ?? QUIET_STREET, vehicles: scene.vehicles }));
  const onFoot = splitOutdoors(walkers(w, here, scene));
  // Street behind the building, graded for night as one layer (Stream B), lamps from the street plan (Stream A).
  timed('street back', () => drawOutside(ctx, [...street.filter((i) => !i.front), ...onFoot.back].sort(byDepth), night));
  const plan = shownPlan();
  beginXray(xrayTargets(scene), scene.now);
  const decor: Item[] = [
    { depth: 60, box: [1, 1.85, FRAME.cols - 1, 2], draw: (g) => drawWallDecor(g, w) },
    { depth: 30, box: leftDecorBox(), draw: (g) => drawLeftWallDecor(g, w) },
  ];
  resetBoardOcclusion();
  const sorted = timed('items build+sort', () => sortItems([...officeItems(plan, w, here, scene, night), ...onFoot.office, ...decor, ...paneItems(night)]));
  timed('items draw', () => drawOfficeItems(ctx, sorted, night, trackBoardOcclusion));
  if (night) {
    timed('night', () => {
      drawIndoorAmbient(ctx, indoorMaskKey());
      drawPanes(ctx);
      drawIndoorGlow(ctx, plan, w);
      drawIndoorLight(ctx, plan, w, here.map(({ c }) => tileOf(c)));
    });
  }
  // Street in front of the building and everything that moves, after the indoor light so it is never tinted as indoors.
  timed('street front', () => drawOutside(ctx, [...street.filter((i) => i.front), ...onFoot.front, ...(scene.street?.items(scene.now) ?? [])].sort(byDepth), night));
  timed('grade', () => finishGrade(sky, grade, indoorMaskKey(), drawIndoorMask));
  timed('precip', () => drawPrecipitation(sky, weather, scene.now, ground.autumn, grade));
}

/** Parts that are not solid things on the floor (a pod's glass ring, rugs) cast no block shadow. */
const NO_SHADOW: ReadonlySet<FurnitureKind> = new Set(['podGlass', 'rug', 'mat', 'pergola']);
const castsShadow = (plan: FloorPlan): FloorPlan => ({ ...plan, furniture: plan.furniture.filter((f) => !NO_SHADOW.has(f.kind)) });

/** Rugs lie flat on the floor, under everything that stands on them. */
function drawRugs(ctx: CanvasRenderingContext2D, plan: FloorPlan): void {
  for (const f of plan.furniture) {
    if (f.kind !== 'rug') continue;
    const { name = 'iso-rug', ...look } = rugLook(f, plan, hasSprite);
    drawSprite(ctx, name, ...isoPoint(f.rect.x, f.rect.y), look);
  }
}

/**
 * Things that light up at night (lamps, the snack machine, the arcade, the racks' LEDs) shine over
 * the night tint. Each glow is its piece's own item, sorted just after it and drawn on the lit layer
 * (iso-panes), so whatever stands in front of the piece hides its glow too (ENG-03).
 */
const GLOW: Partial<Record<FurnitureKind, string>> = { floorLamp: 'iso-floor-lamp-glow', vending: 'iso-vending-glow', arcade: 'iso-arcade-glow', rack: 'iso-server-rack-y-glow' };

function nightGlow(f: Furniture, w: WorldState): ((g: CanvasRenderingContext2D) => void) | null {
  const glow = GLOW[f.kind];
  if (!glow || !isNight(w.hour) || !hasSprite(glow)) return null;
  // The rack's LEDs blink with its own state, the snack machine with its rare blink; the other glows animate on their own clock.
  const frame = f.kind === 'rack' ? stateFrame(f, w) : f.kind === 'vending' ? vendingFrame(w.t) : undefined;
  const look = frame === undefined ? { t: w.t } : { frame };
  return (g) => void drawSprite(g, glow, ...isoPoint(f.rect.x, f.rect.y), look);
}

function drawIndoorGlow(ctx: CanvasRenderingContext2D, plan: FloorPlan, w: WorldState): void {
  drawBackroomGlow(ctx, plan, w);
  drawTerraceLights(ctx, plan);
}
