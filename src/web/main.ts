import { DESKS, DOOR, FLOORS, GRID, HIRE_SEATS, levelOf, SLOTS, STANDING, up } from '../core/building';
import { BOSS_SEAT, TILE, type Slot } from '../core/office';
import { History } from '../core/history';
import { BubbleLayout } from '../core/layout';
import { CodeBoard } from '../core/codeboard';
import { Crowd } from '../core/crowd';
import { Progress } from '../core/progress';
import type { AgentEvent, ServerMessage } from '../core/types';
import { Reservations } from '../core/reservations';
import { Character, typingMs, uniqueName, type Effect, type SimContext } from './character';
import { SessionDrawer } from './drawer';
import { connect, type ConnState } from './net';
import { drawBoard, drawBubble, drawCard, drawEffect, drawLabel, type View } from './overlay';
import { appendLog, renderProgress, renderRoster, statusOf } from './panel';
import { drawBody } from './body';
import { drawIsoWorld, ISO_H, ISO_W, isoPoint, projectWorld } from './iso';
import { STOREY } from './iso-proj';
import { cameraScale, frameOffset, stepZoom } from './camera';
import type { Screen, WorldState } from './world';
import './style.css';

const ASLEEP_IF_QUIET_MS = 10 * 60_000;
const HIRE_SPOTS: readonly Slot[] = [...HIRE_SEATS, ...STANDING];
const SEATED_SPOTS = new Set(HIRE_SEATS);

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const stage = $<HTMLCanvasElement>('stage');
const ctx = stage.getContext('2d')!;
const isoCanvas = document.createElement('canvas');
isoCanvas.width = ISO_W;
isoCanvas.height = ISO_H;
const ictx = isoCanvas.getContext('2d')!;
const ui = {
  log: $('log'),
  roster: $('roster'),
  progress: $('progress'),
  dot: $('dot'),
  mode: $('mode'),
  empty: $('empty'),
  safe: $<HTMLInputElement>('safe'),
  floors: $('floors'),
};

const chars = new Map<string, Character>();
/** Sessions waiting for a desk or seat, with the intro needed to seat them later. */
const overflow = new Map<string, AgentEvent>();
const progress = new Progress();
const records = new History();
const codeboard = new CodeBoard();
const drawer = new SessionDrawer($('drawer'), records);
const effects: Effect[] = [];
const sim: SimContext = {
  res: new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y)),
  crowd: new Crowd(),
  occupied: (tile, who) =>
    sim.res.isTaken(tile, who) ||
    [...chars.values()].some((c) => c.sid !== who && c.currentTile().x === tile.x && c.currentTile().y === tile.y),
  get live() {
    return mode === 'live';
  },
  locate: (idOrName) => chars.get(idOrName) ?? [...chars.values()].find((c) => c.project === idOrName),
};
let mode: 'live' | 'replay' = 'live';
let archived = 0;
/** Hires walk in one after another, this far apart. */
const HIRE_GAP_MS = 350;
let nextHireAt = 0;
/** Reports from coworkers who have since left the office, so the boss's pile doesn't shrink. */
let handedIn = 0;
/** What you (the boss) last said out loud, shown over your desk for a few seconds. */
let bossLine: { text: string; to: string; since: number; until: number } | null = null;
const BOSS_TILE = up(BOSS_SEAT, 1);
const BOSS = { x: BOSS_TILE.x * TILE + 8, y: BOSS_TILE.y * TILE + 13, seated: true } as const;
let hovered: Character | null = null;
let safe = localStorage.getItem('bullpen.safe') === '1';
ui.safe.checked = safe;
ui.safe.addEventListener('change', () => {
  safe = ui.safe.checked;
  localStorage.setItem('bullpen.safe', safe ? '1' : '0');
  drawer.refresh(safe, true);
});

function freeDesk(): number | null {
  const taken = new Set([...chars.values()].map((c) => c.desk));
  const i = DESKS.findIndex((_, idx) => !taken.has(idx));
  return i >= 0 ? i : null;
}

function freeHireSpot(): Slot | null {
  const taken = new Set([...chars.values()].map((c) => c.home));
  return HIRE_SPOTS.find((s) => !taken.has(s)) ?? null;
}

