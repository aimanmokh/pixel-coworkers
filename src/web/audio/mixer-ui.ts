import './mixer.css';
import { CATEGORIES, withLevel, type Category, type MixSettings } from './mix-rules';

/**
 * The mixer popover by the Sound toggle: a master and five category sliders, and an
 * "important only" switch. Keyboard first: the button opens it and focuses the first slider,
 * arrows move a slider, Escape (or a click outside) closes it and gives focus back.
 */

export interface MixerHost {
  get(): MixSettings;
  set(next: MixSettings): void;
}

type Channel = Category | 'master';

export const CHANNELS: readonly { readonly id: Channel; readonly name: string; readonly hint: string }[] = [
  { id: 'master', name: 'Master', hint: 'Everything' },
  { id: 'status', name: 'Status', hint: 'Needs you, pass, fail, turn finished, celebrate, compaction' },
  { id: 'office', name: 'Office', hint: 'Typing, clicks, chairs, footsteps, printer, phone, bell, doors' },
  { id: 'breaks', name: 'Breaks', hint: 'Coffee, fridge, microwave, vending, ping-pong, arcade, bin' },
  { id: 'street', name: 'Street', hint: 'Bus, horn, sweeper, crossing beeper' },
  { id: 'ambience', name: 'Ambience', hint: 'Room tone, traffic, rain, wind, birds, crickets, server fans, canteen' },
];

/** A slider value (0..1) as the percentage it shows. */
export const percent = (v: number): string => `${Math.round(v * 100)}%`;

export function levelOf(mix: MixSettings, id: Channel): number {
  return id === 'master' ? mix.master : mix.levels[id];
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), props);

function sliderRow(ch: (typeof CHANNELS)[number], host: MixerHost): HTMLElement {
  const id = `mix-${ch.id}`;
  const input = el('input', { type: 'range', id, min: '0', max: '100', step: '5', value: String(Math.round(levelOf(host.get(), ch.id) * 100)) });
  const out = el('output', { textContent: percent(levelOf(host.get(), ch.id)) });
  out.htmlFor.add(id);
  input.addEventListener('input', () => {
    const next = withLevel(host.get(), ch.id, Number(input.value) / 100);
    host.set(next);
    out.textContent = percent(levelOf(next, ch.id));
    input.setAttribute('aria-valuetext', out.textContent);
  });
  const row = el('div', { className: ch.id === 'master' ? 'mix-row mix-master' : 'mix-row', title: ch.hint });
  row.append(el('label', { htmlFor: id, textContent: ch.name }), input, out);
  return row;
}

function importantRow(host: MixerHost): HTMLElement {
  const input = el('input', { type: 'checkbox', id: 'mix-important', checked: host.get().importantOnly });
  input.addEventListener('change', () => host.set({ ...host.get(), importantOnly: input.checked }));
  const track = el('span', { className: 'track' });
  track.append(el('span', { className: 'knob' }));
  const label = el('label', { className: 'toggle mix-important', title: 'Only the status cues: needs you, pass, fail, turn finished, celebrate, compaction, API error' });
  label.append(input, track, 'Important only');
  return label;
}

function build(panel: HTMLElement, host: MixerHost): void {
  const head = el('p', { className: 'mix-head', textContent: 'Sound mixer' });
  const note = el('p', { className: 'mix-note', textContent: 'Heard where the camera looks. Stream-safe keeps only status cues.' });
  panel.replaceChildren(head, ...CHANNELS.map((ch) => sliderRow(ch, host)), importantRow(host), note);
}

export function bindMixer(host: MixerHost): void {
  const button = document.getElementById('mixer-open');
  const panel = document.getElementById('mixer');
  if (!button || !panel) return;
  build(panel, host);
  const show = (open: boolean, refocus = false): void => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector<HTMLInputElement>('input')?.focus();
    else if (refocus) button.focus();
  };
  button.addEventListener('click', () => show(panel.hidden));
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    show(false, true);
  });
  document.addEventListener('pointerdown', (e) => {
    const inside = e.target instanceof Node && (panel.contains(e.target) || button.contains(e.target));
    if (!panel.hidden && !inside) show(false);
  });
}
