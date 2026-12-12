import type { View } from './kit';

/** Animation ids of the people library (docs/CHARACTERS.md section 12). */
export type AnimId =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'sit-type'
  | 'stand-type'
  | 'read'
  | 'write-board'
  | 'point'
  | 'phone'
  | 'drink'
  | 'eat'
  | 'stretch'
  | 'wave'
  | 'cheer'
  | 'facepalm'
  | 'think'
  | 'carry-box'
  | 'hold-paper'
  | 'raise-hand'
  | 'sit-raise-hand'
  | 'sit-talk'
  | 'sit-sleep'
  | 'sit-read'
  | 'sit-phone'
  | 'sit-drink'
  | 'read-book'
  | 'pingpong'
  | 'talk'
  | 'nod'
  | 'bow'
  | 'hand-give'
  | 'hand-receive'
  | 'high-five';

export type LegFamily = 'stand' | 'walk' | 'sit';

export interface AnimMeta {
  readonly frames: number;
  readonly fps: number;
  /** Every build has its own art (the bodies are generated, so all of them do). */
  readonly builds: 'all' | 'average';
  readonly views: readonly View[];
  /** Which lower (skirt) layer goes with the legs. */
  readonly legs: LegFamily;
  /**
   * Where the `-front` layer is drawn: 'torso' = after the torso layers and before the beard / hair
   * (hands on the chest or lap); 'face' = after every head layer (a hand, phone or cup at the face).
   */
  readonly frontZ: 'torso' | 'face';
  /** Face expression the pose implies, if any (the game may override). */
  readonly face?: string;
  /** Plays once and holds the last frame instead of looping. */
  readonly once?: boolean;
}

const BOTH: readonly View[] = ['se', 'ne'];
type Opts = Partial<Pick<AnimMeta, 'frontZ' | 'face' | 'once'>>;
const m = (frames: number, fps: number, legs: LegFamily, o: Opts = {}): AnimMeta => ({ frames, fps, builds: 'all', views: BOTH, legs, frontZ: o.frontZ ?? 'torso', face: o.face, once: o.once });

export const ANIMS: Readonly<Record<AnimId, AnimMeta>> = {
  idle: m(4, 4, 'stand'),
  walk: m(8, 12, 'walk'),
  sit: m(2, 2, 'sit'),
  'sit-type': m(4, 8, 'sit', { face: 'focused' }),
  'stand-type': m(4, 8, 'stand', { face: 'focused' }),
  read: m(2, 3, 'stand'),
  'write-board': m(3, 4, 'stand'),
  point: m(2, 3, 'stand'),
  phone: m(2, 3, 'stand', { frontZ: 'face', face: 'talking' }),
  drink: m(3, 4, 'stand', { frontZ: 'face' }),
  eat: m(3, 4, 'sit', { frontZ: 'face' }),
  stretch: m(3, 3, 'stand', { face: 'happy' }),
  wave: m(2, 4, 'stand', { face: 'happy' }),
  cheer: m(3, 6, 'stand', { face: 'happy' }),
  facepalm: m(2, 3, 'stand', { frontZ: 'face', face: 'frustrated' }),
  think: m(2, 2, 'stand', { frontZ: 'face', face: 'thinking' }),
  'carry-box': m(8, 12, 'walk'),
  'hold-paper': m(2, 2, 'stand'),
  'raise-hand': m(2, 4, 'stand', { face: 'worried' }),
  'sit-raise-hand': m(2, 4, 'sit', { face: 'worried' }),
  'sit-talk': m(2, 3, 'sit', { face: 'talking' }),
  'sit-sleep': m(2, 1, 'sit', { face: 'asleep' }),
  'sit-read': m(2, 1, 'sit', { face: 'focused' }),
  'sit-phone': m(2, 2, 'sit', { frontZ: 'face' }),
  'sit-drink': m(3, 3, 'sit', { frontZ: 'face' }),
  'read-book': m(2, 1, 'stand', { face: 'focused' }),
  pingpong: m(3, 6, 'stand', { face: 'focused' }),
  talk: m(2, 3, 'stand', { face: 'talking' }),
  nod: m(2, 2, 'stand'),
  bow: m(2, 2, 'stand', { once: true }),
  'hand-give': m(3, 4, 'stand', { once: true }),
  'hand-receive': m(3, 4, 'stand', { once: true }),
  'high-five': m(3, 6, 'stand', { face: 'happy', once: true }),
};

export const ANIM_IDS = Object.keys(ANIMS) as AnimId[];