/** Everyone in the office gets their own name. */
function name(ch: Character): void {
  ch.givenName = uniqueName(ch.sid, new Set([...chars.values()].map((c) => c.firstName())));
}

function ensureLead(sid: string, project: string, lastActive: number, now: number, title?: string): Character | undefined {
  const existing = chars.get(sid);
  if (existing) {
    if (project !== 'session') existing.project = project;
    if (title) existing.title = title;
    return existing;
  }
  const desk = freeDesk();
  if (desk === null) {
    overflow.set(sid, { t: 'session', sid, ts: now, project, lastActive, ...(title ? { title } : {}) });
    return undefined;
  }
  overflow.delete(sid);
  const asleep = mode === 'live' && Date.now() - lastActive > ASLEEP_IF_QUIET_MS;
  const ch = new Character(sid, project, DESKS[desk]!.seat, desk, now, asleep);
  ch.title = title ?? null;
  name(ch);
  chars.set(sid, ch);
  return ch;
}

function hire(ev: Extract<AgentEvent, { t: 'subagent_start' }>, now: number): Character | undefined {
  const existing = chars.get(ev.sid);
  if (existing) return existing;
  const spot = freeHireSpot();
  if (!spot) {
    overflow.set(ev.sid, ev);
    return undefined;
  }
  overflow.delete(ev.sid);
  const lead = chars.get(ev.parent);
  const ch = new Character(ev.sid, ev.label, spot, null, now, false, ev.parent, ev.role, lead?.palette.shirt ?? '#f4efe1');
  ch.hiddenUntil = Math.max(now, nextHireAt);
  nextHireAt = ch.hiddenUntil + HIRE_GAP_MS;
  ch.homeSeated = SEATED_SPOTS.has(spot);
  name(ch);
  chars.set(ev.sid, ch);
  return ch;
}

function handleEvent(ev: AgentEvent, now: number, log: boolean): void {
  progress.apply(ev, now);
  records.apply(ev, now);
  codeboard.apply(ev, now);
  if (ev.t === 'session' || ev.t === 'subagent_start') {
    const isNew = !chars.has(ev.sid) && !overflow.has(ev.sid);
    const ch = ev.t === 'session' ? ensureLead(ev.sid, ev.project, ev.lastActive, now, ev.title) : hire(ev, now);
    if (isNew && log && ch) appendLog(ui.log, ev, ch, safe);
    return;
  }
  const ch = chars.get(ev.sid);
  if (!ch) return;
  if (ev.t === 'title') {
    ch.title = ev.title;
    return;
  }
  ch.push(ev, now);
  if (ev.t === 'prompt' && !ch.isSubagent()) {
    bossLine = { text: ev.text, to: ch.displayName(), since: now, until: now + Math.min(9000, 2500 + ev.text.length * 45) };
  }
  if (ev.t === 'compact') archived += 1;
  if (log && ev.t !== 'thinking') appendLog(ui.log, ev, ch, safe);
}

function onMessage(m: ServerMessage): void {
  const now = performance.now();
  if (m.type === 'hello') {
    mode = m.mode;
    m.sessions.forEach((s) => handleEvent(s, now, false));
    return;
  }
  handleEvent(m.event, now, true);
}

function onState(s: ConnState): void {
  ui.dot.dataset.state = s;
  const labels: Record<ConnState, string> = {
    connecting: 'connecting…',
    open: mode === 'replay' ? 'replay' : 'live',
    closed: 'reconnecting…',
    denied: 'open the link printed in your terminal',
  };
  ui.mode.textContent = labels[s];
}

/** The boss turns toward whoever is standing at the boss desk to report or ask. */
function bossLook(all: readonly Character[]): 'down' | 'left' | 'right' {
  const visitor = all.find((c) => (c.act() === 'report' || c.act() === 'ask') && c.intent?.arrivedAt !== null);
  if (!visitor) return 'down';
  const dx = visitor.x - BOSS.x;
  return Math.abs(dx) < 6 ? 'down' : dx < 0 ? 'left' : 'right';
}

const NEIGHBOUR_PX = 5 * TILE;
const CHAT_PX = 6 * TILE;
const CHAT_COOLDOWN_MS = 75_000;
const CHAT_TURN_MS = 1700;
const CHAT_LINES = ['😄', '☕', '👍', '…', '🙂', 'haha', '😮', '🤔'] as const;
/** Ongoing small talk: two free coworkers taking turns, facing each other. */
let chats: Array<{ a: Character; b: Character; started: number; turns: number }> = [];

