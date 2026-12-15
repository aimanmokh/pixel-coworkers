import { ANIME_STILL, type AnimeExtra, type AnimeHair, type AnimeLook, type AnimeMood, type AnimeSex, type AnimeSkin, type AnimeState, type Ramp3, type Ramp4 } from '../anime/types';
import { SKINS, type Hair, type Look, type Pair } from '../people/look';

/**
 * Stand-in figures until the real drawing engine is in (engine.ts swaps it): plain blocks that show
 * the body angle, head turn, eyes, mood and pose clearly enough to check the behaviour.
 */

const HAIR: Readonly<Record<Hair, AnimeHair>> = {
  short: 'messy', buzz: 'messy', bald: 'messy', swept: 'spiky', curly: 'curly', long: 'long', bob: 'long', bun: 'ponytail', ponytail: 'ponytail', tudung: 'tudung',
};
const SKIN: readonly AnimeSkin[] = ['fair', 'fair', 'tan', 'tan', 'brown', 'deep'];
const SKIN_FILL: Readonly<Record<AnimeSkin, string>> = { fair: '#ffdcc2', tan: '#e0a374', brown: '#9a6440', deep: '#6e4630' };
const IRIS = ['#3a6fc0', '#24806f', '#5e3824', '#2a2233'] as const;
const INK = '#2b2233';

const ramp3 = (p: Pair): Ramp3 => [p[0], p[0], p[1]];
const ramp4 = (p: Pair): Ramp4 => [p[0], p[0], p[1], p[1]];

export function animeLookFor(look: Look, sex: AnimeSex): AnimeLook {
  const skin = Math.max(0, SKINS.findIndex((s) => s[0] === look.skin[0]));
  const kept: readonly AnimeExtra[] = ['tie', 'lanyard', 'glasses', 'beard', 'headphones', 'cap'];
  const skirt = look.outfit === 'skirt' || look.outfit === 'dress';
  return {
    key: `${look.key}|${sex}`,
    sex,
    skin: SKIN[skin]!,
    iris: IRIS[skin % IRIS.length]!,
    hair: HAIR[look.hair],
    hairColours: ramp4(look.hairColour),
    top: ramp3(look.outfit === 'blazer' ? look.outer : look.top),
    longSleeves: look.outfit !== 'tee',
    bottoms: ramp3(look.bottom),
    legs: skirt ? (look.hair === 'tudung' ? 'long-skirt' : 'skirt') : 'trousers',
    shoes: [look.shoe, look.shoe],
    extras: look.extras.filter((e): e is AnimeExtra & typeof e => (kept as readonly string[]).includes(e)),
  };
}

const sits = (s: AnimeState): boolean => s.pose === 'sit' || s.pose.startsWith('sit-') || s.pose === 'eat';

/** The top of the head, from the feet (y up is negative). */
export function animeHead(state: AnimeState, _look: AnimeLook): { readonly x: number; readonly y: number } {
  return { x: 0, y: -30 + state.nod + (sits(state) ? 1 : 0) };
}

const SIGN: Partial<Record<AnimeMood, readonly [string, string]>> = {
  laugh: ['=', '#ffd86b'], excited: ['+', '#ffe98a'], surprised: ['!', '#ffffff'], think: ['...', '#e9edf1'], worried: [',', '#a8e0ff'], angry: ['x', '#ff5a5a'], sleep: ['z', '#a9b8ff'], huh: ['?', '#ffffff'], love: ['v', '#f28bb0'],
};

type Put = (x: number, y: number, w: number, h: number, colour: string) => void;

function drawHead(put: Put, l: AnimeLook, s: AnimeState, top: number): void {
  const a = ((s.body + s.turn) * Math.PI) / 180;
  const lean = Math.round(s.tilt * 1.5);
  put(-6 + lean, top, 12, 13, INK);
  put(-5 + lean, top + 1, 10, 11, l.hairColours[1]);
  if (Math.cos(a) < -0.3) return;
  const face = Math.round(Math.sin(a) * 3);
  put(-3 + face + lean, top + 5, 7, 7, SKIN_FILL[l.skin]);
  const eyes = s.blink || s.mood === 'sleep' || s.mood === 'happy' || s.mood === 'laugh' ? 1 : 2;
  const look = s.glance ?? 0;
  for (const side of [-2, 1]) if (side * Math.sin(a) > -1.5) put(side + face + lean + look, top + 7, 1, eyes, INK);
  if (s.mouth !== 'closed' || s.mood === 'laugh') put(face + lean - 1, top + 10, 2, s.mouth === 'open' ? 2 : 1, '#a83a4a');
}

function drawArms(put: Put, l: AnimeLook, s: AnimeState, y: number): void {
  const a = (s.body * Math.PI) / 180;
  const hand = SKIN_FILL[l.skin];
  const raised = s.pose === 'cheer' || s.pose === 'stretch' ? 2 : /hand|point|write-board|phone|drink|facepalm|pingpong/.test(s.pose) ? 1 : 0;
  const across = Math.round(Math.cos(a) * 5);
  [1, -1].forEach((side, i) => {
    const x = side * across - 1;
    if (i < raised) put(x, y - 6 + (s.tick % 2), 2, 8, hand);
    else if (/type|read|paper|carry|give|eat|pet/.test(s.pose)) put(x + Math.round(Math.sin(a) * 3), y + 3 + ((s.tick + i) % 2), 2, 3, hand);
    else put(x, y + 1, 2, 6, l.top[2]);
  });
}

/** A person with their feet at (x, y), in world pixels. */
export function drawAnime(ctx: CanvasRenderingContext2D, look: AnimeLook, s: AnimeState, x: number, y: number): void {
  const ox = Math.round(x);
  const oy = Math.round(y);
  const put: Put = (px, py, w, h, colour) => {
    ctx.fillStyle = colour;
    ctx.fillRect(ox + px, oy + py, w, h);
  };
  const a = (s.body * Math.PI) / 180;
  const seated = sits(s);
  const swing = s.phase === null ? 0 : Math.sin(s.phase * Math.PI * 2) * 3;
  const lean = seated ? Math.round(Math.sin(a) * 2) : 0;
  for (const side of [-1, 1]) {
    const lx = Math.round(side * 2 * Math.cos(a) + side * swing * Math.sin(a)) + lean;
    put(lx - 1, -6, 2, 5, look.bottoms[1]);
    put(lx - 1, -1, 2, 1, look.shoes[1]);
  }
  put(-5, -17, 10, seated ? 10 : 12, INK);
  put(-4, -16, 8, seated ? 8 : 10, look.top[1]);
  const top = animeHead(s, look).y;
  const away = Math.cos(a) < 0;
  if (away) drawArms(put, look, s, -16);
  drawHead(put, look, s, top);
  if (!away) drawArms(put, look, s, -16);
  const sign = s.mood ? SIGN[s.mood] : undefined;
  if (!sign) return;
  ctx.fillStyle = sign[1];
  ctx.font = '6px monospace';
  ctx.fillText(sign[0], ox + 7, oy + top + 4);
}

const portraits = new Map<string, string>();

/** Head and shoulders as a data URL. */
export function animePortrait(look: AnimeLook, mood: AnimeMood | null = null): string {
  const key = `${look.key}|${mood ?? ''}`;
  const hit = portraits.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 32, height: 32 });
  const g = canvas.getContext('2d')!;
  g.scale(2, 2);
  g.translate(8, 31);
  drawAnime(g, look, { ...ANIME_STILL, body: 30, mood }, 0, 0);
  const url = canvas.toDataURL('image/png');
  if (portraits.size > 200) portraits.clear();
  portraits.set(key, url);
  return url;
}
