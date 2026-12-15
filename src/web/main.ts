import { BOSS_SEAT, DESKS, DOOR, FLOORS, FRAME, GRID, noWaiting, SLOTS } from '../core/building';
import { swatchesFrom } from './studio-life';
import { TILE, type Slot } from '../core/office';
import { History } from '../core/history';
import { CodeBoard } from '../core/codeboard';
import { Crowd } from '../core/crowd';
import { Progress } from '../core/progress';
import type { AgentEvent, ServerMessage } from '../core/types';
import { Reservations } from '../core/reservations';
import { CanteenLife } from './canteen-life';
import { OfficeDog } from './dog';
import { Traffic } from './traffic';
import { StreetPopulation } from './npc/population';
import { playUi, wireAudio } from './audio/wire';
import { wireBossTalk } from './boss-talk';
import { forgetPerson, LIFE, panelLook } from './anime-life/stage';
import { AwayLog } from '../core/away';
import { AwayCard } from './away-card';
import { Character, uniqueName, type Effect, type SimContext } from './character';
import { noteFor, noteBubble, type BossNote } from './boss-note';
import { canHighFive } from './character-types';
import { traitsFor } from './crew';
import { SessionDrawer } from './drawer';
import { connect, type ConnState } from './net';
import { drawEffect, type View } from './overlay';
import { drawSceneOverlay, statusGlow } from './scene-overlay';
import { drawBoardWriting } from './whiteboard-ink';
import { bindLogLink, tells } from './tell-hub';
import { appendLog, createNeedsBanner, focusLeads, hideLog, renderProgress, renderRoster, rosterHovered, statusOf } from './panel';
import { DebugView } from './debug';
import { connectEditor, launchedSessions } from './editor';
import { hideBusProjects } from './street-signs';
import { busSignFor, streetDay, streetEvent } from './street-state';
import { isSceneWorkday, sceneHour, sceneWeather } from './scene-clock';
import { bindSceneSettings } from './scene-settings-ui';
import { Commute } from './commute';
import { settleNewcomers } from './catch-up';
import { trafficBusStop } from './bus-stop';
import { configOf, onConfig, receiveConfig, saveConfig } from './config';
import { LookEditor } from './look-editor';
import { PackPicker, showPackNotice } from './pack-picker';
import { applyCharacters, figureHeadLift, onPackNotice, packList } from './people/pack-draw';
import { castLookFor, validateCast, withBossLook, withProjectLook, type CastFile, type LookChoice } from '../core/cast';
import { setBossChoice } from './people/boss-look';
import { BOSS_LOOK, freeLeadHue, type TeamHue } from './people/look';
import '../core/layout-register';
import { wireLayouts } from './layout-live-wire';
import { freeDeskFor, freeHireSpotFor } from './seating';
import { createOfficeEditor } from './editor-ui/office-editor';
import { ISO_PROJECTION } from './layout-projection';
import { isConfigName } from '../core/configs';
import { RadioPlayer } from './radio-player';
import { drawBody } from './body';
import { drawIsoWorld, ISO_H, ISO_W, projectWorld } from './iso';
import { lobbyLife, lobbyWorld, whoOf } from './lobby-world';
import { shownPlan } from './shown-plan';
import { CameraControl } from './camera-control';
import { buildingRect, fitRect, SCENE_RECT } from './camera-frame';
import { runLoop } from './frame-guard';
import { blitScene } from './camera-view';
import { skyTopAt } from './iso-sky';
import { drawStageVignette } from './iso-light';
import { isNight, type Screen, type WorldState } from './world';
import { BackroomsTracker, personOf } from './backrooms-state';
import { roomTypeAt } from '../core/room-types';
import { EngWorld } from './eng-world';
import { wireBossMode } from './boss-mode';
import { snapshotName } from './snapshot-name';
import './style.css';

/** Time of day, weather and season come from the scene clock; the Scene button sets them (scene-settings-ui.ts). */
bindSceneSettings();

const ASLEEP_IF_QUIET_MS = 10 * 60_000;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const stage = $<HTMLCanvasElement>('stage');
const ctx = stage.getContext('2d')!;
const isoCanvas = document.createElement('canvas');
Object.assign(isoCanvas, { width: ISO_W, height: ISO_H });
const ictx = isoCanvas.getContext('2d')!;
const layoutEditor = createOfficeEditor({ stage, root: $('layout-editor'), toggle: $<HTMLButtonElement>('edit-office'), toCanvas: (cx, cy) => toIso(cx, cy), projection: ISO_PROJECTION });
const ui = {
  log: $('log'),
  roster: $('roster'),
  progress: $('progress'),
  dot: $('dot'),
  mode: $('mode'),
  empty: $('empty'),
  safe: $<HTMLInputElement>('safe'),
};