function smallTalk(now: number): void {
  chats = chats.filter((c) => {
    const alive = !c.a.gone && !c.b.gone && c.a.isFree(now) && c.b.isFree(now);
    const turn = Math.floor((now - c.started) / CHAT_TURN_MS);
    if (!alive || turn >= c.turns) return false;
    const speaker = turn % 2 === 0 ? c.a : c.b;
    const listener = speaker === c.a ? c.b : c.a;
    speaker.lookAt(listener.x, listener.y, 400, now);
    listener.lookAt(speaker.x, speaker.y, 400, now);
    if ((now - c.started) % CHAT_TURN_MS < 40) {
      speaker.sayIdly(CHAT_LINES[(turn * 7 + Math.floor(c.started)) % CHAT_LINES.length]!, CHAT_TURN_MS - 200, now);
    }
    return true;
  });
  if (Math.floor(now / 1000) % 3 !== 0 || chats.length >= 3) return;
  const busy = new Set(chats.flatMap((c) => [c.a, c.b]));
  const free = [...chars.values()].filter((c) => c.isFree(now) && !busy.has(c) && now - c.lastChatAt > CHAT_COOLDOWN_MS);
  for (const a of free) {
    const b = free.find((o) => o !== a && Math.hypot(o.x - a.x, o.y - a.y) <= CHAT_PX);
    if (!b) continue;
    chats.push({ a, b, started: now, turns: 4 + (Math.floor(now) % 3) });
    a.lastChatAt = now;
    b.lastChatAt = now;
    return;
  }
}
const LISTEN_PX = 4 * TILE;
const LISTENERS = 3;
const TALKING = new Set(['speak', 'message', 'report']);

/** When someone talks, the people around them turn to listen. */
function listen(now: number): void {
  const visible = [...chars.values()].filter((c) => !c.isHidden(now));
  for (const speaker of visible) {
    if (!TALKING.has(speaker.act() ?? '') || speaker.intent?.arrivedAt === null) continue;
    visible
      .filter((o) => o !== speaker && Math.hypot(o.x - speaker.x, o.y - speaker.y) <= LISTEN_PX && !TALKING.has(o.act() ?? ''))
      .sort((a, b) => Math.hypot(a.x - speaker.x, a.y - speaker.y) - Math.hypot(b.x - speaker.x, b.y - speaker.y))
      .slice(0, LISTENERS)
      .forEach((o) => o.lookAt(speaker.x, speaker.y, 300, now));
  }
}

/** Colleagues notice each other: a glance at someone who just failed, a cheer for a win. */
function reactToColleague(source: Character, e: Effect, now: number): void {
  const happy = e.kind === 'pass' || e.kind === 'ship' || e.kind === 'recover';
  if (!happy && e.kind !== 'fail' && e.kind !== 'error') return;
  const near = [...chars.values()]
    .filter((o) => o !== source && !o.isHidden(now) && Math.hypot(o.x - source.x, o.y - source.y) <= NEIGHBOUR_PX)
    .sort((a, b) => Math.hypot(a.x - source.x, a.y - source.y) - Math.hypot(b.x - source.x, b.y - source.y))
    .slice(0, 2);
  near.forEach((other, i) => {
    const delay = 200 + i * 250;
    other.lookAt(source.x, source.y, 1400 + delay, now + delay);
    if (happy) other.cheer(now + delay + 200);
  });
}

