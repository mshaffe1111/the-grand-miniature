/**
 * Sprint 6 Arcade II Wave 2 — Lazy Chunk (`content-mega-arcade2-w2`, `mega-puzzle-pack24.json`, +76 boards)
 */
import megaPack24Raw from '../../../content/arcade/mega-puzzle-pack24.json';
import type { BrassFiligreeBoard } from '../brass-filigree/seeds';
import type { GoldenThreadBoard } from '../golden-thread/seeds';
import type { BrassKakuroBoard } from '../brass-kakuro/seeds';
import type { LanternTentsBoard } from '../lantern-tents/seeds';
import type { ClockworkSkyscrapersBoard } from '../clockwork-skyscrapers/seeds';
import type { StarlightBattleBoard } from '../starlight-battle/seeds';
import type { ClockworkTectonicBoard } from '../clockwork-tectonic/seeds';
import type { BrassHitoriBoard } from '../brass-hitori/seeds';
import type { BrassNurikabeBoard } from '../brass-nurikabe/seeds';
import { stripPackExtraKeys } from './packMappers';

export const getArcade2Wave2BrassFiligree = () =>
  stripPackExtraKeys<BrassFiligreeBoard>(megaPack24Raw.brassFiligreeBoards);
export const getArcade2Wave2GoldenThread = () =>
  stripPackExtraKeys<GoldenThreadBoard>(megaPack24Raw.goldenThreadBoards);
export const getArcade2Wave2BrassKakuro = () =>
  stripPackExtraKeys<BrassKakuroBoard>(megaPack24Raw.brassKakuroBoards);
export const getArcade2Wave2LanternTents = () =>
  stripPackExtraKeys<LanternTentsBoard>(megaPack24Raw.lanternTentsBoards);
export const getArcade2Wave2Skyscrapers = () =>
  stripPackExtraKeys<ClockworkSkyscrapersBoard>(megaPack24Raw.clockworkSkyscrapersBoards);
export const getArcade2Wave2StarlightBattle = () =>
  stripPackExtraKeys<StarlightBattleBoard>(megaPack24Raw.starlightBattleBoards);
export const getArcade2Wave2Tectonic = () =>
  stripPackExtraKeys<ClockworkTectonicBoard>(megaPack24Raw.clockworkTectonicBoards);
export const getArcade2Wave2Hitori = () =>
  stripPackExtraKeys<BrassHitoriBoard>(megaPack24Raw.brassHitoriBoards);
export const getArcade2Wave2Nurikabe = () =>
  stripPackExtraKeys<BrassNurikabeBoard>(megaPack24Raw.brassNurikabeBoards);
