import { composeSong, hz, moodAt, songLabel, songSeed, type Mood, type Song } from './radio';
import { sceneDate } from './scene-clock';

/**
 * Plays the office radio with a look-ahead scheduler: every 50 ms it queues the notes due in
 * the next moment on the audio clock, so timing stays steady even when a frame is late. A new
 * song (or mood) is picked up only at the top of the loop, so the music never cuts mid-phrase.
 */

const LEAD_VOLUME = 0.03;
const BASS_VOLUME = 0.055;
const HAT_VOLUME = 0.018;
const TICK_MS = 50;

export class RadioPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private song: Song | null = null;
  private seed = -1;
  private mood: Mood = 'day';
  private step = 0;
  private nextAt = 0;

  /** Turn the radio on or off; turning on must happen in a click so the browser allows audio. */
  setEnabled(on: boolean): void {
    if (!on) return this.stop();
    if (!this.ctx) this.setUp();
    if (!this.master) {
      this.master = this.ctx!.createGain();
      this.master.connect(this.ctx!.destination);
    }
    void this.ctx!.resume();
    if (this.timer) return;
    this.step = 0;
    this.nextAt = this.ctx!.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  /** "song 1A2B · day", for the toggle's tooltip. Reads the clock only: never changes what is playing. */
  label(): string {
    return songLabel(sceneDate());
  }

  /** Notes already queued go to the old output, which is cut off, so turning back on never doubles them. */
  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.master?.disconnect();
    this.master = null;
    void this.ctx?.suspend();
  }

  private setUp(): void {
    const ctx = new AudioContext();
    this.ctx = ctx;
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;
  }

  private pickSong(d: Date): void {
    const seed = songSeed(d);
    const mood = moodAt(d);
    if (this.song && seed === this.seed && mood === this.mood) return;
    this.seed = seed;
    this.mood = mood;
    this.song = composeSong(seed, mood);
  }

  /** Queue every step that falls inside the look-ahead window (longer when the tab is hidden, as timers slow down). */
  private schedule(): void {
    const ctx = this.ctx!;
    const ahead = document.hidden ? 1.5 : 0.3;
    while (this.nextAt < ctx.currentTime + ahead) {
      if (this.step === 0 || !this.song) this.pickSong(sceneDate());
      const song = this.song!;
      const s = song.steps[this.step]!;
      const len = 60 / song.bpm / 2;
      if (s.lead !== null) this.tone('square', hz(s.lead), this.nextAt, len * 0.9, LEAD_VOLUME);
      if (s.bass !== null) this.tone('triangle', hz(s.bass), this.nextAt, len * 3, BASS_VOLUME);
      if (s.hat) this.hat(this.nextAt);
      this.nextAt += len;
      this.step = (this.step + 1) % song.steps.length;
    }
  }

  private tone(type: OscillatorType, freq: number, at: number, length: number, volume: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(this.master!);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  private hat(at: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(HAT_VOLUME, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(at);
    src.stop(at + 0.05);
  }
}