function worldState(now: number): WorldState {
  const screens = new Map<number, Screen>();
  const notes = new Set<number>();
  const all = [...chars.values()];
  const busyAt = (act: string): boolean => all.some((c) => c.act() === act && c.intent?.arrivedAt !== null);
  for (const c of all) {
    if (c.desk === null) continue;
    const act = c.act();
    if (act === 'note') notes.add(c.desk);
    const coding = act === 'type' && c.intent?.arrivedAt !== null;
    const boot = c.monitorBoot(now);
    if (boot === 0) screens.set(c.desk, { mode: 'off', lines: [] });
    else if (boot < 1) screens.set(c.desk, { mode: 'boot', lines: [], boot });
    else screens.set(c.desk, coding ? { mode: 'code', lines: c.intent?.lines ?? [] } : { mode: c.isAsleep() ? 'off' : 'idle', lines: [] });
  }
  const boardSid = progress.latestTodoSession();
  const d = new Date();
  return {
    t: now,
    hour: d.getHours() + d.getMinutes() / 60,
    screens,
    notes,
    terminalBusy: busyAt('bash'),
    build: codeboard.build().state,
    files: codeboard.files(8),
    serversUp: codeboard.serversUp(),
    kioskBusy: busyAt('surf'),
    printBusy: busyAt('publish'),
    studioBusy: busyAt('design'),
    cabinetBusy: busyAt('read'),
    mailBusy: busyAt('mail'),
    coffeeBusy: all.some((c) => c.isAtCoffee()),
    boardTodos: boardSid ? progress.todoList(boardSid) : [],
    archived,
    bossLook: bossLook(all),
    coats: all.filter((c) => !c.isSubagent() && c.coatHung).map((c) => c.palette.shirt),
    deskPapers: new Map(all.filter((c) => c.desk !== null).map((c) => [c.desk!, c.failStreak()] as const)),
    busyDesks: new Set(all.filter((c) => c.desk !== null && c.act() !== null).map((c) => c.desk!)),
    bossPapers: handedIn + all.filter((c) => !c.isSubagent()).reduce((n, c) => n + c.reportsHandedIn, 0),
  };
}

function view(): View {
  const dpr = window.devicePixelRatio || 1;
  const scale = cameraScale(stage.width, stage.height, ISO_W, ISO_H, cam.zoom);
  const { ox, oy } = frameOffset(stage.width, stage.height, ISO_W, ISO_H, scale, cam.fx, cam.fy);
  return { dpr, scale, width: stage.width, height: stage.height, ox, oy, project: projectWorld };
}

/** People drawn on screen: those on the storey in view, plus anyone riding the lift. */
function onScreen(c: Character, now: number): boolean {
  return !c.isHidden(now) && (c.level() === cam.level || c.riding(now) !== null);
}

function render(now: number, ws: WorldState): void {
  const people = [...chars.values()].filter((c) => !c.isHidden(now)).map((c) => ({ c, pose: c.pose(now) }));
  drawIsoWorld(ictx, ws, {
    people,
    now,
    drawPerson: (g, c, pose, x, y) => void drawBody(g, x, y, pose, c.palette, { key: c.sid, t: now, badge: c.badge }),
  }, cam.level);
  const v = view();
  ctx.fillStyle = '#14111b';
  ctx.fillRect(0, 0, stage.width, stage.height);
  ctx.imageSmoothingEnabled = v.scale < 1;
  ctx.drawImage(isoCanvas, 0, 0, ISO_W, ISO_H, v.ox, v.oy, Math.round(ISO_W * v.scale), Math.round(ISO_H * v.scale));
  drawOverlay(now, v, ws);
}

/** Who gets a spot first when bubbles compete for space. */
const BUBBLE_PRIORITY: Readonly<Record<string, number>> = {
  ask: 0,
  reply: 1,
  note: 2,
  speak: 3,
  thought: 4,
  think: 5,
  tag: 6,
  zzz: 7,
};

