import type { AnimeLook } from './types';

/** The six approved people, in the order they were drawn. */
export const ANIME_PRESETS: readonly AnimeLook[] = [
  {
    key: 'preset-jacket', sex: 'm', skin: 'tan', iris: '6b4a2e', hair: 'messy', hairColours: ['6c7fb8', '3a4470', '272e54', '181c38'],
    top: ['5d6f8f', '46566f', '333f54'], longSleeves: true, bottoms: ['5a5560', '45414c', '322f38'], legs: 'trousers', shoes: ['3a2c28', '241b19'], extras: ['tie'],
  },
  {
    key: 'preset-curls', sex: 'm', skin: 'brown', iris: '7a4b28', hair: 'curly', hairColours: ['b07a4e', '74462c', '50301f', '331c13'],
    top: ['f3c766', 'e3a93f', 'b97f28'], longSleeves: true, bottoms: ['44608f', '334a72', '263754'], legs: 'trousers', shoes: ['e9e4dc', 'b9b1a8'], extras: ['lanyard', 'hood'],
  },
  {
    key: 'preset-ponytail', sex: 'f', skin: 'fair', iris: '3e8f6a', hair: 'ponytail', hairColours: ['ffa066', 'e8662f', 'b34223', '7d2a19'],
    top: ['f08d7e', 'dd6c60', 'b04d48'], longSleeves: false, bottoms: ['4d4a66', '3b3850', '2a283b'], legs: 'skirt', shoes: ['6d4636', '4a2e24'], extras: [],
  },
  {
    key: 'preset-tudung', sex: 'f', skin: 'tan', iris: '5a3d2a', hair: 'tudung', hairColours: ['a7e0d0', '7cc7b6', '559b8d', '417a70'],
    top: ['b99bd6', '9a7abf', '745a96'], longSleeves: true, bottoms: ['3d4763', '2f374e', '222839'], legs: 'long-skirt', shoes: ['f0ece6', 'bdb6b0'], extras: [],
  },
  {
    key: 'preset-long', sex: 'f', skin: 'fair', iris: '4a78c2', hair: 'long', hairColours: ['fff0ae', 'f6cb5f', 'd5973b', 'a06a2b'],
    top: ['7a3f5b', '612f47', '472133'], longSleeves: true, bottoms: ['6f6a78', '57535f', '413e47'], legs: 'trousers', shoes: ['2e2a33', '1d1a21'], extras: ['bow'],
  },
  {
    key: 'preset-spiky', sex: 'm', skin: 'deep', iris: '6a4026', hair: 'spiky', hairColours: ['9a78c4', '5a4182', '3c2a5c', '261a3d'],
    top: ['55b8ae', '3b9a92', '2b736d'], longSleeves: false, bottoms: ['b9a487', '9c8768', '78664c'], legs: 'trousers', shoes: ['d9604a', '9f4232'], extras: ['collar'],
  },
];
