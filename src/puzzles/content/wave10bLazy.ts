/**
 * Sprint 7 Wave 10B — Standalone Pre-Built Lazy Chunk (`content-mega-wave10b`, `pack27LogicData.json`, +40 Spicy/Master Logic boards)
 *
 * Clean 2-way split of `content/arcade/mega-puzzle-pack27.json` (`93.96 kB` min -> `48.1 kB` Logic + `44.9 kB` Prose)
 * so every lazy chunk stays strictly << 95 kB!
 * NOTE: Intentionally UNIMPORTED by live Sprint 6 code (`+0.00 kB` boot, zero HMR) until Sprint 7 flip!
 */
import pack27LogicRaw from './pack27LogicData.json';
import {
  mapPackCrosswords,
  mapPackNonograms,
  mapPackQueensBoards,
  mapPackSudokuBoards,
} from './packMappers';

export const getWave10bMiniCrosswords = () =>
  mapPackCrosswords(pack27LogicRaw.miniCrosswordBoards, 'mini-crossword');
export const getWave10bSudoku9 = () =>
  mapPackSudokuBoards(pack27LogicRaw.sudokuBoards, 9);
export const getWave10bQueens7Plus = () =>
  mapPackQueensBoards(pack27LogicRaw.queensBoards, 7, true);
export const getWave10bNonograms = () =>
  mapPackNonograms(pack27LogicRaw.nonogramBoards);
