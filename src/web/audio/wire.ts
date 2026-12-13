import { fitScale } from '../camera';
import { fitRect } from '../camera-frame';
import type { DebugView } from '../debug';
import { onServerMessage } from '../net';
import type { View } from '../overlay';
import { sceneHour, sceneSettings, sceneWeather, urlLocks } from '../scene-clock';
import { SoundDirector, type DirectorHost } from './director';
import { AudioEngine, type AudioTrace } from './engine';
import { SOUND_IDS, type SoundId } from './manifest';
import { bindMixer } from './mixer-ui';
import { CATEGORIES, parseMix } from './mix-rules';
import { SampleBank } from './samples';
import { soundLookup } from './sound-bank';
import type { AudioView } from './spatial';

/**
 * The one hook between the page and the sound engine: main.ts calls wireAudio once with what the
 * office is made of. From here sound listens to server events, looks at the world ten times a
 * second while on, and owns the Sound toggle, the tab-hidden mute and the stream-safe rule.
 */

export interface AudioHost extends Omit<DirectorHost, 'view'> {
  view(): View;
  readonly debug: DebugView;
}

const SOUND_KEY = 'bullpen.sound';
export const MIX_KEY = 'bullpen.mixer';
const TICK_MS = 100;

function audioView(v: View): AudioView {
  return { ...v, project: v.project ?? ((x, y) => [x, y]), fitScale: fitScale(v.width, v.height, fitRect()) };
}

const byId = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;

export function wireAudio(host: AudioHost): AudioEngine {
  const samples = new SampleBank();
  const engine = new AudioEngine(soundLookup(samples));
  const director = new SoundDirector(engine, { ...host, view: () => audioView(host.view()) }, {
    hour: sceneHour,
    weather: sceneWeather,
    /** Rain chosen on purpose (URL or Scene settings) is heard as heavy rain. */
    get forcedRain() {
      return sceneWeather() === 'rain' && (urlLocks().weather || sceneSettings().weather === 'rain');
    },
  });
  let mix = parseMix(localStorage.getItem(MIX_KEY));
  engine.setMix(mix);
  bindMixer({
    get: () => mix,
    set: (next) => {
      mix = next;
      engine.setMix(next);
      localStorage.setItem(MIX_KEY, JSON.stringify(next));
    },
  });
  bindToggle(engine, director, samples);
  bindPage(engine);
  onServerMessage((m) => m.type === 'event' && director.event(m.event, performance.now()));
  setInterval(() => director.tick(performance.now()), TICK_MS);
  host.debug.addSection((now) => traceText(engine.trace(now), samples));
  return engine;
}

/** A page sound with no place in the world (the boss's talk box): played only when Sound is on. */
export function playUi(engine: AudioEngine, id: SoundId, v: View): void {
  engine.play(id, null, audioView(v), performance.now());
}

/** The Sound toggle: off by default, remembered; a saved "on" wakes with the first click (browsers need one). */
function bindToggle(engine: AudioEngine, director: SoundDirector, samples: SampleBank): void {
  const toggle = byId<HTMLInputElement>('sound');
  if (!toggle) return;
  const apply = (): void => {
    if (toggle.checked && !engine.isEnabled()) director.reset();
    engine.setEnabled(toggle.checked);
    const ctx = engine.context();
    if (toggle.checked && ctx) samples.preload(SOUND_IDS, ctx);
  };
  toggle.checked = localStorage.getItem(SOUND_KEY) === '1';
  if (toggle.checked) window.addEventListener('pointerdown', apply, { once: true });
  toggle.addEventListener('change', () => {
    apply();
    localStorage.setItem(SOUND_KEY, toggle.checked ? '1' : '0');
  });
}

/** Mute while the tab is hidden; keep only status cues while Stream-safe is on. */
function bindPage(engine: AudioEngine): void {
  const safe = byId<HTMLInputElement>('safe');
  const syncSafe = (): void => engine.setStreamSafe(safe?.checked ?? false);
  syncSafe();
  safe?.addEventListener('change', syncSafe);
  engine.setHidden(document.hidden);
  document.addEventListener('visibilitychange', () => engine.setHidden(document.hidden));
}

/** The sound lines of the debug view (Shift+D): what the engine is doing, since it can't be heard there. */
export function traceText(t: AudioTrace, samples: { loaded(): number; failures: number }): string {
  const pct = (v: number): string => `${Math.round(v * 100)}`.padStart(3);
  const counts = Object.entries(t.counts).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(', ') || 'nothing yet';
  const beds = [...t.beds].map(([id, v]) => `${id} ${pct(v)}%`).join(', ') || 'none';
  return [
    `sound   ${t.state}, master ${pct(t.master)}%, duck ${pct(t.duck)}%, voices ${t.voices}`,
    `mix     ${CATEGORIES.map((c) => `${c} ${pct(t.buses[c])}`).join('  ')}`,
    `plays   ${counts}`,
    `recent  ${t.recent.join(' | ') || '—'}`,
    `beds    ${beds}`,
    `files   ${samples.loaded()} recordings loaded${samples.failures ? `, ${samples.failures} failed` : ''}`,
  ].join('\n');
}
