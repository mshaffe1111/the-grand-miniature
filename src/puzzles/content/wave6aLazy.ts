/**
 * Sprint 6 Wave 6A — Lazy Chunk (`content-mega-wave6a`, `mega-puzzle-pack12.json`, +64 boards)
 */
import megaPack12Raw from '../../../content/arcade/mega-puzzle-pack12.json';
import {
  extractPackWordSearchAdultClues,
  mapPackCrosswords,
  mapPackMazes,
  mapPackNonograms,
  mapPackWordSearches,
  mapPackZips,
} from './packMappers';

export const getWave6aMiniCrosswords = () =>
  mapPackCrosswords(megaPack12Raw.bonusMiniCrosswords, 'mini-crossword');
export const getWave6aClassicCrosswords = () =>
  mapPackCrosswords(megaPack12Raw.classicCrosswordReplayBoards, 'classic-crossword');
export const getWave6aWordSearches = () =>
  mapPackWordSearches(megaPack12Raw.wordSearchReplayBoards);
export const getWave6aWordSearchAdultClues = () =>
  extractPackWordSearchAdultClues(megaPack12Raw.wordSearchReplayBoards);
export const getWave6aNonograms = () =>
  mapPackNonograms(megaPack12Raw.nonogramReplayBoards);
export const getWave6aMazes = () =>
  mapPackMazes(megaPack12Raw.mazeReplayBoards);
export const getWave6aZips = () =>
  mapPackZips(megaPack12Raw.zipReplayBoards);
