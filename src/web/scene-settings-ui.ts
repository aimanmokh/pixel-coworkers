import './scene-settings.css';
import { connectEditor } from './editor';
import { feedbackControl } from './feedback-control';
import { onSceneChange, resetScene, sceneHour, sceneSettings, setSceneSettings, urlLocks, urlScene } from './scene-clock';
import { seasonOf } from './season';
import { CHAT_BUBBLES, hhmm, presetAt, SEASONS, SPEEDS, TIME_PRESETS, WEATHERS, type SceneSettings, type SpeedId, type TimePreset, type UrlScene } from './scene-time';

/**
 * The Scene popover by the Radio toggle: time of day (Auto, four presets, an hour slider), weather,
 * season and how fast the scene day runs, how chat bubbles show, plus Reset to Auto and a quiet Send feedback link. Built like the sound mixer: the
 * button opens it and focuses the first control, arrows move within a group, Escape (or a click
 * outside) closes it and gives focus back. The button shows the scene time.
 */

type Group = 'time' | 'weather' | 'season' | 'bubbles';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The choices of each group, Auto first. */
export const GROUPS: Readonly<Record<Group, readonly { readonly value: string; readonly label: string }[]>> = {
  time: [{ value: 'auto', label: 'Auto' }, ...(Object.keys(TIME_PRESETS) as TimePreset[]).map((p) => ({ value: p, label: cap(p) }))],
  weather: [{ value: 'auto', label: 'Auto' }, ...WEATHERS.map((w) => ({ value: w, label: cap(w) }))],
  season: [{ value: 'auto', label: 'Auto' }, ...SEASONS.map((s) => ({ value: s, label: cap(s) }))],
  bubbles: CHAT_BUBBLES.map((b) => ({ value: b, label: b === 'important' ? 'Important only' : cap(b) })),
};

const LEGENDS: Readonly<Record<Group, string>> = { time: 'Time', weather: 'Weather', season: 'Season', bubbles: 'Chat bubbles' };

const HINTS: Readonly<Record<Group, string>> = {
  time: 'Auto follows your clock',
  weather: 'Auto rolls it by the date',
  season: 'Auto follows the month',
  bubbles: 'Always: everyone talks in full. Auto: chips when zoomed out. Important only: leads, people waiting on you and whoever you point at',
};

const NO_URL: UrlScene = { hour: null, weather: null, month: null, weekday: null };

/** Which choice of a group shows as picked ('' for an hour off the presets): what the page address holds, else the settings. */
export function choiceOf(s: SceneSettings, group: Group, url: UrlScene = NO_URL): string {
  if (group === 'bubbles') return s.bubbles;
  if (group === 'weather') return url.weather ?? s.weather;
  if (group === 'season') return url.month === null ? s.season : seasonOf(url.month);
  const time = url.hour ?? s.time;
  return time === 'auto' ? 'auto' : (presetAt(time) ?? '');
}

/** The settings after picking `value` in `group`. */
export function pick(group: Group, value: string): Partial<SceneSettings> {
  if (group !== 'time') return { [group]: value } as Partial<SceneSettings>;
  return { time: value === 'auto' ? 'auto' : TIME_PRESETS[value as TimePreset] };
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), props);

function chips(group: Group, locked: boolean): HTMLFieldSetElement {
  const set = el('fieldset', { className: 'scene-group', disabled: locked, title: locked ? 'Set by the page address (URL)' : HINTS[group] });
  set.append(el('legend', { textContent: LEGENDS[group] }));
  const row = el('div', { className: 'scene-chips' });
  for (const c of GROUPS[group]) {
    const input = el('input', { type: 'radio', name: `scene-${group}`, value: c.value });
    input.addEventListener('change', () => input.checked && setSceneSettings(pick(group, c.value)));
    const label = el('label', { className: 'scene-chip' });
    label.append(input, el('span', { textContent: c.label }));
    row.append(label);
  }
  set.append(row);
  return set;
}

