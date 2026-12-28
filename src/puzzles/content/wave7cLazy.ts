/**
 * Sprint 6 Wave 7C — Lazy Chunk (`content-mega-wave7c`, `mega-puzzle-pack19.json`, +84 boards)
 */
import megaPack19Raw from '../../../content/arcade/mega-puzzle-pack19.json';
import {
  mapPackConnections,
  mapPackHangmanEntries,
  mapPackMurdles,
  mapPackRebusGalleries,
  mapPackWordleEntries,
} from './packMappers';

export const getWave7cConnections = () =>
  mapPackConnections(megaPack19Raw.connectionsReplayBoards);
export const getWave7cMurdles = () =>
  mapPackMurdles(megaPack19Raw.murdleReplayCases);
export const getWave7cRebusGalleries = () =>
  mapPackRebusGalleries(megaPack19Raw.rebusReplayItems, 'mega-p19', 9);
export const getWave7cHangmanEntries = () =>
  mapPackHangmanEntries(megaPack19Raw.hangmanReplayEntries);
export const getWave7cWordleEntries = () =>
  mapPackWordleEntries(megaPack19Raw.wordleReplayTargets);
