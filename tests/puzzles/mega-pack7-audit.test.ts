import { describe, expect, it } from 'vitest';
import pack7Raw from '../../content/arcade/mega-puzzle-pack7.json';

interface RawCrosswordClue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawCrosswordBoard {
  id: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: { across: RawCrosswordClue[]; down: RawCrosswordClue[] };
}

interface RawWordSearchBoard {
  id: string;
  words: string[];
  grid: string[];
  placements: Array<{ word: string; start: [number, number]; end: [number, number] }>;
}

interface RawNonogramBoard {
  id: string;
  rows: number;
  cols: number;
  matrix: number[][];
  rowClues: number[][];
  colClues: number[][];
}

interface RawMazeBoard {
  id: string;
  rows: number;
  cols: number;
  start: { row: number; col: number };
  goal: { row: number; col: number };
  walls: number[][];
  solutionPath: Array<[number, number] | { row: number; col: number }>;
}

const PROFANITY_GUARD = [
  'FUCK', 'SHIT', 'CUNT', 'BITCH', 'DICK', 'COCK', 'PUSSY', 'SLUT',
  'WHORE', 'NIGGA', 'NIGGER', 'FAGGOT', 'RETARD', 'PISS', 'CRAP',
  'BASTARD', 'TWAT', 'WANK', 'TITS', 'PORN', 'RAPE', 'NAZI', 'ANUS',
];

function computeRle(seq: number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of seq) {
    if (v === 1) run += 1;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out.length > 0 ? out : [0];
}

function generateLineOptions(length: number, clues: number[]): number[][] {
  if (clues.length === 0 || (clues.length === 1 && clues[0] === 0)) {
    return [Array<number>(length).fill(0)];
  }
  const results: number[][] = [];
  const walk = (idx: number, ci: number, acc: number[]) => {
    if (ci === clues.length) {
      results.push([...acc, ...Array<number>(length - idx).fill(0)]);
      return;
    }
    const k = clues[ci];
    let remMin = 0;
    for (let j = ci + 1; j < clues.length; j++) remMin += clues[j];
    remMin += Math.max(0, clues.length - ci - 1);
    for (let pos = idx; pos <= length - k - remMin; pos++) {
      const next = [...acc, ...Array<number>(pos - idx).fill(0), ...Array<number>(k).fill(1)];
      if (ci + 1 < clues.length) {
        next.push(0);
        walk(pos + k + 1, ci + 1, next);
      } else {
        walk(pos + k, ci + 1, next);
      }
    }
  };
  walk(0, 0, []);
  return results;
}

function countNonogramSolutions(
  R: number,
  C: number,
  rowClues: number[][],
  colClues: number[][],
  limit = 2,
): number {
  const initRowOpts = rowClues.map((rc) => generateLineOptions(C, rc));
  const initColOpts = colClues.map((cc) => generateLineOptions(R, cc));
  const initGrid = Array.from({ length: R }, () => Array<number>(C).fill(-1));

  const propagate = (grid: number[][], rOpts: number[][][], cOpts: number[][][]) => {
    const g = grid.map((row) => [...row]);
    const ro = rOpts.map((opts) => [...opts]);
    const co = cOpts.map((opts) => [...opts]);
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < R; r++) {
        ro[r] = ro[r].filter((opt) => {
          for (let c = 0; c < C; c++) {
            if (g[r][c] !== -1 && g[r][c] !== opt[c]) return false;
          }
          return true;
        });
        if (ro[r].length === 0) return null;
        for (let c = 0; c < C; c++) {
          if (g[r][c] === -1) {
            const first = ro[r][0][c];
            if (ro[r].every((opt) => opt[c] === first)) {
              g[r][c] = first;
              changed = true;
            }
          }
        }
      }
      for (let c = 0; c < C; c++) {
        co[c] = co[c].filter((opt) => {
          for (let r = 0; r < R; r++) {
            if (g[r][c] !== -1 && g[r][c] !== opt[r]) return false;
          }
          return true;
        });
        if (co[c].length === 0) return null;
        for (let r = 0; r < R; r++) {
          if (g[r][c] === -1) {
            const first = co[c][0][r];
            if (co[c].every((opt) => opt[r] === first)) {
              g[r][c] = first;
              changed = true;
            }
          }
        }
      }
    }
    return { g, ro, co };
  };

  let sols = 0;
  const dfs = (grid: number[][], rOpts: number[][][], cOpts: number[][][]) => {
    const res = propagate(grid, rOpts, cOpts);
    if (!res) return;
    let bestRow = -1;
    let bestLen = Infinity;
    for (let r = 0; r < R; r++) {
      if (res.g[r].some((v) => v === -1) && res.ro[r].length < bestLen) {
        bestLen = res.ro[r].length;
        bestRow = r;
      }
    }
    if (bestRow === -1) {
      sols += 1;
      return;
    }
    for (const opt of res.ro[bestRow]) {
      const nextG = res.g.map((row) => [...row]);
      nextG[bestRow] = [...opt];
      dfs(nextG, res.ro, res.co);
      if (sols >= limit) return;
    }
  };

  dfs(initGrid, initRowOpts, initColOpts);
  return sols;
}