function drawOverlay(now: number, v: View, ws: WorldState): void {
  const boardSid = progress.latestTodoSession();
  if (boardSid && !v.project) drawBoard(ctx, v, ws.boardTodos, chars.get(boardSid)?.displayName() ?? 'plan');
  const list = [...chars.values()].filter((c) => onScreen(c, now));
  list.forEach((c) => {
    const card = c.card();
    if (card) drawCard(ctx, v, c, card, now, safe);
  });
  list.forEach((c) => {
    if (!c.isSubagent() || c === hovered) drawLabel(ctx, v, c, c === hovered);
  });
  const layout = new BubbleLayout(3 * v.dpr);
  if (bossLine && now < bossLine.until) {
    const to = bossLine.to.length > 22 ? `${bossLine.to.slice(0, 21)}…` : bossLine.to;
    const typeMs = typingMs(bossLine.text, bossLine.until - bossLine.since);
    const note = { kind: 'note', text: bossLine.text, title: `YOU → ${to.toUpperCase()}`, since: bossLine.since, typeMs } as const;
    if (cam.level === levelOf(BOSS_TILE)) drawBubble(ctx, v, BOSS, note, now, safe, layout);
  }
  list
    .map((c) => ({ c, b: c.bubble(now) }))
    .filter((x): x is { c: Character; b: NonNullable<typeof x.b> } => x.b !== null)
    .filter(({ c, b }) => !(b.kind === 'tag' && c.isSubagent() && c !== hovered))
    .sort((p, q) => (BUBBLE_PRIORITY[p.b.kind] ?? 9) - (BUBBLE_PRIORITY[q.b.kind] ?? 9))
    .forEach(({ c, b }) => drawBubble(ctx, v, c, b, now, safe, layout));
  if (overflow.size > 0 && cam.level === levelOf(DOOR)) {
    const door = { x: DOOR.x * TILE + 16, y: DOOR.y * TILE + 14, seated: false };
    drawBubble(ctx, v, door, { kind: 'tag', text: `+${overflow.size} waiting outside` }, now, safe);
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]!;
    if (levelOf({ x: 0, y: Math.floor((e.y + 20) / TILE) }) !== cam.level) {
      if (now - e.born > 4000) effects.splice(i, 1);
      continue;
    }
    if (!drawEffect(ctx, v, e, now)) effects.splice(i, 1);
  }
}

function step(dt: number, now: number): void {
  for (const c of chars.values()) {
    c.update(dt, now, sim);
    const fresh = c.effects.splice(0);
    fresh.forEach((e) => reactToColleague(c, e, now));
    effects.push(...fresh);
    if (effects.length > 120) effects.splice(0, effects.length - 120);
    if (c.gone) leave(c, now);
  }
  listen(now);
  smallTalk(now);
  followAction(dt, now);
}

/** Iso camera: zoom (0 = auto) and the content point it is centred on. */
const [homeX, homeY] = isoPoint(20, 9);
const cam = { zoom: Number(localStorage.getItem('bullpen.zoom') ?? '0') || 0, fx: homeX, fy: homeY, level: 1, lockedUntil: 0, wanted: 1, wantedSince: 0 };

/** Who the camera cares about: whoever needs the boss, else whoever is busy, else everyone. */
function spotlight(now: number): Character[] {
  const all = [...chars.values()].filter((c) => !c.isHidden(now));
  const waiting = all.filter((c) => statusOf(c, now).waiting);
  const busy = all.filter((c) => c.act() !== null);
  return waiting.length > 0 ? waiting : busy.length > 0 ? busy : all;
}

/** The storey with the most of the spotlight on it (a rider counts for where they are going). */
function busiestLevel(now: number): number {
  const counts = new Map<number, number>();
  for (const c of spotlight(now)) {
    const level = c.riding(now)?.to ?? c.level();
    counts.set(level, (counts.get(level) ?? 0) + 1);
  }
  let best = cam.level;
  for (const [level, n] of counts) if (n > (counts.get(best) ?? 0)) best = level;
  return best;
}

/** Where on the storey in view the camera should look. */
function focusPoint(now: number): [number, number] {
  const here = spotlight(now).filter((c) => onScreen(c, now));
  if (here.length === 0) return [homeX, homeY - (cam.level - 1) * STOREY];
  const pts = here.map((c) => projectWorld(c.x, c.y));
  return [pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length - 20];
}

/** Switch storeys only after the action has stayed somewhere else for a moment, and not while the user has picked one. */
function chooseLevel(now: number): void {
  if (now < cam.lockedUntil) return;
  const level = busiestLevel(now);
  if (level !== cam.wanted) {
    cam.wanted = level;
    cam.wantedSince = now;
  }
  if (cam.wanted !== cam.level && now - cam.wantedSince > 1500) cam.level = cam.wanted;
}

function followAction(dt: number, now: number): void {
  chooseLevel(now);
  const [tx, ty] = focusPoint(now);
  const k = Math.min(1, dt * 1.5);
  cam.fx += (tx - cam.fx) * k;
  cam.fy += (ty - cam.fy) * k;
}

