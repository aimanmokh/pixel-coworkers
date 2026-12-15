import type { AnimePose } from '../anime/types';
import { wantedAnim, type Activity, type Anim } from '../people/poses';
import type { Pose } from '../person';

/** Every animation the office can ask for, as a pose of the anime people. Walking legs come from the phase. */
export const ANIME_POSES: Readonly<Record<Anim, AnimePose>> = {
  idle: 'stand',
  walk: 'stand',
  talk: 'stand',
  nod: 'stand',
  'stand-type': 'type',
  read: 'read',
  'read-book': 'read',
  'write-board': 'write-board',
  point: 'point',
  'hang-coat': 'point',
  phone: 'phone',
  drink: 'drink',
  stretch: 'stretch',
  wave: 'hand',
  'raise-hand': 'hand',
  'high-five': 'hand',
  cheer: 'cheer',
  facepalm: 'facepalm',
  think: 'think-chin',
  'carry-box': 'carry',
  'hold-paper': 'hold-paper',
  pingpong: 'pingpong',
  bow: 'bow',
  'hand-give': 'give',
  'hand-receive': 'give',
  sit: 'sit',
  'sit-talk': 'sit',
  'sit-sleep': 'sit',
  'sit-type': 'sit-type',
  'sit-raise-hand': 'sit-hand',
  'sit-point': 'sit-hand',
  'sit-read': 'sit-read',
  'sit-phone': 'sit-phone',
  'sit-drink': 'sit-drink',
  'sit-think': 'sit-think',
  'sit-facepalm': 'sit-facepalm',
  eat: 'eat',
};

export const animePose = (p: Pose, activity: Activity | null): AnimePose => ANIME_POSES[wantedAnim(p, activity)];
