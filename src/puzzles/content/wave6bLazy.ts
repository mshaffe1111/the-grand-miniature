/**
 * Sprint 6 Wave 6B — Lazy Chunk (`content-mega-wave6b`, `mega-puzzle-pack13.json`, +68 boards)
 */
import megaPack13Raw from '../../../content/arcade/mega-puzzle-pack13.json';
import {
  mapPackClockworkJumbles,
  mapPackCodewords,
  mapPackCrossWordles,
  mapPackCryptogramEntries,
  mapPackLetterWheelHives,
  mapPackWordLadders,
} from './packMappers';

export const getWave6bCodewords = (fallbackSubtitle?: string) =>
  mapPackCodewords(megaPack13Raw.codewordReplayBoards, fallbackSubtitle);
export const getWave6bLetterWheelHives = () =>
  mapPackLetterWheelHives(megaPack13Raw.letterWheelReplayBoards);
export const getWave6bWordLadders = (baseAllowedWords: string[]) =>
  mapPackWordLadders(megaPack13Raw.wordLadderReplayBoards, baseAllowedWords);
export const getWave6bCryptogramEntries = () =>
  mapPackCryptogramEntries(megaPack13Raw.cryptogramReplayBoards);
export const getWave6bCrossWordles = () =>
  mapPackCrossWordles(megaPack13Raw.bonusCrossWordleBoards);
export const getWave6bClockworkJumbles = () =>
  mapPackClockworkJumbles(megaPack13Raw.bonusClockworkJumbleBoards);
