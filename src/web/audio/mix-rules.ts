/**
 * The mixer's rules as pure functions (docs/SOUND.md "Never chatter" and "Respect the user"):
 * five categories plus a master, per-sound cooldowns, a cap of six one-shots, ducking under the
 * important cues, and the modes that keep only status cues (important-only, stream-safe).
 */

export const CATEGORIES = ['status', 'office', 'breaks', 'street', 'ambience'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface MixSettings {
  readonly master: number;
  readonly levels: Readonly<Record<Category, number>>;
  /** Only status cues (needs you, pass, fail...). */
  readonly importantOnly: boolean;
}

export const DEFAULT_MIX: MixSettings = {
  master: 0.8,
  levels: { status: 0.7, office: 0.5, breaks: 0.45, street: 0.4, ambience: 0.35 },
  importantOnly: false,
};

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const levelOr = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : fallback);

/** Saved settings (JSON) back to a whole, valid mix; anything missing or broken keeps its default. */
export function parseMix(raw: string | null): MixSettings {
  let doc: unknown = null;
  try {
    doc = raw === null ? null : JSON.parse(raw);
  } catch {
    doc = null;
  }
  if (typeof doc !== 'object' || doc === null) return DEFAULT_MIX;
  const d = doc as { master?: unknown; levels?: Record<string, unknown>; importantOnly?: unknown };
  const saved = typeof d.levels === 'object' && d.levels !== null ? d.levels : {};
  const levels = Object.fromEntries(CATEGORIES.map((c) => [c, levelOr(saved[c], DEFAULT_MIX.levels[c])])) as Record<Category, number>;
  return { master: levelOr(d.master, DEFAULT_MIX.master), levels, importantOnly: d.importantOnly === true };
}

export function withLevel(mix: MixSettings, which: Category | 'master', value: number): MixSettings {
  if (which === 'master') return { ...mix, master: clamp01(value) };
  return { ...mix, levels: { ...mix.levels, [which]: clamp01(value) } };
}

/** Important-only and stream-safe both keep the status cues and nothing else. */
export function audible(category: Category, mode: { readonly importantOnly: boolean; readonly streamSafe: boolean }): boolean {
  return category === 'status' || (!mode.importantOnly && !mode.streamSafe);
}

/** The master gain to aim for: silent while the tab is hidden. */
export function masterTarget(mix: MixSettings, hidden: boolean): number {
  return hidden ? 0 : mix.master;
}

/* ------------------------------------------------------------------ cooldowns */

export type Cooldowns = ReadonlyMap<string, number>;

export function coolEnough(last: Cooldowns, id: string, now: number, cooldownMs: number): boolean {
  const at = last.get(id);
  return at === undefined || now - at >= cooldownMs;
}

export function markPlayed(last: Cooldowns, id: string, now: number): Cooldowns {
  return new Map(last).set(id, now);
}

/* ------------------------------------------------------------------ voice cap */

export const MAX_VOICES = 6;

export interface Voice {
  readonly key: number;
  readonly id: string;
  /** performance.now() time the voice is over. */
  readonly endsAt: number;
  /** Status cues may push out a world sound when the cap is reached. */
  readonly status: boolean;
}

export interface Admission {
  readonly admitted: boolean;
  readonly active: readonly Voice[];
  readonly evicted: Voice | null;
}

export function admitVoice(active: readonly Voice[], now: number, next: Voice): Admission {
  const live = active.filter((v) => v.endsAt > now);
  if (live.length < MAX_VOICES) return { admitted: true, active: [...live, next], evicted: null };
  const victim = next.status ? live.find((v) => !v.status) : undefined;
  if (!victim) return { admitted: false, active: live, evicted: null };
  return { admitted: true, active: [...live.filter((v) => v !== victim), next], evicted: victim };
}

/* ------------------------------------------------------------------ ducking */

/** Important cues lower everything else to `depth` for a moment. */
export const DUCK = { depth: 0.35, attackMs: 60, holdMs: 1200, releaseMs: 700 } as const;

/** The duck gain `ms` after an important cue started (1 = no duck). */
export function duckLevel(ms: number): number {
  const { depth, attackMs, holdMs, releaseMs } = DUCK;
  if (ms <= 0) return 1;
  if (ms < attackMs) return 1 - (1 - depth) * (ms / attackMs);
  if (ms <= attackMs + holdMs) return depth;
  const r = (ms - attackMs - holdMs) / releaseMs;
  return r >= 1 ? 1 : depth + (1 - depth) * r;
}
