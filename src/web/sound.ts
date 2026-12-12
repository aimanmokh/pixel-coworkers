/**
 * Optional sound cues, off by default: a soft two-note chime when someone needs you, a short
 * ding when tests pass, and a little rising run for a celebration. Synthesised with WebAudio,
 * so there are no audio files to ship. Each cue has a cooldown so a busy office never chatters.
 */

export type Cue = 'needs-you' | 'pass' | 'celebrate';

const NOTES: Readonly<Record<Cue, readonly number[]>> = {
  'needs-you': [880, 660],
  pass: [1320],
  celebrate: [523, 659, 784, 1047],
};
const COOLDOWN_MS: Readonly<Record<Cue, number>> = { 'needs-you': 8_000, pass: 4_000, celebrate: 10_000 };
const STEP_S = 0.11;
const VOLUME = 0.06;

export class Sounds {
  private ctx: AudioContext | null = null;
  private last = new Map<Cue, number>();
  enabled = false;

  /** Turn sounds on or off; turning on must happen in a click so the browser allows audio. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
    }
  }

  play(cue: Cue, now: number): void {
    if (!this.enabled || !this.ctx) return;
    if (now - (this.last.get(cue) ?? -Infinity) < COOLDOWN_MS[cue]) return;
    this.last.set(cue, now);
    const start = this.ctx.currentTime;
    NOTES[cue].forEach((freq, i) => this.note(freq, start + i * STEP_S));
  }

  private note(freq: number, at: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(VOLUME, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.4);
  }
}
