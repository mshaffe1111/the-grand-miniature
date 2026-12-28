/**
 * Sprint 7 Wave 10C — Standalone Pre-Built Lazy Chunk (`content-mega-wave10c`, `pack27ProseData.json`, +20 Spicy/Master Prose boards)
 *
 * Companion split of `content/arcade/mega-puzzle-pack27.json` (`44.9 kB` min):
 *  - +10 4x4 Spicy/Master Murdle cases
 *  - +10 Spicy/Master Connections boards
 * NOTE: Intentionally UNIMPORTED by live Sprint 6 code (`+0.00 kB` boot, zero HMR) until Sprint 7 flip!
 */
import pack27ProseRaw from './pack27ProseData.json';
import { mapPackConnections, mapPackMurdles } from './packMappers';

export const getWave10cMurdles = () =>
  mapPackMurdles(pack27ProseRaw.murdleCases);
export const getWave10cConnections = () =>
  mapPackConnections(pack27ProseRaw.connectionsReplayBoards);
