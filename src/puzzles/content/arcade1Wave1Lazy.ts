/**
 * Sprint 6 Arcade I Wave 1 — Lazy Chunk (`content-mega-arcade1-w1`, `mega-puzzle-pack21.json`, +76 boards)
 */
import megaPack21Raw from '../../../content/arcade/mega-puzzle-pack21.json';
import {
  mapPackClockworkBridges,
  mapPackClockworkJumbles,
  mapPackCrossWordles,
  mapPackGildedCalcudoku,
  mapPackLanternGallery,
} from './packMappers';

export const getArcade1Wave1Bridges = () =>
  mapPackClockworkBridges(megaPack21Raw.clockworkBridgesBoards);
export const getArcade1Wave1Calcudoku = () =>
  mapPackGildedCalcudoku(megaPack21Raw.gildedCalcudokuBoards);
export const getArcade1Wave1Lanterns = () =>
  mapPackLanternGallery(megaPack21Raw.lanternGalleryBoards);
export const getArcade1Wave1CrossWordles = () =>
  mapPackCrossWordles(megaPack21Raw.crossWordleBoards);
export const getArcade1Wave1Jumbles = () =>
  mapPackClockworkJumbles(megaPack21Raw.clockworkJumbleBoards);
