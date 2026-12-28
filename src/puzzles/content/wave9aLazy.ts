/**
 * Sprint 6 Stage 6C Wave 9A — Lazy Chunk (`content-mega-wave9a`, `mega-puzzle-pack25.json`, +80 boards)
 *
 * Grand Milestone Mega Pack #25:
 *  - +16 Mini Crosswords (`cw25-01`..`cw25-16`)
 *  - +16 Connections (`conn-pack-65`..`conn-pack-80`)
 *  - +16 Wordle Replay Entries (`w-pack-169`..`w-pack-184`, 10-code vault-guarded)
 *  - +16 Hangman Replay Phrases (`hm-pack-101`..`hm-pack-116`, 10-code vault-guarded)
 *  - +8 Mazes (`maze-pack-31`..`maze-pack-38`) + +8 Zips (`zip-pack-33`..`zip-pack-40`)
 */
import megaPack25Raw from '../../../content/arcade/mega-puzzle-pack25.json';
import {
  mapPackConnections,
  mapPackCrosswords,
  mapPackHangmanEntries,
  mapPackMazes,
  mapPackWordleEntries,
  mapPackZips,
} from './packMappers';

export const getWave9aMiniCrosswords = () =>
  mapPackCrosswords(megaPack25Raw.miniCrosswordBoards, 'mini-crossword');
export const getWave9aConnections = () =>
  mapPackConnections(megaPack25Raw.connectionsReplayBoards);
export const getWave9aWordleEntries = () =>
  mapPackWordleEntries(megaPack25Raw.wordleReplayBoards);
export const getWave9aHangmanEntries = () =>
  mapPackHangmanEntries(megaPack25Raw.hangmanReplayBoards);
export const getWave9aMazes = () =>
  mapPackMazes(megaPack25Raw.mazeZipBoards.filter((b) => b.mode === 'maze'));
export const getWave9aZips = () =>
  mapPackZips(megaPack25Raw.mazeZipBoards.filter((b) => b.mode === 'zip'));
