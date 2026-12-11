import { COLS, DESKS, ROWS, TILE } from '../core/office';
import type { AgentEvent, DiffLine, ServerMessage } from '../core/types';
import { Character, Reservations, type Effect } from './character';
import { connect, type ConnState } from './net';
import { drawBubble, drawCard, drawEffect, drawLabel, type View } from './overlay';
import { appendLog, renderRoster, statusOf } from './panel';
import { drawPerson } from './person';
import { drawBackground, drawLighting, furnitureDrawables, type Drawable, type Screen, type WorldState } from './world';
import './style.css';

const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;
const ASLEEP_IF_QUIET_MS = 10 * 60_000;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const stage = $<HTMLCanvasElement>('stage');
const ctx = stage.getContext('2d')!;
const world = document.createElement('canvas');
world.width = WORLD_W;
world.height = WORLD_H;
const wctx = world.getContext('2d')!;
const ui = {
  log: $('log'),
  roster: $('roster'),
  dot: $('dot'),
  mode: $('mode'),
  empty: $('empty'),
  safe: $<HTMLInputElement>('safe'),
};

const chars = new Map<string, Character>();
const overflow = new Set<string>();
const reservations = new Reservations();
const effects: Effect[] = [];
let mode: 'live' | 'replay' = 'live';
let boardLines: readonly DiffLine[] = [];
let archived = 0;
let hovered: Character | null = null;
let safe = localStorage.getItem('bullpen.safe') === '1';
ui.safe.checked = safe;
ui.safe.addEventListener('change', () => {
  safe = ui.safe.checked;
  localStorage.setItem('bullpen.safe', safe ? '1' : '0');
});

function freeDesk(): number | null {
  const taken = new Set([...chars.values()].map((c) => c.desk));
  const i = DESKS.findIndex((_, idx) => !taken.has(idx));
  return i >= 0 ? i : null;
}

function ensureChar(sid: string, project: string, lastActive: number, now: number): Character | undefined {
  const existing = chars.get(sid);
  if (existing) {
    if (project !== 'session') existing.project = project;
    return existing;
  }
  const desk = freeDesk();
  if (desk === null) {
    overflow.add(sid);
    return undefined;
  }
  overflow.delete(sid);
  const asleep = mode === 'live' && Date.now() - lastActive > ASLEEP_IF_QUIET_MS;
  const ch = new Character(sid, project, desk, now, asleep);
  chars.set(sid, ch);
  return ch;
}

function handleEvent(ev: AgentEvent, now: number, log: boolean): void {
  if (ev.t === 'session') {
    const isNew = !chars.has(ev.sid) && !overflow.has(ev.sid);
    const ch = ensureChar(ev.sid, ev.project, ev.lastActive, now);
    if (isNew && log && ch) appendLog(ui.log, ev, ch, safe);
    return;
  }
  const ch = ensureChar(ev.sid, 'session', Date.now(), now);
  if (!ch) return;
  ch.push(ev, now);
  if (ev.t === 'compact') archived += 1;
  if (ev.t === 'tool_start' && ev.kind === 'plan' && ev.lines.length > 0) boardLines = ev.lines;
  if (log) appendLog(ui.log, ev, ch, safe);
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

function worldState(now: number): WorldState {
  const screens = new Map<number, Screen>();
  const notes = new Set<number>();
  const all = [...chars.values()];
  const busyAt = (act: string): boolean => all.some((c) => c.act() === act && c.intent?.arrivedAt !== null);
  for (const c of all) {
    const act = c.act();
    if (act === 'note') notes.add(c.desk);
    const coding = act === 'type' && c.intent?.arrivedAt !== null;
    screens.set(c.desk, coding ? { mode: 'code', lines: c.intent?.lines ?? [] } : { mode: c.isAsleep() ? 'off' : 'idle', lines: [] });
  }
  const d = new Date();
  return {
    t: now,
    hour: d.getHours() + d.getMinutes() / 60,
    screens,
    notes,
    terminalBusy: busyAt('bash'),
    cabinetBusy: busyAt('read'),
    mailBusy: busyAt('mail'),
    coffeeBusy: all.some((c) => c.isAtCoffee()),
    boardLines,
    archived,
  };
}

function view(): View {
  const dpr = window.devicePixelRatio || 1;
  const fit = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
  const scale = Math.max(1, Math.floor(fit * 2) / 2);
  return {
    dpr,
    scale,
    width: stage.width,
    height: stage.height,
    ox: Math.floor((stage.width - WORLD_W * scale) / 2),
    oy: Math.floor((stage.height - WORLD_H * scale) / 2),
  };
}

function render(now: number): void {
  const ws = worldState(now);
  drawBackground(wctx, ws);
  const people: Drawable[] = [...chars.values()].map((c) => ({
    sortY: c.y,
    draw: (g) => drawPerson(g, c.x, c.y, c.pose(now), c.palette),
  }));
  [...furnitureDrawables(ws), ...people].sort((a, b) => a.sortY - b.sortY).forEach((d) => d.draw(wctx));
  drawLighting(wctx, ws);

  const v = view();
  ctx.fillStyle = '#14111b';
  ctx.fillRect(0, 0, stage.width, stage.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(world, v.ox, v.oy, WORLD_W * v.scale, WORLD_H * v.scale);

  const list = [...chars.values()];
  list.forEach((c) => {
    const card = c.card();
    if (card) drawCard(ctx, v, c, card, now, safe);
  });
  list.forEach((c) => drawLabel(ctx, v, c, c === hovered));
  list.forEach((c) => {
    const b = c.bubble(now);
    if (b) drawBubble(ctx, v, c, b, now, safe);
  });
  for (let i = effects.length - 1; i >= 0; i--) {
    if (!drawEffect(ctx, v, effects[i]!, now)) effects.splice(i, 1);
  }
}

let last = performance.now();
let lastPanel = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const c of chars.values()) {
    c.update(dt, now, reservations, mode === 'live');
    effects.push(...c.effects.splice(0));
    if (c.gone) {
      chars.delete(c.sid);
      reservations.release(c.sid);
    }
  }
  render(now);
  if (now - lastPanel > 400) {
    lastPanel = now;
    const list = [...chars.values()];
    renderRoster(ui.roster, list, overflow.size, now);
    ui.empty.hidden = list.length > 0;
    const waiting = list.filter((c) => statusOf(c, now).waiting).length;
    document.title = waiting > 0 ? `(${waiting}) needs you · Bullpen` : 'Bullpen';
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

stage.addEventListener('mousemove', (e) => {
  const v = view();
  const r = stage.getBoundingClientRect();
  const wx = ((e.clientX - r.left) * v.dpr - v.ox) / v.scale;
  const wy = ((e.clientY - r.top) * v.dpr - v.oy) / v.scale;
  hovered = [...chars.values()].find((c) => Math.abs(c.x - wx) < 7 && wy > c.y - 26 && wy < c.y + 4) ?? null;
  stage.style.cursor = hovered ? 'pointer' : 'default';
  stage.title = hovered ? `${hovered.project}: ${statusOf(hovered, performance.now()).text}` : '';
});

window.addEventListener('resize', resize);
resize();
connect(onMessage, onState);
requestAnimationFrame(frame);