const chars = new Map<string, Character>();
/** Sessions waiting for a desk or seat, with the intro needed to seat them later. */
const overflow = new Map<string, AgentEvent>();
const progress = new Progress();
bindLogLink(ui.log);
const showNeeds = createNeedsBanner(stage.parentElement!, () => jumpToNextWaiting(performance.now()));
const records = new History();
const codeboard = new CodeBoard();
const engWorld = new EngWorld();
const editor = connectEditor();
const looks = new LookEditor($('look-editor'), { save: (project, choice) => saveConfig('cast', project === null ? withBossLook(cast, choice) : withProjectLook(cast, project, choice)) });
$('boss-look').addEventListener('click', () => {
  if (looks.isOpen()) return looks.close();
  looks.open({ sid: 'boss', project: null, name: null, base: BOSS_LOOK, choice: cast?.boss });
  void packPicker.refresh();
});
const packPicker = new PackPicker(document.querySelector<HTMLElement>('[data-look-packs]')!, {
  list: packList,
  current: () => configOf('characters'),
  save: (doc) => saveConfig('characters', doc),
});
onPackNotice((message) => showPackNotice($('pack-notice'), message));
onConfig('characters', (doc) => {
  applyCharacters(doc);
  void packPicker.refresh();
});
const drawer = new SessionDrawer($('drawer'), records, editor ? (sid) => editor({ type: 'openTerminal', sid }) : null, {
  allowed: () => !safe,
  open: (ch) => {
    looks.open({ sid: ch.sid, project: ch.project, name: ch.firstName(), base: panelLook(ch), choice: castLookFor(cast, ch.project) });
    void packPicker.refresh();
  },
});
if (editor) {
  const newAgent = $('new-agent');
  newAgent.hidden = false;
  newAgent.addEventListener('click', () => editor({ type: 'newAgent' }));
}
const effects: Effect[] = [];
const dog = new OfficeDog((x, y) => street.laneShut(x, y));
const canteen = new CanteenLife();
const away = new AwayLog();
const awayCard = new AwayCard($('away'), away, () => safe);
const traffic = new Traffic();
const street = new StreetPopulation();
/** Hires ride in and out on the bus (commute.ts). */
const commute = new Commute(trafficBusStop(traffic));
const radio = new RadioPlayer();
const radioToggle = $<HTMLInputElement>('radio');
radioToggle.checked = localStorage.getItem('bullpen.radio') === '1';
if (radioToggle.checked) window.addEventListener('pointerdown', () => radio.setEnabled(radioToggle.checked), { once: true });
radioToggle.addEventListener('change', () => {
  radio.setEnabled(radioToggle.checked);
  localStorage.setItem('bullpen.radio', radioToggle.checked ? '1' : '0');
});
$('radio-label').addEventListener('pointerenter', () => {
  $('radio-label').title = `Office radio: a quiet chiptune loop, bright by day, mellow at night (${radio.label()})`;
});
/** Where the bus pulls over: by the bus stop on the pavement. */
const BUS_STOP_X = 21;
const sim: SimContext = {
  res: new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y), noWaiting),
  crowd: new Crowd(),
  occupied: (tile, who) => sim.res.isTaken(tile, who) || [...chars.values()].some((c) => c.sid !== who && c.takes(tile)) || bossMode.holds(tile),
  bossAway: () => bossMode.away(), bossPush: () => bossMode.push(),
  get live() {
    return mode === 'live';
  },
  locate: (idOrName) => chars.get(idOrName) ?? [...chars.values()].find((c) => c.project === idOrName),
  get hour() {
    return sceneHour();
  },
  get weather() {
    return sceneWeather();
  },
  partnerFor: (who, now) => [...chars.values()].find((c) => c !== who && c.canJoin(now)),
};
let mode: 'live' | 'replay' = 'live';
wireLayouts({ chars, overflow, sim, dog, admit: (ev) => handleEvent(ev, performance.now(), false) }, $('pack-notice'));
let archived = 0;
/** What the Library, Archive and Boss rooms show of the agents. */
const backrooms = new BackroomsTracker();
/** Hires walk in one after another, this far apart. */
const HIRE_GAP_MS = 600;
let nextHireAt = 0;
/** Reports from coworkers who have since left the office, so the boss's pile doesn't shrink. */
let handedIn = 0;
/** What you (the boss) last said out loud, shown over your desk for a few seconds. */
let bossLine: BossNote | null = null;
/** The boss, for speech bubbles and who they turn to (the boss chair can move with the boss desk). */
const boss = (): { x: number; y: number; seated: boolean } => bossMode.at() ?? { x: BOSS_SEAT.x * TILE + 8, y: BOSS_SEAT.y * TILE + 13, seated: true };
let hovered: Character | null = null;
let safe = localStorage.getItem('bullpen.safe') === '1';
ui.safe.checked = safe;
ui.safe.addEventListener('change', () => {
  safe = ui.safe.checked;
  localStorage.setItem('bullpen.safe', safe ? '1' : '0');
  if (safe) hideLog(ui.log);
  drawer.refresh(safe, true);
  if (safe) looks.close();
  awayCard.refresh();
});

