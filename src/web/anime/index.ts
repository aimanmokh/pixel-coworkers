/** The anime people's drawing engine, as the rest of the page uses it. */
export { AnimeFigure, animeHead, animePortrait, drawAnime, type AnimeHead } from './draw';
export { animeLookFor, wearOutfit } from './looks';
export { outfitKey, outfitShape, type AnimeOutfit } from './outfits/outfit';
export { outfitProblems } from './outfits/pairing';
export { pickOutfit, type OutfitWish } from './outfits/pick';
export { ANIME_PRESETS } from './presets';
export { CrowdMotion } from './motion/crowd';
export { NO_MOTION, PersonMotion, type MotionDetail, type MotionInput, type MotionValues } from './motion/person-motion';
export { windAt } from './motion/wind';
