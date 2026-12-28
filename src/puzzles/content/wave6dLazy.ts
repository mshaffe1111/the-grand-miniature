/**
 * Sprint 6 Wave 6D — Lazy Chunk (`content-mega-wave6d`, `mega-puzzle-pack16.json`, +64 boards)
 */
import megaPack16Raw from '../../../content/arcade/mega-puzzle-pack16.json';
import {
  mapPackClockworkBridges,
  mapPackGildedCalcudoku,
  mapPackLanternGallery,
  mapPackQueensBoards,
  mapPackSudokuBoards,
} from './packMappers';

export const getWave6dClockworkBridges = () =>
  mapPackClockworkBridges(megaPack16Raw.clockworkBridgesBoards);
export const getWave6dGildedCalcudoku = () =>
  mapPackGildedCalcudoku(megaPack16Raw.gildedCalcudokuBoards);
export const getWave6dLanternGallery = () =>
  mapPackLanternGallery(megaPack16Raw.lanternGalleryBoards);
export const getWave6dSudokuBoards = (size: 6 | 9) =>
  mapPackSudokuBoards(megaPack16Raw.sudokuReplayBoards, size);
export const getWave6dQueensBoards = (size: 6 | 7) =>
  mapPackQueensBoards(megaPack16Raw.queensReplayBoards, size);
