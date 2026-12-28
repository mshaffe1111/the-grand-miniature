import type { NonogramData } from '../../contracts';

/** 0 = empty, 1 = filled ink square, 2 = crossed out (×) */
export type NonogramCell = 0 | 1 | 2;
export type NonogramTool = 'fill' | 'mark' | 'erase';
export type NonogramDragAxis = null | 'row' | 'col';

export interface NonogramState {
  grid: NonogramCell[][];
  activeTool: NonogramTool;
  hintsUsed: number;
  undoStack: NonogramCell[][][];
  redoStack: NonogramCell[][][];
  replayIndex?: number;
}

export interface NonogramStrokeContext {
  anchorRow: number;
  anchorCol: number;
  lastRow: number;
  lastCol: number;
  axis: NonogramDragAxis;
  tool: NonogramTool;
  paintValue: NonogramCell;
  /** True when starting on an empty cell so dragging does not overwrite opposite marks */
  preserveOpposite: boolean;
  startSnapshot: NonogramCell[][];
}

export interface LineClueEvaluation {
  lineSatisfied: boolean;
  matchedClueIndices: boolean[];
}

const MAX_UNDO_HISTORY = 60;

export function cloneNonogramGrid(grid: NonogramCell[][]): NonogramCell[][] {
  return grid.map((row) => [...row]);
}

export function createInitialNonogramState(
  puzzle: NonogramData,
  replayIndex = 0,
): NonogramState {
  return {
    grid: Array.from({ length: puzzle.rows }, () => Array<NonogramCell>(puzzle.cols).fill(0)),
    activeTool: 'fill',
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
    ...(replayIndex > 0 ? { replayIndex } : {}),
  };
}

export function hydrateNonogramState(
  puzzle: NonogramData,
  saved: NonogramState | null | undefined,
): NonogramState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex > 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialNonogramState(puzzle, savedReplayIndex);
  if (!saved || !Array.isArray(saved.grid) || saved.grid.length !== puzzle.rows) {
    return base;
  }
  const grid = Array.from({ length: puzzle.rows }, (_, r) =>
    Array.from({ length: puzzle.cols }, (_, c): NonogramCell => {
      const val = saved.grid[r]?.[c];
      return val === 1 || val === 2 ? val : 0;
    }),
  );
  return {
    grid,
    activeTool:
      saved.activeTool === 'mark' || saved.activeTool === 'erase' ? saved.activeTool : 'fill',
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
    ...(savedReplayIndex > 0 ? { replayIndex: savedReplayIndex } : {}),
  };
}

