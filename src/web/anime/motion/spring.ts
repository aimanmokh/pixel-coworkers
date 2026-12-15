/** A damped spring following a goal, stepped in short fixed slices so any frame rate feels the same. */
export class Spring {
  value = 0;
  private speed = 0;

  /** `hz` how fast it swings, `damping` 1 for none past the goal, less to swing past and settle. */
  constructor(private readonly hz: number, private readonly damping: number) {}

  step(goal: number, dt: number): void {
    const w = 2 * Math.PI * this.hz;
    this.speed += (w * w * (goal - this.value) - 2 * this.damping * w * this.speed) * dt;
    this.value += this.speed * dt;
  }

  /** A knock: adds speed at once. */
  kick(speed: number): void {
    this.speed += speed;
  }

  rest(): void {
    this.value = 0;
    this.speed = 0;
  }
}

/** Follows a value slowly: what it was a moment ago. */
export const trail = (from: number, to: number, seconds: number, dt: number): number => from + (to - from) * (1 - Math.exp(-dt / seconds));

/**
 * A whole number of pixels that sticks: it only moves on when the value is clearly past the
 * halfway point, so nothing flickers between two pixels.
 */
export class Steps {
  value = 0;

  constructor(private readonly lo: number, private readonly hi: number, private readonly stick = 0.15) {}

  see(value: number): number {
    if (Math.abs(value - this.value) > 0.5 + this.stick) this.value = Math.min(this.hi, Math.max(this.lo, Math.round(value))) || 0;
    return this.value;
  }

  rest(): void {
    this.value = 0;
  }
}
