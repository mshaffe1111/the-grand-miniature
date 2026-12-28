import type { LeapSpellBoard } from '../shared/types';

export interface LeapSpellGridPeg {
  id: string;
  letter: string;
}

export interface LeapSpellHistoryStep {
  from: [number, number];
  over: [number, number];
  to: [number, number];
  jumper: LeapSpellGridPeg;
  jumped: LeapSpellGridPeg;
}

export interface LeapSpellState {
  boardId: string;
  grid: (LeapSpellGridPeg | null)[][];
  stampedLetters: string[];
  history: LeapSpellHistoryStep[];
}

export interface LeapSpellMove {
  fromR: number;
  fromC: number;
  overR: number;
  overC: number;
  toR: number;
  toC: number;
  jumpedLetter: string;
}

export interface LeapSpellJumpResult {
  accepted: boolean;
  state: LeapSpellState;
  reason?: 'out-of-bounds' | 'no-peg' | 'invalid-distance' | 'no-middle-peg' | 'target-occupied';
  jumpedLetter?: string;
}

export interface LeapSpellEvaluation {
  remainingPegCount: number;
  lastStandingPeg: { r: number; c: number; peg: LeapSpellGridPeg } | null;
  displayedLetters: string[];
  assembledWord: string;
  legalJumps: LeapSpellMove[];
  jumpablePegKeys: Set<string>;
  isSolved: boolean;
  isWrongWord: boolean;
  isStrandedDeadlock: boolean;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function cloneGrid(grid: readonly (readonly (LeapSpellGridPeg | null)[])[]): (LeapSpellGridPeg | null)[][] {
  return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function createInitialLeapSpellState(board: LeapSpellBoard): LeapSpellState {
  const grid: (LeapSpellGridPeg | null)[][] = Array.from({ length: board.size }, () =>
    Array.from({ length: board.size }, () => null),
  );
  for (const peg of board.pegs) {
    if (peg.r >= 0 && peg.r < board.size && peg.c >= 0 && peg.c < board.size) {
      grid[peg.r][peg.c] = {
        id: peg.id,
        letter: peg.letter.toUpperCase(),
      };
    }
  }
  return {
    boardId: board.id,
    grid,
    stampedLetters: [],
    history: [],
  };
}

export function getLegalJumpsFrom(state: LeapSpellState, r: number, c: number): LeapSpellMove[] {
  const n = state.grid.length;
  if (r < 0 || r >= n || c < 0 || c >= n || !state.grid[r]?.[c]) return [];
  const moves: LeapSpellMove[] = [];
  for (const [dr, dc] of ORTHO_DIRS) {
    const overR = r + dr;
    const overC = c + dc;
    const toR = r + dr * 2;
    const toC = c + dc * 2;
    if (toR < 0 || toR >= n || toC < 0 || toC >= n) continue;
    const middle = state.grid[overR]?.[overC];
    const dest = state.grid[toR]?.[toC];
    if (middle && !dest) {
      moves.push({ fromR: r, fromC: c, overR, overC, toR, toC, jumpedLetter: middle.letter });
    }
  }
  return moves;
}

export function getAllLegalJumps(state: LeapSpellState): LeapSpellMove[] {
  const n = state.grid.length;
  const all: LeapSpellMove[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.grid[r]?.[c]) {
        for (const m of getLegalJumpsFrom(state, r, c)) all.push(m);
      }
    }
  }
  return all;
}

export function applyLeapSpellJump(
  state: LeapSpellState,
  fromR: number,
  fromC: number,
  toR: number,
  toC: number,
): LeapSpellJumpResult {
  const n = state.grid.length;
  if (fromR < 0 || fromR >= n || fromC < 0 || fromC >= n || toR < 0 || toR >= n || toC < 0 || toC >= n) {
    return { accepted: false, state, reason: 'out-of-bounds' };
  }
  const dr = toR - fromR;
  const dc = toC - fromC;
  if (!((Math.abs(dr) === 2 && dc === 0) || (Math.abs(dc) === 2 && dr === 0))) {
    return { accepted: false, state, reason: 'invalid-distance' };
  }
  const jumper = state.grid[fromR]?.[fromC];
  if (!jumper) return { accepted: false, state, reason: 'no-peg' };
  const overR = fromR + dr / 2;
  const overC = fromC + dc / 2;
  const jumped = state.grid[overR]?.[overC];
  if (!jumped) return { accepted: false, state, reason: 'no-middle-peg' };
  if (state.grid[toR]?.[toC]) return { accepted: false, state, reason: 'target-occupied' };

  const nextGrid = cloneGrid(state.grid);
  nextGrid[fromR][fromC] = null;
  nextGrid[overR][overC] = null;
  nextGrid[toR][toC] = { ...jumper };

  return {
    accepted: true,
    jumpedLetter: jumped.letter,
    state: {
      boardId: state.boardId,
      grid: nextGrid,
      stampedLetters: [...state.stampedLetters, jumped.letter],
      history: [
        ...state.history,
        {
          from: [fromR, fromC],
          over: [overR, overC],
          to: [toR, toC],
          jumper: { ...jumper },
          jumped: { ...jumped },
        },
      ],
    },
  };
}

export function stepBackLeapSpell(state: LeapSpellState): LeapSpellState {
  if (state.history.length === 0) return state;
  const last = state.history[state.history.length - 1];
  const nextGrid = cloneGrid(state.grid);
  nextGrid[last.to[0]][last.to[1]] = null;
  nextGrid[last.from[0]][last.from[1]] = { ...last.jumper };
  nextGrid[last.over[0]][last.over[1]] = { ...last.jumped };
  return {
    boardId: state.boardId,
    grid: nextGrid,
    stampedLetters: state.stampedLetters.slice(0, -1),
    history: state.history.slice(0, -1),
  };
}

export function resetLeapSpell(board: LeapSpellBoard): LeapSpellState {
  return createInitialLeapSpellState(board);
}

export function evaluateLeapSpell(state: LeapSpellState, board: LeapSpellBoard): LeapSpellEvaluation {
  const n = state.grid.length;
  const remaining: Array<{ r: number; c: number; peg: LeapSpellGridPeg }> = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const peg = state.grid[r]?.[c];
      if (peg) remaining.push({ r, c, peg });
    }
  }
  const legalJumps = getAllLegalJumps(state);
  const jumpablePegKeys = new Set<string>(legalJumps.map((m) => `${m.fromR}:${m.fromC}`));
  const lastStandingPeg = remaining.length === 1 ? remaining[0] : null;
  const displayedLetters = lastStandingPeg
    ? [...state.stampedLetters, lastStandingPeg.peg.letter]
    : [...state.stampedLetters];
  const assembledWord = displayedLetters.join('').toUpperCase();
  const target = board.targetWord.toUpperCase();
  const isSolved = lastStandingPeg !== null && assembledWord === target;
  const isWrongWord = lastStandingPeg !== null && assembledWord !== target;
  const isStrandedDeadlock = remaining.length >= 2 && legalJumps.length === 0;
  return {
    remainingPegCount: remaining.length,
    lastStandingPeg,
    displayedLetters,
    assembledWord,
    legalJumps,
    jumpablePegKeys,
    isSolved,
    isWrongWord,
    isStrandedDeadlock,
  };
}