/** Who holds a place now (helpers walking out to the bus have given theirs up). */
const placed = (): Character[] => [...chars.values()].filter((c) => !commute.has(c.sid));

/** Everyone in the office gets their own name. */
function name(ch: Character): void {
  ch.givenName = uniqueName(ch.sid, new Set([...chars.values()].map((c) => c.firstName())));
}

/** Chosen looks per project (cast.json), applied to every lead as it arrives or changes. */
let cast: CastFile | null = null;
onConfig('cast', (doc) => {
  cast = validateCast(doc);
  setBossChoice(cast?.boss ?? null);
  for (const c of chars.values()) c.applyChoice(lookChoice(c.sid, c.project));
});

/** Leads without a chosen look get a hue no other lead in the room wears (one colour per agent, scene and UI). */
const autoHues = new Map<string, TeamHue>();
function lookChoice(sid: string, project: string): LookChoice | undefined {
  const chosen = castLookFor(cast, project);
  if (chosen?.team) return chosen;
  if (!autoHues.has(sid)) autoHues.set(sid, freeLeadHue(sid, [...chars.values()].filter((c) => c.sid !== sid && !c.isSubagent()).map((c) => c.look.team).filter((t): t is TeamHue => t !== null)));
  return { ...chosen, team: autoHues.get(sid)! };
}

function ensureLead(sid: string, project: string, lastActive: number, now: number, title?: string): Character | undefined {
  const existing = chars.get(sid);
  if (existing) {
    if (project !== 'session') existing.project = project;
    if (title) existing.title = title;
    existing.applyChoice(lookChoice(sid, existing.project));
    return existing;
  }
  const desk = freeDeskFor(placed());
  if (desk === null) {
    overflow.set(sid, { t: 'session', sid, ts: now, project, lastActive, ...(title ? { title } : {}) });
    return undefined;
  }
  overflow.delete(sid);
  const asleep = mode === 'live' && Date.now() - lastActive > ASLEEP_IF_QUIET_MS;
  const ch = new Character(sid, project, DESKS[desk]!.seat, desk, now, asleep);
  ch.title = title ?? null;
  ch.applyChoice(lookChoice(sid, project));
  name(ch);
  chars.set(sid, ch);
  return ch;
}

function hire(ev: Extract<AgentEvent, { t: 'subagent_start' }>, now: number): Character | undefined {
  const existing = chars.get(ev.sid);
  if (existing) return existing;
  const spot = freeHireSpotFor(placed());
  if (!spot) {
    overflow.set(ev.sid, ev);
    return undefined;
  }
  overflow.delete(ev.sid);
  const lead = chars.get(ev.parent);
  const ch = new Character(ev.sid, ev.label, spot.slot, null, now, false, ev.parent, ev.role, lead?.palette.shirt ?? '#f4efe1');
  ch.hiddenUntil = Math.max(now, nextHireAt);
  nextHireAt = ch.hiddenUntil + HIRE_GAP_MS;
  ch.homeSeated = spot.seated;
  name(ch);
  chars.set(ev.sid, ch);
  return ch;
}

