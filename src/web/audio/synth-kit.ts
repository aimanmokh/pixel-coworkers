/**
 * Small WebAudio building blocks for the synthesised sounds: an enveloped tone and an enveloped,
 * filtered noise burst. Every sound is built from these, so levels stay gentle and consistent.
 */

export interface Kit {
  readonly ctx: BaseAudioContext;
  /** Where the sound goes (its voice: gain and pan, then the category). */
  readonly out: AudioNode;
  /** A second of white noise, shared. */
  readonly noise: AudioBuffer;
}

export interface ToneSpec {
  readonly type?: OscillatorType;
  readonly freq: number;
  /** Glide to this frequency over the note. */
  readonly freqEnd?: number;
  readonly at: number;
  readonly len: number;
  readonly vol: number;
  readonly attack?: number;
}

export interface NoiseSpec {
  readonly at: number;
  readonly len: number;
  readonly vol: number;
  readonly filter?: BiquadFilterType;
  readonly freq?: number;
  readonly freqEnd?: number;
  readonly q?: number;
  readonly attack?: number;
}

const SILENT = 0.0001;

function envelope(ctx: BaseAudioContext, at: number, len: number, vol: number, attack: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(SILENT, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(SILENT, at + len);
  return g;
}

/** One note; returns when it ends (seconds on the audio clock). */
export function tone(k: Kit, s: ToneSpec): number {
  const osc = k.ctx.createOscillator();
  osc.type = s.type ?? 'sine';
  osc.frequency.setValueAtTime(s.freq, s.at);
  if (s.freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(s.freqEnd, s.at + s.len);
  osc.connect(envelope(k.ctx, s.at, s.len, s.vol, s.attack ?? 0.008)).connect(k.out);
  osc.start(s.at);
  osc.stop(s.at + s.len + 0.02);
  return s.at + s.len;
}

/** A burst of filtered noise; returns when it ends. */
export function noise(k: Kit, s: NoiseSpec): number {
  const src = k.ctx.createBufferSource();
  src.buffer = k.noise;
  src.loop = true;
  const f = k.ctx.createBiquadFilter();
  f.type = s.filter ?? 'bandpass';
  f.frequency.setValueAtTime(s.freq ?? 1000, s.at);
  if (s.freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(s.freqEnd, s.at + s.len);
  f.Q.value = s.q ?? 1;
  src.connect(f).connect(envelope(k.ctx, s.at, s.len, s.vol, s.attack ?? 0.004)).connect(k.out);
  src.start(s.at, Math.random() * 0.5);
  src.stop(s.at + s.len + 0.02);
  return s.at + s.len;
}

/** A run of notes `step` seconds apart; returns when the last ends. */
export function notes(k: Kit, freqs: readonly number[], at: number, step: number, base: Omit<ToneSpec, 'freq' | 'at'>): number {
  return freqs.reduce((end, freq, i) => Math.max(end, tone(k, { ...base, freq, at: at + i * step })), at);
}

export function whiteNoise(ctx: BaseAudioContext, seconds = 1): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** A bed: a sound that runs until stopped. */
export type BedStop = () => void;