describe('Isolated Validation Audit: content/arcade/mega-puzzle-pack7.json (32 boards)', () => {
  const pack = pack7Raw as unknown as {
    bonusMiniCrosswords: RawCrosswordBoard[];
    classicCrosswordReplayBoards: RawCrosswordBoard[];
    wordSearchReplayBoards: RawWordSearchBoard[];
    nonogramReplayBoards: RawNonogramBoard[];
    mazeReplayBoards: RawMazeBoard[];
  };

  it('contains 32 uniquely identified boards with zero banned copy or OS emojis', () => {
    const allIds = [
      ...pack.bonusMiniCrosswords.map((b) => b.id),
      ...pack.classicCrosswordReplayBoards.map((b) => b.id),
      ...pack.wordSearchReplayBoards.map((b) => b.id),
      ...pack.nonogramReplayBoards.map((b) => b.id),
      ...pack.mazeReplayBoards.map((b) => b.id),
    ];
    expect(pack.bonusMiniCrosswords).toHaveLength(6);
    expect(pack.classicCrosswordReplayBoards).toHaveLength(4);
    expect(pack.wordSearchReplayBoards).toHaveLength(8);
    expect(pack.nonogramReplayBoards).toHaveLength(8);
    expect(pack.mazeReplayBoards).toHaveLength(6);
    expect(allIds).toHaveLength(32);
    expect(new Set(allIds).size).toBe(32);

    const serialized = JSON.stringify(pack7Raw);
    expect(serialized).not.toMatch(/\bbeacon\b/i);
    expect(serialized).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('verifies all 6 Mini Crosswords (5x5) and 4 Classic Crosswords (7x7) spell every across/down run exactly', () => {
    const checkCrossword = (board: RawCrosswordBoard, expectedDim: number) => {
      expect(board.rows).toBe(expectedDim);
      expect(board.cols).toBe(expectedDim);
      expect(board.grid).toHaveLength(expectedDim);
      for (const row of board.grid) expect(row).toHaveLength(expectedDim);

      for (const dir of ['across', 'down'] as const) {
        expect(board.clues[dir].length).toBeGreaterThan(0);
        for (const cl of board.clues[dir]) {
          const ans = cl.answer.toUpperCase();
          expect(cl.clue.trim().length).toBeGreaterThan(3);
          let got = '';
          for (let i = 0; i < ans.length; i++) {
            const r = cl.row + (dir === 'down' ? i : 0);
            const c = cl.col + (dir === 'across' ? i : 0);
            got += board.grid[r][c];
          }
          expect(got, `${board.id} ${dir} #${cl.number}`).toBe(ans);
        }
      }
    };

    for (const b of pack.bonusMiniCrosswords) checkCrossword(b, 5);
    for (const b of pack.classicCrosswordReplayBoards) checkCrossword(b, 7);
  });

  it('verifies all 8 Word Searches spell exact placements with zero accidental profanity', () => {
    const DIRS: Array<[number, number]> = [
      [0, 1], [1, 0], [0, -1], [-1, 0],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];
    for (const board of pack.wordSearchReplayBoards) {
      const grid = board.grid.map((r) => r.toUpperCase());
      const R = grid.length;
      const C = grid[0].length;
      expect(board.placements).toHaveLength(board.words.length);

      for (const pl of board.placements) {
        const word = pl.word.toUpperCase();
        const [sr, sc] = pl.start;
        const [er, ec] = pl.end;
        const dr = Math.sign(er - sr);
        const dc = Math.sign(ec - sc);
        const steps = Math.max(Math.abs(er - sr), Math.abs(ec - sc));
        expect(steps + 1).toBe(word.length);
        let spelled = '';
        for (let i = 0; i <= steps; i++) {
          spelled += grid[sr + dr * i][sc + dc * i];
        }
        expect(spelled, `${board.id}:${word}`).toBe(word);
      }

      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          for (const [dr, dc] of DIRS) {
            let line = '';
            let rr = r;
            let cc = c;
            while (rr >= 0 && rr < R && cc >= 0 && cc < C) {
              line += grid[rr][cc];
              rr += dr;
              cc += dc;
            }
            for (const bad of PROFANITY_GUARD) {
              expect(line.includes(bad), `${board.id} accidental ${bad} in ${line}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it('verifies all 8 Nonograms match rowClues/colClues and have a mathematically unique solution', () => {
    for (const board of pack.nonogramReplayBoards) {
      const R = board.rows;
      const C = board.cols;
      expect(board.matrix).toHaveLength(R);
      const rc = board.matrix.map((row) => computeRle(row));
      const cc = Array.from({ length: C }, (_, c) =>
        computeRle(Array.from({ length: R }, (_, r) => board.matrix[r][c])),
      );
      expect(board.rowClues, `${board.id} rowClues`).toEqual(rc);
      expect(board.colClues, `${board.id} colClues`).toEqual(cc);
      expect(countNonogramSolutions(R, C, rc, cc, 2), `${board.id} unique solution`).toBe(1);
    }
  });

  it('verifies all 6 Mazes have symmetric wall bitmasks, 100% spanning connectivity, and exact shortest solutionPath', () => {
    const N = 1;
    const E = 2;
    const S = 4;
    const W = 8;

    for (const board of pack.mazeReplayBoards) {
      const { rows: R, cols: C, walls, start, goal, solutionPath } = board;
      expect(walls).toHaveLength(R);
      for (let r = 0; r < R; r++) {
        expect(walls[r]).toHaveLength(C);
        for (let c = 0; c < C; c++) {
          if (r + 1 < R) expect(Boolean(walls[r][c] & S)).toBe(Boolean(walls[r + 1][c] & N));
          if (c + 1 < C) expect(Boolean(walls[r][c] & E)).toBe(Boolean(walls[r][c + 1] & W));
        }
      }

      const queue: Array<[number, number, number]> = [[start.row, start.col, 0]];
      const visited = new Set<string>([`${start.row},${start.col}`]);
      let shortestDist = -1;
      while (queue.length > 0) {
        const [r, c, d] = queue.shift()!;
        if (r === goal.row && c === goal.col) shortestDist = d;
        const w = walls[r][c];
        const neighbors: Array<[number, number, number]> = [
          [N, r - 1, c],
          [E, r, c + 1],
          [S, r + 1, c],
          [W, r, c - 1],
        ];
        for (const [bit, nr, nc] of neighbors) {
          const key = `${nr},${nc}`;
          if (nr >= 0 && nr < R && nc >= 0 && nc < C && !(w & bit) && !visited.has(key)) {
            visited.add(key);
            queue.push([nr, nc, d + 1]);
          }
        }
      }

      const normPt = (p: [number, number] | { row: number; col: number }) =>
        Array.isArray(p) ? { row: p[0], col: p[1] } : p;

      expect(visited.size, `${board.id} full spanning connectivity`).toBe(R * C);
      expect(shortestDist, `${board.id} goal reachable`).toBeGreaterThan(0);
      expect(normPt(solutionPath[0])).toEqual(start);
      expect(normPt(solutionPath[solutionPath.length - 1])).toEqual(goal);
      expect(solutionPath.length - 1, `${board.id} exact shortest path`).toBe(shortestDist);

      // Verify every step along solutionPath is an open orthogonal passage with zero wall crossings
      for (let i = 0; i + 1 < solutionPath.length; i++) {
        const a = normPt(solutionPath[i]);
        const b = normPt(solutionPath[i + 1]);
        const dr = b.row - a.row;
        const dc = b.col - a.col;
        expect(Math.abs(dr) + Math.abs(dc), `${board.id} step ${i} adjacent`).toBe(1);
        const dirBit = dr === -1 ? N : dr === 1 ? S : dc === 1 ? E : W;
        expect(walls[a.row][a.col] & dirBit, `${board.id} step ${i} wall-free`).toBe(0);
      }
    }
  });
});