function handleEvent(ev: AgentEvent, now: number, log: boolean): void {
  if (log) away.record(ev, ev.t === 'subagent_start' || chars.get(ev.sid)?.isSubagent() === true);
  debug.event(now);
  progress.apply(ev, now);
  tells.apply(ev, now);
  records.apply(ev, now);
  backrooms.apply(ev, now);
  codeboard.apply(ev, now);
  lobbyLife.push(ev, now, whoOf(ev, chars), log);
  engWorld.apply(ev, now);
  if (ev.t === 'session' || ev.t === 'subagent_start') {
    const isNew = !chars.has(ev.sid) && !overflow.has(ev.sid);
    const ch = ev.t === 'session' ? ensureLead(ev.sid, ev.project, ev.lastActive, now, ev.title) : hire(ev, now);
    if (isNew && log) appendLog(ui.log, ev, ch ?? (ev.t === 'subagent_start' ? chars.get(ev.parent) : undefined), safe);
    if (isNew && log) traffic.call(ev.t === 'session' ? 'taxi' : 'bus', ev.t === 'session' ? DOOR.x : BUS_STOP_X, ev.t === 'session' ? null : busSignFor(chars.get(ev.parent)));
    if (isNew && log && ch && ev.t === 'subagent_start') commute.arrive(ch, now);
    return;
  }
  if (log) streetEvent(traffic, ev, now);
  const ch = chars.get(ev.sid);
  if (!ch) return;
  if (ev.t === 'title') {
    ch.title = ev.title;
    return;
  }
  ch.push(ev, now);
  if (ev.t === 'prompt' && !ch.isSubagent()) {
    bossLine = noteFor(ev.text, ch, now);
  }
  if (ev.t === 'compact') archived += 1;
  if (log && ev.t !== 'thinking') appendLog(ui.log, ev, ch, safe);
}

function onMessage(m: ServerMessage): void {
  const now = performance.now();
  if (m.type === 'hello') {
    mode = m.mode;
    for (const [name, doc] of Object.entries(m.config ?? {})) if (isConfigName(name)) receiveConfig(name, doc);
    dropUnknown(m.sessions);
    const before = new Set(chars.keys());
    m.sessions.forEach((s) => handleEvent(s, now, false));
    if (mode === 'replay') settleNewcomers(chars.values(), before, now, sim);
    return layoutEditor.connected();
  }
  if (m.type === 'config') return receiveConfig(m.name, m.doc);
  if (m.type === 'layout') return layoutEditor.onLayout(m.key, m.doc);
  if (m.type === 'event') handleEvent(m.event, now, true);
}

/** A fresh hello (say after the server restarted) lists who is really here: everyone else leaves. */
function dropUnknown(sessions: readonly AgentEvent[]): void {
  const here = new Set(sessions.map((s) => s.sid));
  const known = (sid: string, parent: string | null): boolean => here.has(sid) || (parent !== null && here.has(parent));
  for (const [sid, ev] of overflow) {
    if (!known(sid, ev.t === 'subagent_start' ? ev.parent : null)) overflow.delete(sid);
  }
  const now = performance.now();
  for (const c of [...chars.values()]) if (!known(c.sid, c.parent)) leave(c, now);
}

let conn: ConnState = 'connecting';
const debug = new DebugView($('debug'));

/** Rows for the debug view: first names and states only, nothing from prompts or titles. */
function debugAgents(now: number): ReturnType<Parameters<DebugView['frame']>[1]> {
  const agents = [...chars.values()].map((c) => ({
    sid: c.sid,
    name: c.firstName(),
    kind: c.isSubagent() ? ('hire' as const) : ('lead' as const),
    state: statusOf(c, now).text,
    quietMs: now - c.lastEventAt,
    context: progress.contextOf(c.sid)?.share ?? null,
  }));
  return { conn, mode, agents };
}

function onState(s: ConnState): void {
  conn = s;
  ui.dot.dataset.state = s;
  const labels: Record<ConnState, string> = {
    connecting: 'connecting…',
    open: mode === 'replay' ? 'replay' : 'live',
    closed: 'reconnecting…',
    denied: 'cannot connect: is Pixel Coworkers running? If it restarted, open the new link it printed',
  };
  ui.mode.textContent = labels[s];
}

/** The boss turns toward whoever is standing at the boss desk to report or ask. */
function bossLook(all: readonly Character[]): 'down' | 'left' | 'right' {
  const visitor = all.find((c) => (c.act() === 'report' || c.act() === 'ask') && c.intent?.arrivedAt !== null);
  if (!visitor) return 'down';
  const dx = visitor.x - boss().x;
  return Math.abs(dx) < 6 ? 'down' : dx < 0 ? 'left' : 'right';
}

const NEIGHBOUR_PX = 5 * TILE;
const HIGH_FIVE_REACH_PX = 1.5 * TILE;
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
    // Someone has to be the talker: two quiet types just nod and get on with it.
    if (!b || (!traitsFor(a.sid).sociable && !traitsFor(b.sid).sociable)) continue;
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
    const bothStill = !other.pose(now).seated && !source.pose(now).seated && other.isStillOrStuck() && source.isStillOrStuck();
    if (happy && i === 0 && canHighFive(other.x, other.y, source.x, source.y, bothStill, HIGH_FIVE_REACH_PX)) {
      other.startPair('highfive', now + delay);
      source.lookAt(other.x, other.y, 1400, now);
      source.startPair('highfive', now + delay);
    } else if (happy) other.cheer(now + delay + 200);
  });
}

