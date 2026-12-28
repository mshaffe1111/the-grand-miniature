/**
 * Sprint 6 Wave 6C — Lazy Chunk (`content-mega-wave6c`, `mega-puzzle-pack14.json`, +84 boards)
 */
import megaPack14Raw from '../../../content/arcade/mega-puzzle-pack14.json';
import {
  mapPackConnections,
  mapPackHangmanEntries,
  mapPackMurdles,
  mapPackRebusGalleries,
  mapPackWordleEntries,
} from './packMappers';

export const getWave6cConnections = () =>
  mapPackConnections(megaPack14Raw.connectionsReplayBoards);
export const getWave6cMurdles = () =>
  mapPackMurdles(megaPack14Raw.murdleReplayCases);
export const getWave6cRebusGalleries = () =>
  mapPackRebusGalleries(megaPack14Raw.rebusReplayItems, 'mega-p14', 6);
export const getWave6cHangmanEntries = () =>
  mapPackHangmanEntries(megaPack14Raw.hangmanReplayEntries);
export const getWave6cWordleEntries = () =>
  mapPackWordleEntries(megaPack14Raw.wordleReplayTargets);
