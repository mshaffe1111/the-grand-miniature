import type { PuzzleKind } from '../../../contracts';

export type OriginalKind =
  | 'leap-spell'
  | 'ortho-twins'
  | 'bit-cascade'
  | 'brass-tension'
  | 'stride-sort'
  | 'self-count'
  | 'twin-press'
  | 'sum-twin';

export type OriginalDifficulty = 'easy' | 'medium' | 'spicy';

export interface OriginalBoardBase {
  id: string;
  order: number;
  difficulty: OriginalDifficulty;
  title: string;
  subtitle: string;
  revealToast: string;
}

export type TwinPressTransform = 'rot90_cw' | 'rot90_ccw' | 'rot180';

export interface TwinPressBoard extends OriginalBoardBase {
  size: number;
  transform: TwinPressTransform;
  transformLabel: string;
  target: number[][];
  solution: number[][];
}

export interface BrassTensionPin {
  id: string;
  row: number;
  col: number;
  delta: 1 | -1;
  target: number;
}

export interface BrassTensionBoard extends OriginalBoardBase {
  rows: number;
  cols: number;
  pins: BrassTensionPin[];
  solutionOrder: string[];
}

export interface SelfCountBoard extends OriginalBoardBase {
  size: number;
  maxDigit: number;
  givens: number[][];
  solution: number[][];
}

export interface LeapSpellPeg {
  id: string;
  r: number;
  c: number;
  letter: string;
}

export interface LeapSpellJump {
  from: [number, number];
  over: [number, number];
  to: [number, number];
}

export interface LeapSpellBoard extends OriginalBoardBase {
  size: number;
  targetWord: string;
  pegs: LeapSpellPeg[];
  solutionJumps: LeapSpellJump[];
  validWordCount?: number;
  deadlockRatePct?: number;
}

export interface BitCascadeBoard extends OriginalBoardBase {
  rows: number;
  cols: number;
  seedBudget: number;
  fixedOnes: [number, number][];
  walls: [number, number][];
  targets: [number, number][];
  guards: [number, number][];
  solutionSeeds: [number, number][];
  expectedWaves: number;
}

export interface SumTwinBoard extends OriginalBoardBase {
  wordLength: number;
  themeHint: string | null;
  columnSums: number[];
  topWord: string;
  bottomWord: string;
  proof?: {
    everydayPairCount?: number;
    liveDictPairCount?: number;
    sampleEverydayPairs?: [string, string][];
  };
}

export interface StrideSortBoard extends OriginalBoardBase {
  size: number;
  start: number[];
  goal: number[];
  par: number;
  optimalMoves: [number, number][];
}

export type OrthoDir = 'U' | 'R' | 'D' | 'L';

export interface OrthoTwinsBoard extends OriginalBoardBase {
  rows: number;
  cols: number;
  walls: [number, number][];
  goldStart: [number, number];
  goldGoal: [number, number];
  silverStart: [number, number];
  silverGoal: [number, number];
  par: number;
  optimalDirections: OrthoDir[];
}

export interface OriginalSavedEnvelope<TInner> {
  boardId: string;
  replayIndex: number;
  solvedBoardIds?: string[];
  parGoldBoardIds?: string[];
  inner: TInner;
}

export function isOriginalKind(kind: PuzzleKind): kind is OriginalKind {
  return (
    kind === 'leap-spell' ||
    kind === 'ortho-twins' ||
    kind === 'bit-cascade' ||
    kind === 'brass-tension' ||
    kind === 'stride-sort' ||
    kind === 'self-count' ||
    kind === 'twin-press' ||
    kind === 'sum-twin'
  );
}

/** Always renders clean "Easy" / "Medium" / "Spicy" — NEVER abbreviated "Spcy"! */
export function formatOriginalDifficulty(diff: OriginalDifficulty | string): string {
  const lower = (diff || '').toLowerCase();
  if (lower === 'easy' || lower === 'breezy') return 'Easy';
  if (lower === 'spicy' || lower === 'hard' || lower === 'master') return 'Spicy';
  return 'Medium';
}