/** A hire handing its report to its lead: the lead turns to take the paper. */
function receiveReport(giver: Character, now: number): void {
  const lead = giver.parent ? chars.get(giver.parent) : undefined;
  if (!lead || lead.isHidden(now) || Math.hypot(lead.x - giver.x, lead.y - giver.y) > NEIGHBOUR_PX) return;
  lead.lookAt(giver.x, giver.y, 1400, now);
  giver.lookAt(lead.x, lead.y, 1400, now);
  lead.startPair('receive', now);
}

/** Colours added to stylesheets lately, newest first: they end up as swatches in the studio. */
let swatches: readonly string[] = [];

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
  for (const c of all) if (c.act() === 'type' && c.intent) swatches = swatchesFrom(swatches, c.intent.label, c.intent.lines);
  const boardSid = progress.latestTodoSession();
  const hour = sceneHour();
  const engPeople = all.map((c) => ({ sid: c.sid, desk: c.desk, parent: c.parent, arrived: !!c.intent && c.intent.arrivedAt !== null, act: () => c.act(), isSubagent: () => c.isSubagent(), tile: [c.x / TILE, (c.y - 6) / TILE] as const }));
  const onSnack = (c: Character): boolean => c.isUsing('snack');
  canteen.update(all.map((c) => ({ id: c.sid, atCoffee: c.isAtCoffee(), atSnack: onSnack(c) })), now, hour);
  return {
    t: now,
    hour,
    eng: engWorld.view(engPeople, now, isNight(hour), boardSid, (sid) => progress.contextOf(sid)?.share ?? null),
    screens,
    notes,
    terminalBusy: busyAt('bash'),
    build: codeboard.build().state,
    files: codeboard.files(8),
    serversUp: codeboard.serversUp(),
    kioskBusy: busyAt('surf'),
    printBusy: busyAt('publish'),
    studioBusy: busyAt('design'),
    swatches,
    cabinetBusy: busyAt('read'),
    mailBusy: busyAt('mail'),
    coffeeBusy: all.some((c) => c.isAtCoffee()),
    canteen: canteen.state(now),
    snackSeated: new Set(all.filter(onSnack).map((c) => `${Math.floor(c.x / TILE)},${Math.floor((c.y - 6) / TILE)}`)),
    ...progress.boardPlan(),
    archived,
    bossLook: bossLook(all),
    backrooms: backrooms.view(all.filter((c) => !c.isHidden(now)).map((c) => personOf(c, now)), now, (x, y) => roomTypeAt(FLOORS[0]!, x, y) ?? ''),
    coats: all.filter((c) => !c.isSubagent() && c.coatHung).map((c) => c.palette.shirt),
    deskPapers: new Map(all.filter((c) => c.desk !== null).map((c) => [c.desk!, c.failStreak()] as const)),
    busyDesks: new Set(all.filter((c) => c.desk !== null && c.act() !== null).map((c) => c.desk!)),
    bossPapers: handedIn + all.filter((c) => !c.isSubagent()).reduce((n, c) => n + c.reportsHandedIn, 0),
    ...lobbyWorld(shownPlan(), all, now),
    weather: sceneWeather(),
    bossWalk: bossMode.view(now),
  };
}

function view(): View {
  const dpr = window.devicePixelRatio || 1;
  const { scale, ox, oy } = camera.view(stage.width, stage.height);
  return { dpr, scale, width: stage.width, height: stage.height, ox, oy, project: projectWorld };
}

function render(now: number, ws: WorldState): void {
  const people = [...chars.values()].filter((c) => !c.isHidden(now)).map((c) => ({ c, pose: c.pose(now) }));
  hideBusProjects(safe);
  drawIsoWorld(ictx, ws, {
    people, dog, vehicles: traffic.vehicles, street,
    streetLife: streetDay.snapshot(ws.coats, [...chars.values()].filter((c) => c.isSubagent() && !c.isHidden(now)).length),
    now,
    drawPerson: (g, c, pose, x, y) => void drawBody(g, x, y, pose, c.palette, { key: c.sid, t: now, badge: c.badge }),
    glow: (c) => statusGlow(c, statusOf(c, now), view()),
    focus: (c) => !c.isSubagent() || c.isWaiting(now) || c === hovered || c.sid === rosterHovered() || (camera.isTracking() && c.sid === follow.sid),
  });
  layoutEditor.draw(ictx, now);
  const v = view();
  ctx.fillStyle = '#14111b';
  ctx.fillRect(0, 0, stage.width, stage.height);
  ctx.fillStyle = skyTopAt(ws.hour);
  ctx.fillRect(0, 0, stage.width, Math.max(0, v.oy + 1));
  blitScene(ctx, isoCanvas, v.scale, v.ox, v.oy, stage.width, stage.height);
  drawBoardWriting(ctx, v, safe);
  if (isNight(ws.hour)) drawStageVignette(ctx, stage.width, stage.height);
  drawOverlay(now, v);
}

