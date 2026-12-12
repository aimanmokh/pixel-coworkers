/**
 * A tiny stand-in for WebAudio, enough to run the engine and every synth recipe in Node: nodes
 * remember what they connect to, params remember every value they are set or ramped to.
 */

export class FakeParam {
  private current: number;
  /** The highest value set or ramped to (the default value does not count). */
  peak = 0;
  readonly events: string[] = [];
  constructor(v = 1) {
    this.current = v;
  }
  get value(): number {
    return this.current;
  }
  set value(v: number) {
    this.peak = Math.max(this.peak, v);
    this.current = v;
  }
  private note(kind: string, v: number, t: number): this {
    if (!Number.isFinite(v) || !Number.isFinite(t)) throw new Error(`${kind}: bad value ${v} at ${t}`);
    this.events.push(`${kind} ${v}`);
    this.value = v;
    return this;
  }
  setValueAtTime(v: number, t: number): this {
    return this.note('set', v, t);
  }
  linearRampToValueAtTime(v: number, t: number): this {
    return this.note('lin', v, t);
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    if (v <= 0) throw new Error('exponential ramp to zero');
    return this.note('exp', v, t);
  }
  setTargetAtTime(v: number, t: number, _k: number): this {
    return this.note('target', v, t);
  }
  cancelScheduledValues(_t: number): this {
    return this;
  }
}

export class FakeNode {
  readonly outputs: unknown[] = [];
  disconnected = false;
  constructor(readonly kind: string, readonly ctx: FakeAudioContext) {
    ctx.nodes.push(this);
  }
  connect<T>(to: T): T {
    this.outputs.push(to);
    return to;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class Scheduled extends FakeNode {
  started: number | null = null;
  stopped: number | null = null;
  start(t = 0): void {
    this.started = t;
  }
  stop(t = 0): void {
    this.stopped = t;
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
}
export class FakeOsc extends Scheduled {
  type = 'sine';
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
}
export class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
  readonly gain = new FakeParam(0);
}
export class FakeSource extends Scheduled {
  buffer: unknown = null;
  loop = false;
  readonly playbackRate = new FakeParam(1);
}
export class FakePanner extends FakeNode {
  readonly pan = new FakeParam(0);
}

export class FakeAudioContext {
  readonly nodes: FakeNode[] = [];
  readonly sampleRate = 8000;
  currentTime = 0;
  state: 'running' | 'suspended' = 'suspended';
  readonly destination: FakeNode = new FakeNode('destination', this);
  createGain(): FakeGain {
    return new FakeGain('gain', this);
  }
  createOscillator(): FakeOsc {
    return new FakeOsc('osc', this);
  }
  createBiquadFilter(): FakeFilter {
    return new FakeFilter('filter', this);
  }
  createBufferSource(): FakeSource {
    return new FakeSource('source', this);
  }
  createStereoPanner(): FakePanner {
    return new FakePanner('panner', this);
  }
  createBuffer(_channels: number, length: number, rate: number): { length: number; sampleRate: number; duration: number; getChannelData: () => Float32Array } {
    const data = new Float32Array(length);
    return { length, sampleRate: rate, duration: length / rate, getChannelData: () => data };
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
  decodeAudioData(): Promise<never> {
    return Promise.reject(new Error('no decoder in tests'));
  }
}

/** Install as the global AudioContext; returns the contexts created, newest last. */
export function installFakeAudio(): FakeAudioContext[] {
  const made: FakeAudioContext[] = [];
  (globalThis as { AudioContext?: unknown }).AudioContext = class extends FakeAudioContext {
    constructor() {
      super();
      made.push(this);
    }
  };
  return made;
}
