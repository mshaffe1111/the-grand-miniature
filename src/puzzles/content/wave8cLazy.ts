/**
 * Sprint 6 Wave 8C — Lazy Chunk (`content-mega-wave8c`, Pack #23 Prose & Word Duo, 56.4 kB, +24 boards)
 * Includes 12 Murdle Cases + 12 Word Searches (102/102 handcrafted adult clues)!
 */
import pack23ProseRaw from './pack23ProseData.json';
import {
  extractPackWordSearchAdultClues,
  mapPackMurdles,
  mapPackWordSearches,
} from './packMappers';

export const getWave8cMurdles = () =>
  mapPackMurdles(pack23ProseRaw.murdleCases);
export const getWave8cWordSearches = () =>
  mapPackWordSearches(pack23ProseRaw.wordSearchBoards);
export const getWave8cWordSearchAdultClues = () =>
  extractPackWordSearchAdultClues(pack23ProseRaw.wordSearchBoards);
