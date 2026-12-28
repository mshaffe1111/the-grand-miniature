/**
 * Sprint 6 Wave 8B — Lazy Chunk (`content-mega-wave8b`, Pack #23 Logic Quartet, 44.3 kB, +48 boards)
 * Includes 6x 5x5 breezy + 6x 6x6 easy Clockwork Bridges warm-ups + 12 Sudoku + 12 Queens (incl. 4x 8x8) + 12 Nonograms!
 */
import pack23LogicRaw from './pack23LogicData.json';
import {
  mapPackClockworkBridges,
  mapPackNonograms,
  mapPackQueensBoards,
  mapPackSudokuBoards,
} from './packMappers';

export const getWave8bClockworkBridges = () =>
  mapPackClockworkBridges(pack23LogicRaw.clockworkBridgesBoards);
export const getWave8bSudokuBoards = (size: 6 | 9) =>
  mapPackSudokuBoards(pack23LogicRaw.sudokuBoards, size);
export const getWave8bQueensBoards = (size: 6 | 7) =>
  mapPackQueensBoards(pack23LogicRaw.queensBoards, size, true);
export const getWave8bNonograms = () =>
  mapPackNonograms(pack23LogicRaw.nonogramBoards);
