/**
 * Typed Brass Arcade Living-Wit & Extra Replay Bank Adapter (`content/arcade/arcade-living-wit.json`).
 * Exposes:
 *  - All 5 Brass Arcade living-wit sets (Games #21-#25: Clockwork Bridges, Gilded Calcudoku,
 *    Lantern Gallery, Brass Cross-Wordle, Clockwork Jumble) with tiered solve reactions,
 *    zero-spoiler retry lines, streak quips, and idle desk nudges.
 *  - +16 extra Brass Cross-Wordle boards (`cw24-09..12` from `arcade-living-wit.json` +
 *    `cw24-13..16` from `arcade-expansion-pack2.json` + `cw24-17..24` from
 *    `newer-games-expansion-pack2.json` -> extends 8-board arcade pack to 24!).
 *  - +16 extra Clockwork Jumble boards (`cj-09..12` + `cj-13..16` + `cj-17..24` -> extends 8-board arcade pack to 24!).
 */

import arcadeWitRaw from '../../../content/arcade/arcade-living-wit.json';
import arcadePack2Raw from '../../../content/arcade/arcade-expansion-pack2.json';
import newerPack2Raw from '../../../content/arcade/newer-games-expansion-pack2.json';
import {
  getMegaPackClockworkJumbleBoards,
  getMegaPackCrossWordleBoards,
} from '../content/megaReplayBank';
import type {
  ClockworkJumbleData,
  CrossWordleClueEntry,
  CrossWordleData,
  JumbleWordItem,
} from '../../contracts';

export type ArcadeGameKind =
  | 'clockwork-bridges'
  | 'gilded-calcudoku'
  | 'lantern-gallery'
  | 'cross-wordle'
  | 'clockwork-jumble';

export interface ArcadeGameWitEntry {
  gameNumber: number;
  type: ArcadeGameKind;
  displayName: string;
  stampLabel: string;
  inkAccentHex: string;
  textOnAccentHex: string;
  primaryMarginReaction: string;
  tieredSolveReactions: {
    fastSolve: string;
    cleanSolve: string;
    grittySolve: string;
  };
  nonSpoilerRetryLine: string;
  streakQuips: {
    streak3: string;
    streak5: string;
  };
  idleDeskNudge: string;
}

interface RawBonusCrossWordle {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  screwCells: number[][];
  lockedAnchorCells?: number[][];
  parSwaps: number;
  minSwaps: number;
  startGrid: string[];
  initialFeedback?: string[];
  solutionGrid: string[];
  words: {
    across: Array<{ row: number; word: string; clue: string }>;
    down: Array<{ col: number; word: string; clue: string }>;
  };
  revealToast?: string;
}

interface RawBonusClockworkJumble {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: Array<{
    word: string;
    scrambled: string;
    circledIndices: number[];
  }>;
  circledLetterBank: string;
  revealToast?: string;
}

function mapPairList(pairs: number[][] | undefined): [number, number][] {
  if (!Array.isArray(pairs)) return [];
  return pairs
    .filter((p) => Array.isArray(p) && p.length >= 2)
    .map((p) => [Number(p[0]), Number(p[1])] as [number, number]);
}

function mapBonusCrossWordle(raw: RawBonusCrossWordle): CrossWordleData {
  const across: CrossWordleClueEntry[] = raw.words.across.map((w) => ({
    row: w.row,
    word: w.word.toUpperCase(),
    clue: w.clue,
  }));
  const down: CrossWordleClueEntry[] = raw.words.down.map((w) => ({
    col: w.col,
    word: w.word.toUpperCase(),
    clue: w.clue,
  }));
  return {
    id: raw.id,
    kind: 'cross-wordle',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    screwCells: mapPairList(raw.screwCells),
    lockedAnchorCells: raw.lockedAnchorCells ? mapPairList(raw.lockedAnchorCells) : undefined,
    parSwaps: raw.parSwaps,
    minSwaps: raw.minSwaps,
    startGrid: raw.startGrid.map((r) => r.toUpperCase()),
    initialFeedback: raw.initialFeedback ? [...raw.initialFeedback] : undefined,
    solutionGrid: raw.solutionGrid.map((r) => r.toUpperCase()),
    words: { across, down },
    revealToast: raw.revealToast,
  };
}