/** The floor rail: one button per storey, top floor first, with headcount and who needs you. */
function renderFloors(now: number): void {
  const list = [...chars.values()].filter((c) => !c.isHidden(now));
  ui.floors.innerHTML = [...FLOORS]
    .reverse()
    .map((f) => {
      const here = list.filter((c) => c.level() === f.level);
      const waiting = here.some((c) => statusOf(c, now).waiting);
      const label = f.level === 0 ? 'G' : String(f.level);
      return `<button type="button" data-level="${f.level}" class="${f.level === cam.level ? 'on' : ''}" title="${f.name}">
        <b>${label}</b><span>${here.length}</span>${waiting ? '<i></i>' : ''}</button>`;
    })
    .join('');
}

ui.floors.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-level]');
  if (!btn) return;
  cam.level = Number(btn.dataset.level);
  cam.wanted = cam.level;
  cam.lockedUntil = performance.now() + 30_000;
});

function setZoom(zoom: number): void {
  cam.zoom = zoom;
  localStorage.setItem('bullpen.zoom', String(zoom));
}

function leave(c: Character, now: number): void {
  if (!c.isSubagent()) handedIn += c.reportsHandedIn;
  sim.crowd.release(c.sid);
  chars.delete(c.sid);
  sim.res.release(c.sid);
  if (!c.isSubagent()) progress.forget(c.sid);
  if (!drawer.isOpenFor(c.sid)) records.forget(c.sid);
  const waiting = [...overflow.values()].find((ev) => (ev.t === 'session') === !c.isSubagent());
  if (waiting) {
    overflow.delete(waiting.sid);
    handleEvent(waiting, now, false);
  }
}

function refreshPanel(now: number): void {
  const list = [...chars.values()];
  const leads = list.filter((c) => !c.isSubagent());
  const ordered = leads.flatMap((l) => [l, ...list.filter((c) => c.parent === l.sid)]);
  const orphans = list.filter((c) => c.isSubagent() && !chars.has(c.parent!));
  renderRoster(ui.roster, [...ordered, ...orphans], overflow.size, now);
  renderFloors(now);
  renderProgress(ui.progress, leads, progress, safe);
  drawer.refresh(safe);
  ui.empty.hidden = list.length > 0;
  const waiting = list.filter((c) => statusOf(c, now).waiting).length;
  document.title = waiting > 0 ? `(${waiting}) needs you · Bullpen` : 'Bullpen';
}

let last = performance.now();
let lastPanel = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  step(dt, now);
  render(now, worldState(now));
  if (now - lastPanel > 400) {
    lastPanel = now;
    refreshPanel(now);
  }
  requestAnimationFrame(frame);
}

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const box = stage.parentElement!.getBoundingClientRect();
  stage.width = Math.floor(box.width * dpr);
  stage.height = Math.floor(box.height * dpr);
  stage.style.width = `${box.width}px`;
  stage.style.height = `${box.height}px`;
}

stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    setZoom(stepZoom(view().scale, e.deltaY < 0 ? 1 : -1));
  },
  { passive: false },
);
stage.addEventListener('dblclick', () => setZoom(0));

stage.addEventListener('mousemove', (e) => {
  const v = view();
  const r = stage.getBoundingClientRect();
  const wx = ((e.clientX - r.left) * v.dpr - v.ox) / v.scale;
  const wy = ((e.clientY - r.top) * v.dpr - v.oy) / v.scale;
  hovered =
    [...chars.values()].find((c) => {
      const [fx, fy] = v.project ? v.project(c.x, c.y) : [c.x, c.y];
      return Math.abs(fx - wx) < 8 && wy > fy - 28 && wy < fy + 4;
    }) ?? null;
  stage.style.cursor = hovered ? 'pointer' : 'default';
  const role = hovered?.role ? ` (${hovered.role})` : '';
  const where = hovered?.title ? ` · ${hovered.project}` : '';
  stage.title = hovered ? `${hovered.displayName()}${where}${role}: ${statusOf(hovered, performance.now()).text} (click to read everything)` : '';
});

stage.addEventListener('click', () => {
  if (hovered) {
    drawer.open(hovered);
    drawer.refresh(safe, true);
  }
});
ui.roster.addEventListener('click', (e) => {
  const sid = (e.target as HTMLElement).closest<HTMLElement>('[data-sid]')?.dataset.sid;
  const ch = sid ? chars.get(sid) : undefined;
  if (ch) {
    drawer.open(ch);
    drawer.refresh(safe, true);
  }
});

window.addEventListener('resize', resize);
resize();
connect(onMessage, onState);
requestAnimationFrame(frame);