/** The screen layer (cards, beacons, tags, bubbles) lives in scene-overlay.ts; effects stay here. */
function drawOverlay(now: number, v: View): void {
  if (layoutEditor.isOpen()) return;
  const bossNote = bossLine && now < bossLine.until ? noteBubble(bossLine) : null;
  drawSceneOverlay({
    ctx,
    view: v,
    now,
    people: [...chars.values()].filter((c) => !c.isHidden(now)),
    hovered: hovered ?? chars.get(rosterHovered() ?? '') ?? null,
    safe,
    waiting: (c) => statusOf(c, now).waiting,
    contextOf: (sid) => progress.contextOf(sid),
    bossNote: bossNote ? { at: boss(), bubble: bossNote } : null,
    door: overflow.size > 0 ? { at: { x: DOOR.x * TILE + 16, y: DOOR.y * TILE + 14, seated: false }, count: overflow.size } : null,
    followed: camera.isTracking() ? follow.sid : null, boss: bossMode.view(now),
    dog,
  });
  for (let i = effects.length - 1; i >= 0; i--) {
    if (!drawEffect(ctx, v, effects[i]!, now)) effects.splice(i, 1);
  }
}

function step(dt: number, now: number): void {
  for (const c of chars.values()) {
    c.update(dt, now, sim);
    const fresh = c.effects.splice(0);
    fresh.forEach((e) => reactToColleague(c, e, now));
    fresh.forEach((e) => LIFE.effect(c, e, now));
    if (c.handedOver === now) receiveReport(c, now);
    effects.push(...fresh);
    if (effects.length > 120) effects.splice(0, effects.length - 120);
    if (c.gone && c.isSubagent() && !commute.has(c.sid)) homeByBus(c, now);
    else if (c.gone) leave(c, now);
  }
  for (const sid of commute.update(now)) {
    const c = chars.get(sid);
    if (c) leave(c, now);
  }
  listen(now);
  smallTalk(now);
  celebrate(now);
  traffic.update(dt * 1000, now, sceneHour(), isSceneWorkday());
  traffic.crossingOccupied = street.crossingOccupied();
  // Hold the doors for exactly as long as someone is still stepping aboard (holdBus adds up, to 15 s).
  if (street.boarding() + commute.boarding() > 0 && traffic.busAtStop()) traffic.holdBus(dt * 1000);
  street.update(now, { hour: sceneHour(), vehicles: traffic.vehicles, agents: outsideTiles(now), dog, boss: bossMode.outdoors() });
  const company = dogCompany(now);
  dog.update(
    dt,
    now,
    [...chars.values()].filter((c) => !c.isHidden(now) && c.arrived()).map((c) => c.currentTile()),
    company ? { id: company.sid, tile: company.currentTile() } : undefined,
    bossMode.onFoot() ?? undefined,
  );
  camera.tick(dt, bossMode.step(dt, now) ?? (layoutEditor.isOpen() ? null : followPoint(now)));
  bossTalk.tick(now);
}

/**
 * Who the dog goes and sits with, most pressing first: someone waiting on you, a lead reporting to
 * the boss (a greeting at the door), someone eating in the canteen (begging for scraps).
 */
function dogCompany(now: number): Character | undefined {
  const here = [...chars.values()].filter((c) => !c.isHidden(now) && c.arrived());
  return (
    here.find((c) => statusOf(c, now).waiting) ??
    here.find((c) => !c.isSubagent() && c.act() === 'report' && c.intent?.arrivedAt !== null) ??
    here.find((c) => c.activity(now) === 'snack')
  );
}

/** Camera: Auto frames the building and follows whoever you jump to (N); any manual zoom or pan switches to Manual (camera-control.ts). */
const camera = new CameraControl({
  stage,
  indicator: $<HTMLButtonElement>('camera-mode'),
  editing: () => layoutEditor.isOpen(),
  frames: () => ({ fit: fitRect(), building: buildingRect(), scene: SCENE_RECT }),
});
const follow = { sid: '', until: 0 };
const bossTalk = wireBossTalk({ stage, chars, view, editor, launched: launchedSessions(), boss: () => bossMode.at(), chime: () => playUi(audio, 'mouse-click', view()),
  say: (text, to) => (bossLine = noteFor(text, { firstName: () => to }, performance.now())) });
