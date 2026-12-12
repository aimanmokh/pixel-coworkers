import { admitVoice, audible, CATEGORIES, coolEnough, DEFAULT_MIX, DUCK, duckLevel, markPlayed, masterTarget, type Category, type Cooldowns, type MixSettings, type Voice } from './mix-rules';
import { spatialMix, type AudioView, type Placement, type WorldPoint } from './spatial';
import { whiteNoise, type BedStop, type Kit } from './synth-kit';

/**
 * The sound engine: master → (status | duck → office, breaks, street, ambience) → per-voice gain
 * and stereo pan. It applies the rules in mix-rules.ts (cooldowns, six voices, ducking, the modes
 * that keep only status cues) and the camera rules in spatial.ts. It never decides *when* a sound
 * plays: wire.ts does, from real events and world state.
 */

export interface SoundDef {
  readonly category: Category;
  readonly placement: Placement;
  readonly cooldownMs: number;
  /** Lowers everything else for a moment (needs you, failure, done). */
  readonly important: boolean;
  /** A one-shot: start it at `at` (audio clock) into `k.out`, return when it ends. */
  readonly play?: (k: Kit, at: number) => number;
  /** A bed: start it looping into `k.out`, return how to stop it. */
  readonly loop?: (k: Kit) => BedStop;
}

export type SoundLookup = (id: string) => SoundDef | undefined;
export type PlayResult = 'played' | 'off' | 'muted' | 'cooldown' | 'unseen' | 'cap' | 'unknown';

/** What the debug view (Shift+D) shows: proof of what played, since the sound itself can't be seen. */
export interface AudioTrace {
  readonly state: string;
  readonly master: number;
  readonly buses: Readonly<Record<Category, number>>;
  readonly duck: number;
  readonly voices: number;
  readonly counts: Readonly<Record<PlayResult, number>>;
  readonly recent: readonly string[];
  readonly beds: ReadonlyMap<string, number>;
}

interface Bed {
  readonly gain: GainNode;
  readonly stop: BedStop;
  level: number;
}

