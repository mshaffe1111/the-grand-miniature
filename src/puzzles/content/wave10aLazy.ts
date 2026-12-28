/**
 * Sprint 7 Wave 10A — Standalone Pre-Built Lazy Chunk (`content-mega-wave10a`, `mega-puzzle-pack26.json`, +76 Arcade I boards)
 *
 * NOTE: Intentionally UNIMPORTED by live Sprint 6 code (`+0.00 kB` boot, zero HMR) until Sprint 7 flip!
 *  - +16 Clockwork Bridges (`cb26-*`)
 *  - +16 Gilded Calcudoku (`gc26-*`)
 *  - +16 Lantern Gallery (`lg26-*`)
 *  - +14 Cross-Wordle (`cw26-*`)
 *  - +14 Clockwork Jumble (`cj26-*`)
 */
import megaPack26Raw from '../../../content/arcade/mega-puzzle-pack26.json';
import {
  mapPackClockworkBridges,
  mapPackClockworkJumbles,
  mapPackCrossWordles,
  mapPackGildedCalcudoku,
  mapPackLanternGallery,
} from './packMappers';

export const getWave10aClockworkBridges = () =>
  mapPackClockworkBridges(megaPack26Raw.clockworkBridgesBoards);
export const getWave10aGildedCalcudoku = () =>
  mapPackGildedCalcudoku(megaPack26Raw.gildedCalcudokuBoards);
export const getWave10aLanternGallery = () =>
  mapPackLanternGallery(megaPack26Raw.lanternGalleryBoards);
export const getWave10aCrossWordles = () =>
  mapPackCrossWordles(megaPack26Raw.crossWordleBoards);
export const getWave10aClockworkJumbles = () =>
  mapPackClockworkJumbles(megaPack26Raw.clockworkJumbleBoards);