export function extractFilledRuns(line: NonogramCell[]): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const cell of line) {
    if (cell === 1) {
      run++;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs;
}

/**
 * Evaluates a row or column against its Nonogram clue runs:
 * - If all runs match exactly (including [0] empty lines), every clue dims as satisfied.
 * - Mid-line, dims bounded runs locked against the left/right edges cleanly.
 */
export function evaluateLineClues(line: NonogramCell[], rawClues: number[]): LineClueEvaluation {
  const clues = rawClues.length === 0 ? [0] : rawClues;
  const matched = Array<boolean>(clues.length).fill(false);
  const actualRuns = extractFilledRuns(line);

  // Empty line clue [0]
  if (clues.length === 1 && clues[0] === 0) {
    const emptyLine = actualRuns.length === 0;
    const allMarkedOrEmpty = emptyLine && line.some((c) => c === 2);
    return {
      lineSatisfied: emptyLine,
      matchedClueIndices: [allMarkedOrEmpty || emptyLine],
    };
  }

  // Exact full-line match
  if (actualRuns.length === clues.length && actualRuns.every((r, i) => r === clues[i])) {
    return {
      lineSatisfied: true,
      matchedClueIndices: clues.map(() => true),
    };
  }

  // Left-edge bounded run dimming (stops at first open empty cell)
  let leftClueIdx = 0;
  let i = 0;
  while (i < line.length && leftClueIdx < clues.length) {
    while (i < line.length && line[i] === 2) i++;
    if (i >= line.length || line[i] === 0) break;
    let runLen = 0;
    while (i < line.length && line[i] === 1) {
      runLen++;
      i++;
    }
    // Run is bounded only if terminated by edge or '×' (2)
    const bounded = i >= line.length || line[i] === 2;
    if (bounded && runLen === clues[leftClueIdx]) {
      matched[leftClueIdx] = true;
      leftClueIdx++;
    } else {
      break;
    }
  }

  // Right-edge bounded run dimming
  let rightClueIdx = clues.length - 1;
  let j = line.length - 1;
  while (j >= 0 && rightClueIdx >= leftClueIdx) {
    while (j >= 0 && line[j] === 2) j--;
    if (j < 0 || line[j] === 0) break;
    let runLen = 0;
    while (j >= 0 && line[j] === 1) {
      runLen++;
      j--;
    }
    const bounded = j < 0 || line[j] === 2;
    if (bounded && runLen === clues[rightClueIdx]) {
      matched[rightClueIdx] = true;
      rightClueIdx--;
    } else {
      break;
    }
  }

  return { lineSatisfied: false, matchedClueIndices: matched };
}

/**
 * Starts an axis-locked drag stroke at (row, col), deciding paint/erase intent from tool + starting cell.
 */
export function beginNonogramStroke(
  state: NonogramState,
  row: number,
  col: number,
  toolOverride?: NonogramTool,
): { stroke: NonogramStrokeContext; nextGrid: NonogramCell[][]; changed: boolean } {
  const tool = toolOverride ?? state.activeTool;
  const startVal = state.grid[row][col];
  let paintValue: NonogramCell;
  let preserveOpposite = false;

  if (tool === 'erase') {
    // P0-PASS4: Erase clears ANY filled tile (1) or mark (2) cleanly back to empty (0)
    paintValue = 0;
    preserveOpposite = false;
  } else if (tool === 'fill') {
    if (startVal === 0) {
      paintValue = 1;
      preserveOpposite = true; // Dragging Fill from empty will not smash '×' marks
    } else if (startVal === 1) {
      paintValue = 0;
      preserveOpposite = true;
    } else {
      // Starting directly on '×' with Fill tool intentionally switches it to Fill
      paintValue = 1;
      preserveOpposite = false;
    }
  } else {
    if (startVal === 0) {
      paintValue = 2;
      preserveOpposite = true; // Dragging Mark from empty will not smash '■' fills
    } else if (startVal === 2) {
      paintValue = 0;
      preserveOpposite = true;
    } else {
      paintValue = 2;
      preserveOpposite = false;
    }
  }

  const startSnapshot = cloneNonogramGrid(state.grid);
  const nextGrid = cloneNonogramGrid(state.grid);
  nextGrid[row][col] = paintValue;

  return {
    stroke: {
      anchorRow: row,
      anchorCol: col,
      lastRow: row,
      lastCol: col,
      axis: null,
      tool,
      paintValue,
      preserveOpposite,
      startSnapshot,
    },
    nextGrid,
    changed: startVal !== paintValue,
  };
}

/**
 * Extends an active drag stroke with hard ROW/COL axis locking so thumbs never bleed into neighbor lines.
 */
export function extendNonogramStroke(
  grid: NonogramCell[][],
  stroke: NonogramStrokeContext,
  pointerRow: number,
  pointerCol: number,
): {
  stroke: NonogramStrokeContext;
  nextGrid: NonogramCell[][];
  changedCells: number;
  projectedRow: number;
  projectedCol: number;
  runCount: number;
} {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const r = Math.max(0, Math.min(rows - 1, pointerRow));
  const c = Math.max(0, Math.min(cols - 1, pointerCol));

  let axis = stroke.axis;
  if (axis === null && (r !== stroke.anchorRow || c !== stroke.anchorCol)) {
    axis =
      Math.abs(c - stroke.anchorCol) >= Math.abs(r - stroke.anchorRow)
        ? 'row'
        : 'col';
  }

  const projectedRow = axis === 'row' ? stroke.anchorRow : r;
  const projectedCol = axis === 'col' ? stroke.anchorCol : c;

  const nextGrid = cloneNonogramGrid(grid);
  let changedCells = 0;

  // Interpolate every cell from (lastRow, lastCol) to (projectedRow, projectedCol) so rapid drags never skip squares
  const steps = Math.max(
    Math.abs(projectedRow - stroke.lastRow),
    Math.abs(projectedCol - stroke.lastCol),
  );

  for (let s = 1; s <= steps; s++) {
    const cr =
      stroke.lastRow + Math.round(((projectedRow - stroke.lastRow) * s) / steps);
    const cc =
      stroke.lastCol + Math.round(((projectedCol - stroke.lastCol) * s) / steps);
    const curVal = nextGrid[cr][cc];

    if (stroke.preserveOpposite) {
      if (stroke.tool === 'fill' && curVal === 2) continue;
      if (stroke.tool === 'mark' && curVal === 1) continue;
    }

    if (curVal !== stroke.paintValue) {
      nextGrid[cr][cc] = stroke.paintValue;
      changedCells++;
    }
  }

  const runCount =
    axis === 'row'
      ? Math.abs(projectedCol - stroke.anchorCol) + 1
      : axis === 'col'
        ? Math.abs(projectedRow - stroke.anchorRow) + 1
        : 1;

  return {
    stroke: {
      ...stroke,
      axis,
      lastRow: projectedRow,
      lastCol: projectedCol,
    },
    nextGrid,
    changedCells,
    projectedRow,
    projectedCol,
    runCount,
  };
}

export function commitNonogramStroke(
  state: NonogramState,
  finalGrid: NonogramCell[][],
  startSnapshot: NonogramCell[][],
): NonogramState {
  // Only push undo if at least one square actually changed during the stroke
  let changed = false;
  outer: for (let r = 0; r < finalGrid.length; r++) {
    for (let c = 0; c < finalGrid[r].length; c++) {
      if (finalGrid[r][c] !== startSnapshot[r][c]) {
        changed = true;
        break outer;
      }
    }
  }
  if (!changed) return state;

  return {
    ...state,
    grid: cloneNonogramGrid(finalGrid),
    undoStack: [...state.undoStack, cloneNonogramGrid(startSnapshot)].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };
}

export function setNonogramTool(state: NonogramState, tool: NonogramTool): NonogramState {
  return state.activeTool === tool ? state : { ...state, activeTool: tool };
}

export function applyNonogramHint(
  state: NonogramState,
  puzzle: NonogramData,
): { state: NonogramState; hintedCell: { row: number; col: number; value: NonogramCell } | null } {
  // 1. Prioritize fixing any player contradiction first
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const target: NonogramCell = puzzle.solution[r][c] === 1 ? 1 : 2;
      const cur = state.grid[r][c];
      if ((cur === 1 && target === 2) || (cur === 2 && target === 1)) {
        const nextGrid = cloneNonogramGrid(state.grid);
        nextGrid[r][c] = target;
        return {
          state: {
            ...state,
            grid: nextGrid,
            hintsUsed: state.hintsUsed + 1,
            undoStack: [...state.undoStack, cloneNonogramGrid(state.grid)].slice(-MAX_UNDO_HISTORY),
            redoStack: [],
          },
          hintedCell: { row: r, col: c, value: target },
        };
      }
    }
  }

  // 2. Reveal an uncolored filled square from the most nearly completed row
  let bestCell: { row: number; col: number; score: number } | null = null;
  for (let r = 0; r < puzzle.rows; r++) {
    let remainingInRow = 0;
    for (let c = 0; c < puzzle.cols; c++) {
      if (puzzle.solution[r][c] === 1 && state.grid[r][c] !== 1) remainingInRow++;
    }
    if (remainingInRow === 0) continue;
    for (let c = 0; c < puzzle.cols; c++) {
      if (puzzle.solution[r][c] === 1 && state.grid[r][c] !== 1) {
        if (!bestCell || remainingInRow < bestCell.score) {
          bestCell = { row: r, col: c, score: remainingInRow };
        }
        break;
      }
    }
  }

  if (!bestCell) return { state, hintedCell: null };
  const nextGrid = cloneNonogramGrid(state.grid);
  nextGrid[bestCell.row][bestCell.col] = 1;
  return {
    state: {
      ...state,
      grid: nextGrid,
      hintsUsed: state.hintsUsed + 1,
      undoStack: [...state.undoStack, cloneNonogramGrid(state.grid)].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    },
    hintedCell: { row: bestCell.row, col: bestCell.col, value: 1 },
  };
}

