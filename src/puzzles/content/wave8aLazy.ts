/**
 * Sprint 6 Wave 8A — Lazy Chunk (`content-mega-wave8a`, `mega-puzzle-pack22.json`, +72 boards/cards)
 */
import megaPack22Raw from '../../../content/arcade/mega-puzzle-pack22.json';
import {
  mapPackCodewords,
  mapPackCrosswords,
  mapPackCryptogramEntries,
  mapPackLetterWheelHives,
  mapPackRebusGalleries,
  mapPackWordLadders,
} from './packMappers';

export const getWave8aClassicCrosswords = () =>
  mapPackCrosswords(megaPack22Raw.classicCrosswordBoards, 'classic-crossword');
export const getWave8aWordLadders = (baseAllowedWords: string[]) =>
  mapPackWordLadders(megaPack22Raw.wordLadderBoards, baseAllowedWords);
export const getWave8aCryptogramEntries = () =>
  mapPackCryptogramEntries(megaPack22Raw.cryptogramBoards);
export const getWave8aRebusGalleries = () =>
  mapPackRebusGalleries(megaPack22Raw.rebusReplayBoards, 'mega-p22', 12);
export const getWave8aLetterWheelHives = () =>
  mapPackLetterWheelHives(megaPack22Raw.letterWheelBoards);
export const getWave8aCodewords = (fallbackSubtitle?: string) =>
  mapPackCodewords(megaPack22Raw.codewordBoards, fallbackSubtitle);
