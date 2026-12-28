/**
 * Sprint 6 Arcade II Wave 1 — Lazy Chunk (`content-mega-arcade2-w1`, `mega-puzzle-pack20.json`, +76 boards)
 */
import megaPack20Raw from '../../../content/arcade/mega-puzzle-pack20.json';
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

export const getArcade2Wave1BrassFiligree = () =>
  stripPackExtraKeys<BrassFiligreeBoard>(megaPack20Raw.brassFiligreeBoards);
export const getArcade2Wave1GoldenThread = () =>
  stripPackExtraKeys<GoldenThreadBoard>(megaPack20Raw.goldenThreadBoards);
export const getArcade2Wave1BrassKakuro = () =>
  stripPackExtraKeys<BrassKakuroBoard>(megaPack20Raw.brassKakuroBoards);
export const getArcade2Wave1LanternTents = () =>
  stripPackExtraKeys<LanternTentsBoard>(megaPack20Raw.lanternTentsBoards);
export const getArcade2Wave1Skyscrapers = () =>
  stripPackExtraKeys<ClockworkSkyscrapersBoard>(megaPack20Raw.clockworkSkyscrapersBoards);
export const getArcade2Wave1StarlightBattle = () =>
  stripPackExtraKeys<StarlightBattleBoard>(megaPack20Raw.starlightBattleBoards);
export const getArcade2Wave1Tectonic = () =>
  stripPackExtraKeys<ClockworkTectonicBoard>(megaPack20Raw.clockworkTectonicBoards);
export const getArcade2Wave1Hitori = () =>
  stripPackExtraKeys<BrassHitoriBoard>(megaPack20Raw.brassHitoriBoards);
export const getArcade2Wave1Nurikabe = () =>
  stripPackExtraKeys<BrassNurikabeBoard>(megaPack20Raw.brassNurikabeBoards);