export function undoNonogram(state: NonogramState): NonogramState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    grid: cloneNonogramGrid(previous),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneNonogramGrid(state.grid)].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoNonogram(state: NonogramState): NonogramState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    grid: cloneNonogramGrid(next),
    undoStack: [...state.undoStack, cloneNonogramGrid(state.grid)].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function resetNonogram(puzzle: NonogramData, replayIndex = 0): NonogramState {
  return createInitialNonogramState(puzzle, replayIndex);
}

export function isNonogramSolved(state: NonogramState, puzzle: NonogramData): boolean {
  for (let r = 0; r < puzzle.rows; r++) {
    const evalRow = evaluateLineClues(state.grid[r], puzzle.rowClues[r] ?? [0]);
    if (!evalRow.lineSatisfied) return false;
  }
  for (let c = 0; c < puzzle.cols; c++) {
    const colLine = Array.from({ length: puzzle.rows }, (_, r) => state.grid[r][c]);
    const evalCol = evaluateLineClues(colLine, puzzle.colClues[c] ?? [0]);
    if (!evalCol.lineSatisfied) return false;
  }
  return true;
}

export function computeNonogramProgress(
  state: NonogramState,
  puzzle: NonogramData,
): { filledCorrect: number; totalFilledTarget: number; percent: number } {
  let filledCorrect = 0;
  let wrongFilled = 0;
  let totalFilledTarget = 0;
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const target = puzzle.solution[r][c] === 1;
      if (target) totalFilledTarget++;
      if (state.grid[r][c] === 1) {
        if (target) filledCorrect++;
        else wrongFilled++;
      }
    }
  }
  const effective = Math.max(0, filledCorrect - wrongFilled);
  const percent =
    totalFilledTarget > 0 ? Math.min(100, Math.round((effective / totalFilledTarget) * 100)) : 0;
  return { filledCorrect, totalFilledTarget, percent };
}