function hourRow(locked: boolean): HTMLElement {
  const input = el('input', { type: 'range', id: 'scene-hour', min: '0', max: '24', step: '0.25', disabled: locked });
  const out = el('output', { textContent: hhmm(sceneHour()) });
  out.htmlFor.add('scene-hour');
  input.addEventListener('input', () => {
    const h = Number(input.value) % 24;
    out.textContent = hhmm(h);
    input.setAttribute('aria-valuetext', out.textContent);
    setSceneSettings({ time: h });
  });
  const row = el('div', { className: 'scene-hour' });
  row.append(el('label', { htmlFor: 'scene-hour', textContent: 'Hour' }), input, out);
  return row;
}

function speedRow(locked: boolean): HTMLElement {
  const select = el('select', { id: 'scene-speed', disabled: locked });
  for (const s of SPEEDS) select.append(el('option', { value: s.id, textContent: s.label }));
  select.addEventListener('change', () => setSceneSettings({ speed: select.value as SpeedId }));
  const row = el('div', { className: 'scene-speed', title: locked ? 'The page address (URL) holds the hour still' : 'Faster days run on from the scene time and wrap past midnight' });
  row.append(el('label', { htmlFor: 'scene-speed', textContent: 'Time speed' }), select);
  return row;
}

function build(panel: HTMLElement): void {
  const locks = urlLocks();
  const head = el('p', { className: 'scene-head' });
  head.append('Scene', el('span', { className: 'scene-now' }));
  const reset = el('button', { type: 'button', className: 'scene-reset', textContent: 'Reset to Auto' });
  reset.addEventListener('click', resetScene);
  const note = el('p', { className: 'scene-note', textContent: 'Lighting, street, office hours and sound follow the scene clock.' });
  const locked = locks.time || locks.weather || locks.season;
  if (locked) note.textContent = 'Some settings are held by the page address (?hour=, ?weather=, ?month=).';
  panel.replaceChildren(head, chips('time', locks.time), hourRow(locks.time), speedRow(locks.time), chips('weather', locks.weather), chips('season', locks.season), chips('bubbles', false), reset, note, feedbackControl(connectEditor()));
}

/** Show the settings in the controls (the slider follows the clock unless it is being dragged). */
function sync(panel: HTMLElement): void {
  const s = sceneSettings();
  for (const group of Object.keys(GROUPS) as Group[]) {
    const want = choiceOf(s, group, urlScene());
    panel.querySelectorAll<HTMLInputElement>(`input[name="scene-${group}"]`).forEach((i) => (i.checked = i.value === want));
  }
  const speed = panel.querySelector<HTMLSelectElement>('#scene-speed');
  if (speed) speed.value = s.speed;
  tickPanel(panel);
}

function tickPanel(panel: HTMLElement): void {
  const now = hhmm(sceneHour());
  const head = panel.querySelector('.scene-now');
  if (head) head.textContent = now;
  const slider = panel.querySelector<HTMLInputElement>('#scene-hour');
  if (!slider || document.activeElement === slider) return;
  slider.value = String(Math.round(sceneHour() * 4) / 4);
  slider.setAttribute('aria-valuetext', now);
  slider.nextElementSibling!.textContent = now;
}

function bindPopover(button: HTMLElement, panel: HTMLElement): void {
  const show = (open: boolean, refocus = false): void => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      sync(panel);
      (panel.querySelector<HTMLInputElement>('input:checked:not(:disabled)') ?? panel.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), button'))?.focus();
    } else if (refocus) button.focus();
  };
  button.addEventListener('click', () => show(panel.hidden));
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    show(false, true);
  });
  document.addEventListener('pointerdown', (e) => {
    const inside = e.target instanceof Node && (panel.contains(e.target) || button.contains(e.target));
    if (!panel.hidden && !inside) show(false);
  });
}

/** Wire the Scene button and popover (index.html); the button's readout ticks with the scene clock. */
export function bindSceneSettings(): void {
  const button = document.getElementById('scene-open');
  const panel = document.getElementById('scene-panel');
  const readout = button?.querySelector('[data-scene-time]');
  if (!button || !panel || !readout) return;
  build(panel);
  bindPopover(button, panel);
  onSceneChange(() => sync(panel));
  const tick = (): void => {
    readout.textContent = hhmm(sceneHour());
    if (!panel.hidden) tickPanel(panel);
  };
  tick();
  setInterval(tick, 250);
}