const RECENT = 6;
const SMOOTH_S = 0.06;
const BED_FADE_S = 0.8;
const NO_COUNTS: Record<PlayResult, number> = { played: 0, off: 0, muted: 0, cooldown: 0, unseen: 0, cap: 0, unknown: 0 };

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private duck: GainNode | null = null;
  private buses: Partial<Record<Category, GainNode>> = {};
  private noise: AudioBuffer | null = null;
  private mix: MixSettings = DEFAULT_MIX;
  private streamSafe = false;
  private hidden = false;
  private enabled = false;
  private cooldowns: Cooldowns = new Map();
  private voices: readonly Voice[] = [];
  private readonly voiceGains = new Map<number, GainNode>();
  private nextKey = 1;
  private duckAt = -Infinity;
  private readonly beds = new Map<string, Bed>();
  private counts: Record<PlayResult, number> = { ...NO_COUNTS };
  private recent: readonly string[] = [];

  constructor(private readonly lookup: SoundLookup) {}

  /** Turn on inside a click (browsers only start audio after one); off stops the beds and sleeps. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      for (const id of [...this.beds.keys()]) this.stopBed(id);
      void this.ctx?.suspend();
      return;
    }
    if (!this.ctx) this.build(new AudioContext());
    this.wake();
  }

  /** The audio context once sound has been turned on (for loading recordings). */
  context(): BaseAudioContext | null {
    return this.ctx;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setMix(mix: MixSettings): void {
    this.mix = mix;
    this.applyGains();
  }

  setStreamSafe(on: boolean): void {
    this.streamSafe = on;
    this.applyGains();
  }

  /** Tab hidden: silent and asleep; visible again: back as it was. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.applyGains();
    if (hidden) void this.ctx?.suspend();
    else if (this.enabled) this.wake();
  }

  play(id: string, at: WorldPoint | null, view: AudioView, now: number): PlayResult {
    const result = this.tryPlay(id, at, view, now);
    this.counts = { ...this.counts, [result]: this.counts[result] + 1 };
    return result;
  }

  /** Aim a bed at `level` (0..1) times what the camera sees of its place; started on first need. */
  bed(id: string, level: number, at: WorldPoint | null, view: AudioView): void {
    const def = this.lookup(id);
    if (!def?.loop || !this.ctx || !this.enabled) return;
    const target = level * spatialMix(view, at, 'bed').gain;
    let bed = this.beds.get(id);
    if (!bed && target <= 0) return;
    bed ??= this.startBed(id, def);
    if (Math.abs(bed.level - target) < 0.005) return;
    bed.level = target;
    bed.gain.gain.setTargetAtTime(target, this.ctx.currentTime, BED_FADE_S / 3);
  }

  trace(now: number): AudioTrace {
    const buses = Object.fromEntries(CATEGORIES.map((c) => [c, this.busTarget(c)])) as Record<Category, number>;
    return {
      state: this.ctx ? `${this.ctx.state}${this.enabled ? '' : ' (off)'}` : 'not started',
      master: this.ctx ? masterTarget(this.mix, this.hidden) : 0,
      buses,
      duck: duckLevel(now - this.duckAt),
      voices: this.voices.filter((v) => v.endsAt > now).length,
      counts: this.counts,
      recent: this.recent,
      beds: new Map([...this.beds].map(([id, b]) => [id, Math.round(b.level * 100) / 100])),
    };
  }

  /* ------------------------------------------------------------------ one-shots */

  private tryPlay(id: string, at: WorldPoint | null, view: AudioView, now: number): PlayResult {
    const def = this.lookup(id);
    if (!def?.play) return 'unknown';
    if (!this.enabled || !this.ctx) return 'off';
    if (this.hidden || !audible(def.category, { importantOnly: this.mix.importantOnly, streamSafe: this.streamSafe })) return 'muted';
    if (!coolEnough(this.cooldowns, id, now, def.cooldownMs)) return 'cooldown';
    const mix = spatialMix(view, at, def.placement);
    if (mix.gain < 0.01) return 'unseen';
    const voice: Voice = { key: this.nextKey++, id, endsAt: Infinity, status: def.category === 'status' };
    const admission = admitVoice(this.voices, now, voice);
    if (!admission.admitted) return 'cap';
    this.cooldowns = markPlayed(this.cooldowns, id, now);
    if (admission.evicted) this.cut(admission.evicted.key);
    const seconds = this.start(def, voice.key, mix.gain, mix.pan);
    this.voices = admission.active.map((v) => (v.key === voice.key ? { ...v, endsAt: now + seconds * 1000 } : v));
    if (def.important) this.duckOthers(now);
    this.recent = [`${id} g${mix.gain.toFixed(2)} p${mix.pan.toFixed(2)}`, ...this.recent].slice(0, RECENT);
    return 'played';
  }

  /** Build the voice (gain, pan) and start the sound; returns its length in seconds. */
  private start(def: SoundDef, key: number, gain: number, pan: number): number {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(this.buses[def.category]!);
    this.voiceGains.set(key, g);
    const t = ctx.currentTime + 0.01;
    const end = def.play!({ ctx, out: g, noise: this.noise! }, t);
    const seconds = Math.max(0.05, end - t);
    setTimeout(() => this.cut(key), (seconds + 0.2) * 1000);
    return seconds;
  }

  private cut(key: number): void {
    this.voiceGains.get(key)?.disconnect();
    this.voiceGains.delete(key);
  }

  private duckOthers(now: number): void {
    const g = this.duck!.gain;
    const t = this.ctx!.currentTime;
    const s = (ms: number): number => t + ms / 1000;
    g.cancelScheduledValues(t);
    g.setValueAtTime(duckLevel(now - this.duckAt), t);
    g.linearRampToValueAtTime(DUCK.depth, s(DUCK.attackMs));
    g.setValueAtTime(DUCK.depth, s(DUCK.attackMs + DUCK.holdMs));
    g.linearRampToValueAtTime(1, s(DUCK.attackMs + DUCK.holdMs + DUCK.releaseMs));
    this.duckAt = now;
  }

  /* ------------------------------------------------------------------ beds */

  private startBed(id: string, def: SoundDef): Bed {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.buses[def.category]!);
    const bed: Bed = { gain, stop: def.loop!({ ctx, out: gain, noise: this.noise! }), level: 0 };
    this.beds.set(id, bed);
    return bed;
  }

  private stopBed(id: string): void {
    const bed = this.beds.get(id);
    if (!bed) return;
    bed.stop();
    bed.gain.disconnect();
    this.beds.delete(id);
  }

  /* ------------------------------------------------------------------ graph */

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.noise = whiteNoise(ctx);
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.duck = ctx.createGain();
    this.duck.connect(this.master);
    for (const c of CATEGORIES) {
      const bus = ctx.createGain();
      bus.connect(c === 'status' ? this.master : this.duck);
      this.buses = { ...this.buses, [c]: bus };
    }
    this.applyGains();
  }

  private wake(): void {
    if (!this.hidden) void this.ctx?.resume();
  }

  private busTarget(c: Category): number {
    return audible(c, { importantOnly: this.mix.importantOnly, streamSafe: this.streamSafe }) ? this.mix.levels[c] : 0;
  }

  private applyGains(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(masterTarget(this.mix, this.hidden), t, SMOOTH_S);
    for (const c of CATEGORIES) this.buses[c]?.gain.setTargetAtTime(this.busTarget(c), t, SMOOTH_S);
  }
}