const bossMode = wireBossMode({ stage, button: $<HTMLButtonElement>('boss-walk'), camera, drawer, chars, crowd: sim.crowd, safe: () => safe, hovered: () => hovered, toIso, editing: () => layoutEditor.isOpen(), dog, street, talk: bossTalk });

/** How long the camera stays on someone you jumped to. */
const FOLLOW_MS = 10_000;

/** Chibi people are 28 px tall (docs/CHIBI.md): the camera centres on their middle, the hit box reaches over the head. */
const FIGURE_MID = 16;
const FIGURE_TOP = 30;

/** Click someone: open their record and follow them, zoomed in, until the drawer closes or you move the camera. */
function startFollowing(ch: Character): void {
  drawer.open(ch);
  drawer.refresh(safe, true);
  Object.assign(follow, { sid: ch.sid, until: Infinity });
  camera.track(ch.firstName());
}

/** The person being followed (after N, or a click), as a scene point, while the follow lasts. */
function followPoint(now: number): [number, number] | null {
  if (camera.isTracking() && !drawer.isOpenFor(follow.sid)) {
    camera.untrack();
    follow.until = 0;
  }
  const who = now < follow.until ? chars.get(follow.sid) : undefined;
  if (!who || who.isHidden(now)) {
    camera.untrack();
    return null;
  }
  const [fx, fy] = projectWorld(who.x, who.y);
  return [fx, fy - FIGURE_MID];
}

/** A finished hire walks out to the bus stop instead of vanishing at the door. */
function homeByBus(c: Character, now: number): void {
  c.gone = false;
  sim.crowd.release(c.sid);
  sim.res.release(c.sid);
  commute.depart(c, now);
}

function leave(c: Character, now: number): void {
  if (c.isSubagent()) streetDay.helperDone();
  if (!c.isSubagent()) handedIn += c.reportsHandedIn;
  sim.crowd.release(c.sid);
  chars.delete(c.sid);
  autoHues.delete(c.sid);
  sim.res.release(c.sid);
  forgetPerson(c.sid);
  if (!c.isSubagent()) progress.forget(c.sid);
  else progress.forgetContext(c.sid);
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
  renderRoster(ui.roster, [...ordered, ...orphans], overflow.size, now, safe, (sid) => progress.contextOf(sid), (lead) => progress.team(lead));
  renderProgress(ui.progress, focusLeads(leads, list, [hovered?.sid ?? null, rosterHovered(), camera.isTracking() ? follow.sid : null]), progress, safe);
  drawer.refresh(safe);
  ui.empty.hidden = list.length > 0;
  const waiting = list.filter((c) => statusOf(c, now).waiting);
  document.title = waiting.length > 0 ? `(${waiting.length}) needs you · Pixel Coworkers` : 'Pixel Coworkers';
  showNeeds(waiting.map((c) => c.firstName()));
}

let last = performance.now();
let lastPanel = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  step(dt, now);
  render(now, worldState(now));
  debug.frame(now, () => debugAgents(now));
  looks.tick(now);
  if (now - lastPanel > 400) {
    lastPanel = now;
    refreshPanel(now);
  }
}

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const box = stage.parentElement!.getBoundingClientRect();
  stage.width = Math.floor(box.width * dpr);
  stage.height = Math.floor(box.height * dpr);
  stage.style.width = `${box.width}px`;
  stage.style.height = `${box.height}px`;
}

stage.addEventListener('dblclick', () => camera.auto());

/** Jump to the next person who needs you (cycling through them), and follow them for a while. */
function jumpToNextWaiting(now: number): void {
  const waiting = [...chars.values()].filter((c) => !c.isHidden(now) && statusOf(c, now).waiting);
  if (waiting.length === 0) return;
  const at = waiting.findIndex((c) => c.sid === follow.sid);
  const next = waiting[(at + 1) % waiting.length]!;
  Object.assign(follow, { sid: next.sid, until: now + FOLLOW_MS });
  const [fx, fy] = projectWorld(next.x, next.y);
  camera.lookAt(fx, fy - FIGURE_MID);
}