function mapBonusClockworkJumble(raw: RawBonusClockworkJumble): ClockworkJumbleData {
  const words: JumbleWordItem[] = raw.words.map((w) => ({
    word: w.word.toUpperCase(),
    scrambled: w.scrambled.toUpperCase(),
    circledIndices: [...w.circledIndices],
  }));
  return {
    id: raw.id,
    kind: 'clockwork-jumble',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    riddleSetup: raw.riddleSetup,
    punchlinePrompt: raw.punchlinePrompt,
    punchlineAnswer: raw.punchlineAnswer.toUpperCase(),
    punchlinePattern: [...raw.punchlinePattern],
    words,
    circledLetterBank: raw.circledLetterBank.toUpperCase(),
    revealToast: raw.revealToast,
  };
}

export function getArcadeLivingWitEntries(): ArcadeGameWitEntry[] {
  const rawList = (arcadeWitRaw.arcadeGameWit ?? []) as unknown as ArcadeGameWitEntry[];
  return rawList.map((entry) => ({
    ...entry,
    tieredSolveReactions: { ...entry.tieredSolveReactions },
    streakQuips: { ...entry.streakQuips },
  }));
}

export function getArcadeLivingWitByType(type: ArcadeGameKind): ArcadeGameWitEntry | null {
  const entry = getArcadeLivingWitEntries().find((e) => e.type === type);
  return entry ?? null;
}

export function getArcadeBonusCrossWordleBoards(): CrossWordleData[] {
  const pack1 = (arcadeWitRaw.bonusCrossWordleBoards ?? []) as unknown as RawBonusCrossWordle[];
  const pack2 = (arcadePack2Raw.bonusCrossWordleBoards ?? []) as unknown as RawBonusCrossWordle[];
  const pack3 = (newerPack2Raw.bonusCrossWordleBoards ?? []) as unknown as RawBonusCrossWordle[];
  const seen = new Set<string>();
  const out: CrossWordleData[] = [];
  for (const raw of [...pack1, ...pack2, ...pack3]) {
    if (!raw?.id || seen.has(raw.id)) continue;
    seen.add(raw.id);
    out.push(mapBonusCrossWordle(raw));
  }
  for (const mega of getMegaPackCrossWordleBoards()) {
    if (!mega?.id || seen.has(mega.id)) continue;
    seen.add(mega.id);
    out.push(mega);
  }
  return out;
}

export function getArcadeExtraCrossWordlePool(primary?: CrossWordleData): CrossWordleData[] {
  const pool: CrossWordleData[] = [];
  const seen = new Set<string>();
  const add = (board: CrossWordleData | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push(board);
  };
  if (primary) {
    add(primary);
    if (Array.isArray(primary.boards)) {
      for (const extra of primary.boards) {
        add({ ...extra, kind: 'cross-wordle' });
      }
    }
  }
  for (const bonus of getArcadeBonusCrossWordleBoards()) {
    add(bonus);
  }
  return pool;
}

export function getArcadeBonusClockworkJumbleBoards(): ClockworkJumbleData[] {
  const pack1 = (arcadeWitRaw.bonusClockworkJumbleBoards ??
    []) as unknown as RawBonusClockworkJumble[];
  const pack2 = (arcadePack2Raw.bonusClockworkJumbleBoards ??
    []) as unknown as RawBonusClockworkJumble[];
  const pack3 = (newerPack2Raw.bonusClockworkJumbleBoards ??
    []) as unknown as RawBonusClockworkJumble[];
  const seen = new Set<string>();
  const out: ClockworkJumbleData[] = [];
  for (const raw of [...pack1, ...pack2, ...pack3]) {
    if (!raw?.id || seen.has(raw.id)) continue;
    seen.add(raw.id);
    out.push(mapBonusClockworkJumble(raw));
  }
  for (const mega of getMegaPackClockworkJumbleBoards()) {
    if (!mega?.id || seen.has(mega.id)) continue;
    seen.add(mega.id);
    out.push(mega);
  }
  return out;
}

export function getArcadeExtraClockworkJumblePool(
  primary?: ClockworkJumbleData,
): ClockworkJumbleData[] {
  const pool: ClockworkJumbleData[] = [];
  const seen = new Set<string>();
  const add = (board: ClockworkJumbleData | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push(board);
  };
  if (primary) {
    add(primary);
    if (Array.isArray(primary.boards)) {
      for (const extra of primary.boards) {
        add({ ...extra, kind: 'clockwork-jumble' });
      }
    }
  }
  for (const bonus of getArcadeBonusClockworkJumbleBoards()) {
    add(bonus);
  }
  return pool;
}
