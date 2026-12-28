/**
 * Sprint 6 Wave 7B — Lazy Chunk (`content-mega-wave7b`, `mega-puzzle-pack18.json`, +68 boards)
 */
import megaPack18Raw from '../../../content/arcade/mega-puzzle-pack18.json';
import {
  mapPackClockworkJumbles,
  mapPackCodewords,
  mapPackCrossWordles,
  mapPackCryptogramEntries,
  mapPackLetterWheelHives,
  mapPackWordLadders,
} from './packMappers';

export const getWave7bCodewords = (fallbackSubtitle?: string) =>
  mapPackCodewords(megaPack18Raw.codewordReplayBoards, fallbackSubtitle);
export const getWave7bLetterWheelHives = () =>
  mapPackLetterWheelHives(megaPack18Raw.letterWheelReplayBoards);
export const getWave7bWordLadders = (baseAllowedWords: string[]) =>
  mapPackWordLadders(megaPack18Raw.wordLadderReplayBoards, baseAllowedWords);
export const getWave7bCryptogramEntries = () =>
  mapPackCryptogramEntries(megaPack18Raw.cryptogramReplayBoards);
export const getWave7bCrossWordles = () =>
  mapPackCrossWordles(megaPack18Raw.bonusCrossWordleBoards);
export const getWave7bClockworkJumbles = () =>
  mapPackClockworkJumbles(megaPack18Raw.bonusClockworkJumbleBoards);
