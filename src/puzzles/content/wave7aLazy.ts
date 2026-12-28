/**
 * Sprint 6 Wave 7A — Lazy Chunk (`content-mega-wave7a`, `mega-puzzle-pack17.json`, +68 boards)
 */
import megaPack17Raw from '../../../content/arcade/mega-puzzle-pack17.json';
import {
  extractPackWordSearchAdultClues,
  mapPackCrosswords,
  mapPackMazes,
  mapPackNonograms,
  mapPackWordSearches,
  mapPackZips,
} from './packMappers';

export const getWave7aMiniCrosswords = () =>
  mapPackCrosswords(megaPack17Raw.bonusMiniCrosswords, 'mini-crossword');
export const getWave7aClassicCrosswords = () =>
  mapPackCrosswords(megaPack17Raw.classicCrosswordReplayBoards, 'classic-crossword');
export const getWave7aWordSearches = () =>
  mapPackWordSearches(megaPack17Raw.wordSearchReplayBoards);
export const getWave7aWordSearchAdultClues = () =>
  extractPackWordSearchAdultClues(megaPack17Raw.wordSearchReplayBoards);
export const getWave7aNonograms = () =>
  mapPackNonograms(megaPack17Raw.nonogramReplayBoards);
export const getWave7aMazes = () =>
  mapPackMazes(megaPack17Raw.mazeReplayBoards);
export const getWave7aZips = () =>
  mapPackZips(megaPack17Raw.zipReplayBoards);
