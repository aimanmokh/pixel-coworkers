import { animeCacheSize, animeHead, drawAnime } from '../src/web/anime/draw';
import { animeLookFor } from '../src/web/anime/looks';
import { CrowdMotion } from '../src/web/anime/motion/crowd';
import { NO_MOTION, type MotionDetail } from '../src/web/anime/motion/person-motion';
import { windAt } from '../src/web/anime/motion/wind';
import { ANIME_STILL, type AnimeLook, type AnimeMood, type AnimePose, type AnimeState } from '../src/web/anime/types';
import { lookFor } from '../src/web/people/look';

/**
 * A pretend office: 20 people walking, sitting, talking and looking about for a minute at 60
 * frames a second, with the canvas stubbed out. Usage: npx tsx scripts/anime-bench.ts
 * Prints what drawing costs and how often a frame is already known.
 */

const PEOPLE = 20;
const SECONDS = 60;
const FPS = 60;
const DT = 1 / FPS;

let canvases = 0;
const ctx = { drawImage: () => undefined, putImageData: () => undefined } as unknown as CanvasRenderingContext2D;
Object.assign(globalThis, {
  document: { createElement: () => (canvases++, { width: 0, height: 0, getContext: () => ctx }) },
  ImageData: class {},
});

/** A repeatable random number, so runs can be compared. */
let seed = 7;
const random = (): number => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 0x1000000;
const oneOf = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

const DESK: readonly AnimePose[] = ['sit', 'sit-type', 'sit-type', 'sit-type', 'sit-think', 'sit-drink'];
const ABOUT: readonly AnimePose[] = ['stand', 'stand', 'drink', 'phone', 'point'];
const MOODS: readonly (AnimeMood | null)[] = [null, null, null, null, 'happy', 'think', 'laugh', 'surprised'];

interface Actor {
  readonly sid: string;
  readonly look: AnimeLook;
  x: number;
  y: number;
  walking: boolean;
  walked: number;
  until: number;
  goal: number;
  body: number;
  turn: number;
  look_to: number;
  pose: AnimePose;
  mood: AnimeMood | null;
  readonly outdoors: boolean;
}

function decide(a: Actor, t: number): void {
  a.walking = random() < 0.3;
  a.until = t + (a.walking ? 1.5 + random() * 3 : 2 + random() * 8);
  a.goal = a.walking ? oneOf([45, 135, 225, 315]) : oneOf([45, 135, 225, 315, 20]);
  a.pose = a.walking ? 'stand' : oneOf(a.outdoors ? ABOUT : DESK);
}

function move(a: Actor, t: number): AnimeState {
  if (t >= a.until) decide(a, t);
  if (random() < 0.012) a.look_to = oneOf([0, 0, 0, -60, 60, 30, -35]);
  if (random() < 0.005) a.mood = oneOf(MOODS);
  const left = ((a.goal - a.body + 540) % 360) - 180;
  a.body = (a.body + left * (1 - Math.exp(-5.5 * DT)) + 360) % 360;
  a.turn += ((a.walking ? 0 : a.look_to) - a.turn) * (1 - Math.exp(-9 * DT));
  if (a.walking) {
    const way = (a.body * Math.PI) / 180;
    a.x += (70 * DT * (Math.cos(way) + Math.sin(way))) / Math.SQRT2;
    a.y += (70 * DT * (Math.cos(way) - Math.sin(way))) / Math.SQRT2;
    a.walked += 70 * DT;
  }
  const talking = a.mood === null && Math.floor(t / 4) % 5 === a.sid.length % 5;
  return {
    ...ANIME_STILL, body: a.body, turn: a.turn, pose: a.pose, mood: a.mood, phase: a.walking ? (a.walked / 32) % 1 : null, tick: Math.floor(t / 0.22),
    blink: (t * 0.31 + a.x) % 1 < 0.03, mouth: talking ? oneOf(['closed', 'half', 'open'] as const) : 'closed',
  };
}

function run(label: string, detail: MotionDetail | null): void {
  seed = 7;
  canvases = 0;
  const crowd = new CrowdMotion();
  const actors: Actor[] = Array.from({ length: PEOPLE }, (_, i) => ({
    sid: `bench-${label}-${i}`, look: animeLookFor(lookFor(`bench-${label}-${i}`), i % 2 ? 'f' : 'm'), x: 0, y: 0, walking: false, walked: 0, until: 0, goal: 45, body: 45, turn: 0, look_to: 0, pose: 'sit', mood: null, outdoors: i % 4 === 0,
  }));
  const costs: number[] = [];
  for (let f = 0; f < SECONDS * FPS; f++) {
    const t = f * DT;
    const states = actors.map((a) => move(a, t));
    const from = performance.now();
    actors.forEach((a, i) => {
      const s = states[i]!;
      const loose = detail ? crowd.step(a.sid, DT, { x: a.x, y: a.y, body: s.body, turn: s.turn, phase: s.phase, seated: s.pose.startsWith('sit'), wind: a.outdoors ? windAt(t) : 0 }, detail) : NO_MOTION;
      const state = { ...s, ...loose };
      drawAnime(ctx, a.look, state, a.x, a.y);
      animeHead(state, a.look);
    });
    costs.push(performance.now() - from);
  }
  const sorted = [...costs].sort((p, q) => p - q);
  const mean = costs.reduce((n, c) => n + c, 0) / costs.length;
  const draws = PEOPLE * costs.length;
  process.stdout.write(`${label.padEnd(8)} hit ${(100 * (1 - canvases / draws)).toFixed(1)} %  new frames ${(canvases / SECONDS).toFixed(0)}/s  mean ${mean.toFixed(3)} ms  p95 ${sorted[Math.floor(costs.length * 0.95)]!.toFixed(2)}  max ${sorted.at(-1)!.toFixed(1)}  ${JSON.stringify(animeCacheSize())}\n`);
}

run('warm-up', 'full');
run('still', null);
run('full', 'full');
run('low', 'low');