/** Keys: + / - zoom, 0 fits the building, 1 back to auto, WASD / arrows move the camera, N jumps to whoever needs you, E edits the office, Shift+D debug. */
window.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  if (e.ctrlKey || e.metaKey || e.altKey || target?.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (camera.panKey(e.key)) return void e.preventDefault();
  const keys: Record<string, () => void> = {
    '+': () => camera.zoomStep(1),
    '=': () => camera.zoomStep(1),
    '-': () => camera.zoomStep(-1),
    '0': () => camera.fit(),
    '1': () => camera.auto(),
    n: () => jumpToNextWaiting(performance.now()),
    D: () => debug.toggle(),
    N: () => jumpToNextWaiting(performance.now()),
    e: () => layoutEditor.show(),
    E: () => layoutEditor.show(),
  };
  const run = keys[e.key];
  if (!run) return;
  e.preventDefault();
  run();
});

/** The iso canvas pixel under a point on the page. */
function toIso(clientX: number, clientY: number): [number, number] {
  const v = view();
  const r = stage.getBoundingClientRect();
  return [((clientX - r.left) * v.dpr - v.ox) / v.scale, ((clientY - r.top) * v.dpr - v.oy) / v.scale];
}

stage.addEventListener('mousemove', (e) => {
  if (layoutEditor.isOpen()) return void (hovered = null);
  const v = view();
  const [wx, wy] = toIso(e.clientX, e.clientY);
  hovered =
    [...chars.values()].find((c) => {
      const [fx, fy] = v.project ? v.project(c.x, c.y) : [c.x, c.y];
      return Math.abs(fx - wx) < 9 && wy > fy - figureHeadLift(FIGURE_TOP) && wy < fy + 4;
    }) ?? null;
  stage.style.cursor = hovered ? 'pointer' : 'default';
  const role = hovered?.role ? ` (${hovered.role})` : '';
  const where = hovered?.title ? ` · ${hovered.project}` : '';
  stage.title = hovered ? `${hovered.displayName()}${where}${role}: ${statusOf(hovered, performance.now()).text} (click to read everything)` : '';
});

stage.addEventListener('click', () => {
  if (camera.consumeClick()) return;
  if (hovered && !layoutEditor.isOpen()) startFollowing(hovered);
});
ui.roster.addEventListener('click', (e) => {
  const sid = (e.target as HTMLElement).closest<HTMLElement>('[data-sid]')?.dataset.sid;
  const ch = sid ? chars.get(sid) : undefined;
  if (ch) startFollowing(ch);
});

window.addEventListener('resize', resize);
resize();
const audio = wireAudio({ chars, effects, traffic, dog, view, debug, followed: () => (camera.isTracking() ? follow.sid : null) });
connect(onMessage, onState);
runLoop(frame);

/** Office people standing or walking outside the building (tiles), for passers-by to make way for. */
function outsideTiles(now: number): (readonly [number, number])[] {
  return [...chars.values()].filter((c) => !c.isHidden(now)).map((c) => [c.x / TILE, (c.y - 6) / TILE] as const).filter(([, y]) => y > FRAME.rows - 4);
}

/** Sessions whose todo list was all done last time we looked, so each finish is celebrated once. */
const finished = new Set<string>();

/** Confetti over a lead (and their team) the moment their whole todo list is done. */
function celebrate(now: number): void {
  for (const c of chars.values()) {
    if (c.isSubagent()) continue;
    const { done, total } = progress.todoCount(c.sid);
    const allDone = total > 0 && done === total;
    if (allDone && !finished.has(c.sid)) {
      finished.add(c.sid);
      effects.push({ kind: 'confetti', x: c.x, y: c.y - 6, born: now });
      street.notice(now);
      for (const mate of chars.values()) if (mate.parent === c.sid && !mate.isHidden(now)) effects.push({ kind: 'confetti', x: mate.x, y: mate.y - 6, born: now + 150 });
    } else if (!allDone) finished.delete(c.sid);
  }
}

/**
 * Snapshot: draw one frame with stream-safe forced on (no prompts, replies or code), then save it as
 * a PNG; where downloads are not allowed (editor webviews) it is copied to the clipboard instead.
 */
async function snapshot(): Promise<void> {
  const wasSafe = safe;
  safe = true;
  const now = performance.now();
  render(now, worldState(now));
  safe = wasSafe;
  const blob = await new Promise<Blob | null>((ok) => stage.toBlob(ok, 'image/png'));
  if (!blob) return;
  if (window.__BULLPEN__) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      flashButton('Copied');
    } catch {
      flashButton('Not allowed here');
    }
    return;
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: snapshotName(new Date()) });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  flashButton('Saved');
}

const snapButton = $<HTMLButtonElement>('snap');
function flashButton(text: string): void {
  snapButton.textContent = text;
  setTimeout(() => (snapButton.textContent = 'Snapshot'), 1600);
}
snapButton.addEventListener('click', () => void snapshot());
