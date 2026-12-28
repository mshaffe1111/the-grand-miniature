import type { CrosswordClue, MiniCrosswordData } from '../../contracts';

export type CrosswordDirection = 'across' | 'down';

export interface MiniCrosswordSnapshot {
  entries: string[][];
  checkedWrong: boolean[][];
}

export interface MiniCrosswordState {
  entries: string[][];
  revealed: boolean[][];
  checkedWrong: boolean[][];
  activeRow: number;
  activeCol: number;
  direction: CrosswordDirection;
  hintsUsed: number;
  undoStack: MiniCrosswordSnapshot[];
  redoStack: MiniCrosswordSnapshot[];
  /** Optional Issue Replay Bank index (0 = primary page puzzle, 1..N = bonus boards) */
  replayIndex?: number;
}

export interface CellCoord {
  row: number;
  col: number;
}

const MAX_UNDO_HISTORY = 60;

function cloneStringGrid(grid: string[][]): string[][] {
  return grid.map((row) => [...row]);
}

function cloneBoolGrid(grid: boolean[][]): boolean[][] {
  return grid.map((row) => [...row]);
}

export function isBlackSquare(puzzle: MiniCrosswordData, row: number, col: number): boolean {
  if (row < 0 || row >= puzzle.rows || col < 0 || col >= puzzle.cols) return true;
  return puzzle.solutionGrid[row]?.[col] === '#';
}

export function getSolutionChar(puzzle: MiniCrosswordData, row: number, col: number): string {
  return (puzzle.solutionGrid[row]?.[col] ?? '#').toUpperCase();
}

export function getClueNumberGrid(puzzle: MiniCrosswordData): (number | null)[][] {
  const numbers: (number | null)[][] = Array.from({ length: puzzle.rows }, () =>
    Array<number | null>(puzzle.cols).fill(null),
  );
  for (const clue of puzzle.clues) {
    if (clue.row >= 0 && clue.row < puzzle.rows && clue.col >= 0 && clue.col < puzzle.cols) {
      numbers[clue.row][clue.col] = clue.number;
    }
  }
  return numbers;
}

export function getWordCells(
  puzzle: MiniCrosswordData,
  row: number,
  col: number,
  direction: CrosswordDirection,
): CellCoord[] {
  if (isBlackSquare(puzzle, row, col)) return [];
  const dr = direction === 'down' ? 1 : 0;
  const dc = direction === 'across' ? 1 : 0;

  let r = row;
  let c = col;
  while (!isBlackSquare(puzzle, r - dr, c - dc)) {
    r -= dr;
    c -= dc;
  }

  const cells: CellCoord[] = [];
  while (!isBlackSquare(puzzle, r, c)) {
    cells.push({ row: r, col: c });
    r += dr;
    c += dc;
  }
  return cells;
}

export function hasClueInDirection(
  puzzle: MiniCrosswordData,
  row: number,
  col: number,
  direction: CrosswordDirection,
): boolean {
  const cells = getWordCells(puzzle, row, col, direction);
  if (cells.length === 0) return false;
  const start = cells[0];
  return (
    puzzle.clues.some(
      (cl) => cl.direction === direction && cl.row === start.row && cl.col === start.col,
    ) || cells.length >= 2
  );
}

export function getOrderedClues(puzzle: MiniCrosswordData): CrosswordClue[] {
  const across = puzzle.clues
    .filter((c) => c.direction === 'across')
    .sort((a, b) => a.number - b.number);
  const down = puzzle.clues
    .filter((c) => c.direction === 'down')
    .sort((a, b) => a.number - b.number);
  return [...across, ...down];
}

export function getActiveClue(
  puzzle: MiniCrosswordData,
  row: number,
  col: number,
  direction: CrosswordDirection,
): CrosswordClue | null {
  const cells = getWordCells(puzzle, row, col, direction);
  if (cells.length === 0) return null;
  const start = cells[0];
  const exact = puzzle.clues.find(
    (c) => c.direction === direction && c.row === start.row && c.col === start.col,
  );
  if (exact) return exact;

  // Fallback to perpendicular direction if no explicit clue exists in current direction
  const altDir: CrosswordDirection = direction === 'across' ? 'down' : 'across';
  const altCells = getWordCells(puzzle, row, col, altDir);
  if (altCells.length === 0) return null;
  return (
    puzzle.clues.find(
      (c) => c.direction === altDir && c.row === altCells[0].row && c.col === altCells[0].col,
    ) ?? null
  );
}

function findFirstWhiteCell(puzzle: MiniCrosswordData): CellCoord {
  const ordered = getOrderedClues(puzzle);
  if (ordered.length > 0) {
    return { row: ordered[0].row, col: ordered[0].col };
  }
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (!isBlackSquare(puzzle, r, c)) return { row: r, col: c };
    }
  }
  return { row: 0, col: 0 };
}

export function createInitialMiniCrosswordState(
  puzzle: MiniCrosswordData,
  replayIndex = 0,
): MiniCrosswordState {
  const first = findFirstWhiteCell(puzzle);
  const initialDir: CrosswordDirection = hasClueInDirection(puzzle, first.row, first.col, 'across')
    ? 'across'
    : 'down';
  return {
    entries: Array.from({ length: puzzle.rows }, () => Array<string>(puzzle.cols).fill('')),
    revealed: Array.from({ length: puzzle.rows }, () => Array<boolean>(puzzle.cols).fill(false)),
    checkedWrong: Array.from({ length: puzzle.rows }, () =>
      Array<boolean>(puzzle.cols).fill(false),
    ),
    activeRow: first.row,
    activeCol: first.col,
    direction: initialDir,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
    replayIndex,
  };
}

export function hydrateMiniCrosswordState(
  puzzle: MiniCrosswordData,
  saved: MiniCrosswordState | null | undefined,
): MiniCrosswordState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex >= 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialMiniCrosswordState(puzzle, savedReplayIndex);
  if (!saved || !Array.isArray(saved.entries) || saved.entries.length !== puzzle.rows) {
    return base;
  }
  const entries = Array.from({ length: puzzle.rows }, (_, r) =>
    Array.from({ length: puzzle.cols }, (_, c) => {
      if (isBlackSquare(puzzle, r, c)) return '';
      const ch = saved.entries[r]?.[c];
      return typeof ch === 'string' && /^[A-Za-z]$/.test(ch) ? ch.toUpperCase() : '';
    }),
  );
  const revealed = Array.from({ length: puzzle.rows }, (_, r) =>
    Array.from({ length: puzzle.cols }, (_, c) => Boolean(saved.revealed?.[r]?.[c])),
  );
  const checkedWrong = Array.from({ length: puzzle.rows }, (_, r) =>
    Array.from({ length: puzzle.cols }, (_, c) => Boolean(saved.checkedWrong?.[r]?.[c])),
  );
  const activeValid = !isBlackSquare(puzzle, saved.activeRow, saved.activeCol);
  return {
    entries,
    revealed,
    checkedWrong,
    activeRow: activeValid ? saved.activeRow : base.activeRow,
    activeCol: activeValid ? saved.activeCol : base.activeCol,
    direction: saved.direction === 'down' ? 'down' : 'across',
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
    replayIndex: savedReplayIndex,
  };
}

function pushUndo(state: MiniCrosswordState): MiniCrosswordSnapshot[] {
  const snap: MiniCrosswordSnapshot = {
    entries: cloneStringGrid(state.entries),
    checkedWrong: cloneBoolGrid(state.checkedWrong),
  };
  return [...state.undoStack, snap].slice(-MAX_UNDO_HISTORY);
}

export function selectMiniCrosswordCell(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  row: number,
  col: number,
): MiniCrosswordState {
  if (isBlackSquare(puzzle, row, col)) return state;

  const altDir: CrosswordDirection = state.direction === 'across' ? 'down' : 'across';

  // Tap already-active cell -> toggle Across <-> Down if perpendicular word exists
  if (row === state.activeRow && col === state.activeCol) {
    if (hasClueInDirection(puzzle, row, col, altDir)) {
      return { ...state, direction: altDir };
    }
    return state;
  }

  // Tap different white cell -> keep current direction if valid there, else auto-flip
  const nextDir = hasClueInDirection(puzzle, row, col, state.direction)
    ? state.direction
    : hasClueInDirection(puzzle, row, col, altDir)
      ? altDir
      : state.direction;

  return {
    ...state,
    activeRow: row,
    activeCol: col,
    direction: nextDir,
  };
}

export function toggleMiniCrosswordDirection(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): MiniCrosswordState {
  const altDir: CrosswordDirection = state.direction === 'across' ? 'down' : 'across';
  if (!hasClueInDirection(puzzle, state.activeRow, state.activeCol, altDir)) {
    return state;
  }
  return { ...state, direction: altDir };
}

export function selectClueByMeta(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  clue: CrosswordClue,
): MiniCrosswordState {
  const cells = getWordCells(puzzle, clue.row, clue.col, clue.direction);
  const firstEmpty = cells.find((cell) => state.entries[cell.row][cell.col] === '');
  const target = firstEmpty ?? { row: clue.row, col: clue.col };
  return {
    ...state,
    activeRow: target.row,
    activeCol: target.col,
    direction: clue.direction,
  };
}

export function stepMiniCrosswordClue(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  delta: 1 | -1 = 1,
): MiniCrosswordState {
  const ordered = getOrderedClues(puzzle);
  if (ordered.length === 0) return state;
  const current = getActiveClue(puzzle, state.activeRow, state.activeCol, state.direction);
  const idx = current
    ? ordered.findIndex(
        (c) => c.direction === current.direction && c.number === current.number,
      )
    : -1;
  const nextIdx = (idx + delta + ordered.length) % ordered.length;
  return selectClueByMeta(state, puzzle, ordered[nextIdx]);
}

function findNextIncompleteClueCursor(
  entries: string[][],
  puzzle: MiniCrosswordData,
  currentClue: CrosswordClue | null,
): { row: number; col: number; direction: CrosswordDirection } | null {
  const ordered = getOrderedClues(puzzle);
  if (ordered.length === 0) return null;
  const startIdx = currentClue
    ? ordered.findIndex(
        (c) => c.direction === currentClue.direction && c.number === currentClue.number,
      )
    : -1;

  for (let offset = 1; offset <= ordered.length; offset++) {
    const clue = ordered[(startIdx + offset + ordered.length) % ordered.length];
    const cells = getWordCells(puzzle, clue.row, clue.col, clue.direction);
    const empty = cells.find((cell) => entries[cell.row][cell.col] === '');
    if (empty) {
      return { row: empty.row, col: empty.col, direction: clue.direction };
    }
  }
  return null;
}

/**
 * Smart auto-advance:
 * - Typing into an EMPTY cell skips already-filled crossings to the next empty square
 *   (wrapping earlier in the word, or stepping to the next incomplete clue if the word is full).
 * - Overwriting an ALREADY-FILLED cell advances strictly +1 sequentially inside the word.
 */
export function inputMiniCrosswordChar(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  rawChar: string,
): MiniCrosswordState {
  const letter = rawChar.trim().toUpperCase();
  if (!/^[A-Z]$/.test(letter)) return state;
  if (isBlackSquare(puzzle, state.activeRow, state.activeCol)) return state;

  const { activeRow: r, activeCol: c, direction } = state;
  const wordCells = getWordCells(puzzle, r, c, direction);
  const posInWord = wordCells.findIndex((cell) => cell.row === r && cell.col === c);

  // Protect hint-revealed cobalt cells from overwrite — simply advance to next editable slot
  if (state.revealed[r][c]) {
    if (posInWord >= 0) {
      for (let i = posInWord + 1; i < wordCells.length; i++) {
        const next = wordCells[i];
        if (!state.revealed[next.row][next.col]) {
          return { ...state, activeRow: next.row, activeCol: next.col };
        }
      }
    }
    return state;
  }

  const wasEmpty = state.entries[r][c] === '';
  const nextEntries = cloneStringGrid(state.entries);
  const nextChecked = cloneBoolGrid(state.checkedWrong);
  nextEntries[r][c] = letter;
  nextChecked[r][c] = false;

  let nextRow = r;
  let nextCol = c;
  let nextDir = direction;

  if (posInWord >= 0) {
    if (wasEmpty) {
      // Skip filled crossings ahead in the active word
      const aheadEmpty = wordCells
        .slice(posInWord + 1)
        .find((cell) => nextEntries[cell.row][cell.col] === '');
      if (aheadEmpty) {
        nextRow = aheadEmpty.row;
        nextCol = aheadEmpty.col;
      } else {
        // Wrap to earlier empty square in same word
        const earlierEmpty = wordCells
          .slice(0, posInWord)
          .find((cell) => nextEntries[cell.row][cell.col] === '');
        if (earlierEmpty) {
          nextRow = earlierEmpty.row;
          nextCol = earlierEmpty.col;
        } else {
          // Entire active word filled -> jump cleanly to first empty cell of next incomplete clue
          const currentClue = getActiveClue(puzzle, r, c, direction);
          const nextCluePos = findNextIncompleteClueCursor(nextEntries, puzzle, currentClue);
          if (nextCluePos) {
            nextRow = nextCluePos.row;
            nextCol = nextCluePos.col;
            nextDir = nextCluePos.direction;
          } else if (posInWord + 1 < wordCells.length) {
            nextRow = wordCells[posInWord + 1].row;
            nextCol = wordCells[posInWord + 1].col;
          }
        }
      }
    } else {
      // Intentional overwrite of a filled cell -> advance strictly +1 sequentially
      if (posInWord + 1 < wordCells.length) {
        nextRow = wordCells[posInWord + 1].row;
        nextCol = wordCells[posInWord + 1].col;
      }
    }
  }

  return {
    ...state,
    entries: nextEntries,
    checkedWrong: nextChecked,
    activeRow: nextRow,
    activeCol: nextCol,
    direction: nextDir,
    undoStack: pushUndo(state),
    redoStack: [],
  };
}

export function backspaceMiniCrossword(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  clearWord = false,
): MiniCrosswordState {
  if (isBlackSquare(puzzle, state.activeRow, state.activeCol)) return state;
  const { activeRow: r, activeCol: c, direction } = state;
  const wordCells = getWordCells(puzzle, r, c, direction);
  const posInWord = wordCells.findIndex((cell) => cell.row === r && cell.col === c);

  if (clearWord && wordCells.length > 0) {
    const anyEditableFilled = wordCells.some(
      (cell) => !state.revealed[cell.row][cell.col] && state.entries[cell.row][cell.col] !== '',
    );
    if (!anyEditableFilled) return state;
    const nextEntries = cloneStringGrid(state.entries);
    const nextChecked = cloneBoolGrid(state.checkedWrong);
    for (const cell of wordCells) {
      if (!state.revealed[cell.row][cell.col]) {
        nextEntries[cell.row][cell.col] = '';
        nextChecked[cell.row][cell.col] = false;
      }
    }
    return {
      ...state,
      entries: nextEntries,
      checkedWrong: nextChecked,
      activeRow: wordCells[0].row,
      activeCol: wordCells[0].col,
      undoStack: pushUndo(state),
      redoStack: [],
    };
  }

  // If active cell has an unlocked letter -> clear it and stay in cell
  if (!state.revealed[r][c] && state.entries[r][c] !== '') {
    const nextEntries = cloneStringGrid(state.entries);
    const nextChecked = cloneBoolGrid(state.checkedWrong);
    nextEntries[r][c] = '';
    nextChecked[r][c] = false;
    return {
      ...state,
      entries: nextEntries,
      checkedWrong: nextChecked,
      undoStack: pushUndo(state),
      redoStack: [],
    };
  }

  // Otherwise step back 1 cell in the active word (skipping revealed cells) and erase it
  if (posInWord > 0) {
    for (let i = posInWord - 1; i >= 0; i--) {
      const prev = wordCells[i];
      if (!state.revealed[prev.row][prev.col]) {
        const hadLetter = state.entries[prev.row][prev.col] !== '';
        const nextEntries = cloneStringGrid(state.entries);
        const nextChecked = cloneBoolGrid(state.checkedWrong);
        nextEntries[prev.row][prev.col] = '';
        nextChecked[prev.row][prev.col] = false;
        return {
          ...state,
          entries: nextEntries,
          checkedWrong: nextChecked,
          activeRow: prev.row,
          activeCol: prev.col,
          undoStack: hadLetter ? pushUndo(state) : state.undoStack,
          redoStack: hadLetter ? [] : state.redoStack,
        };
      }
    }
  }

  // At start of empty word -> jump to tail of previous clue
  const ordered = getOrderedClues(puzzle);
  if (ordered.length > 0) {
    const currentClue = getActiveClue(puzzle, r, c, direction);
    const idx = currentClue
      ? ordered.findIndex(
          (cl) => cl.direction === currentClue.direction && cl.number === currentClue.number,
        )
      : 0;
    const prevClue = ordered[(idx - 1 + ordered.length) % ordered.length];
    const prevCells = getWordCells(puzzle, prevClue.row, prevClue.col, prevClue.direction);
    if (prevCells.length > 0) {
      const tail = prevCells[prevCells.length - 1];
      return {
        ...state,
        activeRow: tail.row,
        activeCol: tail.col,
        direction: prevClue.direction,
      };
    }
  }

  return state;
}

export function moveMiniCrosswordArrow(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  dir: 'up' | 'down' | 'left' | 'right',
): MiniCrosswordState {
  const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const desiredAxis: CrosswordDirection = dr !== 0 ? 'down' : 'across';

  let r = state.activeRow + dr;
  let c = state.activeCol + dc;
  while (r >= 0 && r < puzzle.rows && c >= 0 && c < puzzle.cols) {
    if (!isBlackSquare(puzzle, r, c)) {
      const nextDir = hasClueInDirection(puzzle, r, c, desiredAxis)
        ? desiredAxis
        : state.direction;
      return { ...state, activeRow: r, activeCol: c, direction: nextDir };
    }
    r += dr;
    c += dc;
  }
  return state;
}

export function applyMiniCrosswordHint(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): { state: MiniCrosswordState; hintedCell: CellCoord | null } {
  const isUnresolved = (r: number, c: number) =>
    !isBlackSquare(puzzle, r, c) &&
    state.entries[r][c] !== getSolutionChar(puzzle, r, c);

  let target: CellCoord | null = null;
  if (isUnresolved(state.activeRow, state.activeCol)) {
    target = { row: state.activeRow, col: state.activeCol };
  } else {
    const wordCells = getWordCells(puzzle, state.activeRow, state.activeCol, state.direction);
    target = wordCells.find((cell) => isUnresolved(cell.row, cell.col)) ?? null;
  }
  if (!target) {
    outer: for (let r = 0; r < puzzle.rows; r++) {
      for (let c = 0; c < puzzle.cols; c++) {
        if (isUnresolved(r, c)) {
          target = { row: r, col: c };
          break outer;
        }
      }
    }
  }
  if (!target) return { state, hintedCell: null };

  const nextEntries = cloneStringGrid(state.entries);
  const nextRevealed = cloneBoolGrid(state.revealed);
  const nextChecked = cloneBoolGrid(state.checkedWrong);
  nextEntries[target.row][target.col] = getSolutionChar(puzzle, target.row, target.col);
  nextRevealed[target.row][target.col] = true;
  nextChecked[target.row][target.col] = false;

  return {
    state: {
      ...state,
      entries: nextEntries,
      revealed: nextRevealed,
      checkedWrong: nextChecked,
      activeRow: target.row,
      activeCol: target.col,
      hintsUsed: state.hintsUsed + 1,
      undoStack: pushUndo(state),
      redoStack: [],
    },
    hintedCell: target,
  };
}

export function checkMiniCrosswordEntries(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): { state: MiniCrosswordState; wrongCount: number; firstWrongCell: CellCoord | null } {
  const nextChecked = cloneBoolGrid(state.checkedWrong);
  let wrongCount = 0;
  let firstWrongCell: CellCoord | null = null;
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isBlackSquare(puzzle, r, c)) continue;
      const entry = state.entries[r][c];
      if (entry !== '' && entry !== getSolutionChar(puzzle, r, c)) {
        nextChecked[r][c] = true;
        wrongCount++;
        if (!firstWrongCell) {
          firstWrongCell = { row: r, col: c };
        }
      } else {
        nextChecked[r][c] = false;
      }
    }
  }

  let nextRow = state.activeRow;
  let nextCol = state.activeCol;
  let nextDir = state.direction;
  if (firstWrongCell) {
    nextRow = firstWrongCell.row;
    nextCol = firstWrongCell.col;
    const altDir: CrosswordDirection = state.direction === 'across' ? 'down' : 'across';
    if (
      !hasClueInDirection(puzzle, nextRow, nextCol, state.direction) &&
      hasClueInDirection(puzzle, nextRow, nextCol, altDir)
    ) {
      nextDir = altDir;
    }
  }

  return {
    state: {
      ...state,
      checkedWrong: nextChecked,
      activeRow: nextRow,
      activeCol: nextCol,
      direction: nextDir,
    },
    wrongCount,
    firstWrongCell,
  };
}

export function undoMiniCrossword(state: MiniCrosswordState): MiniCrosswordState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1];
  const currentSnap: MiniCrosswordSnapshot = {
    entries: cloneStringGrid(state.entries),
    checkedWrong: cloneBoolGrid(state.checkedWrong),
  };
  return {
    ...state,
    entries: cloneStringGrid(previous.entries),
    checkedWrong: cloneBoolGrid(previous.checkedWrong),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, currentSnap].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoMiniCrossword(state: MiniCrosswordState): MiniCrosswordState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  const currentSnap: MiniCrosswordSnapshot = {
    entries: cloneStringGrid(state.entries),
    checkedWrong: cloneBoolGrid(state.checkedWrong),
  };
  return {
    ...state,
    entries: cloneStringGrid(next.entries),
    checkedWrong: cloneBoolGrid(next.checkedWrong),
    undoStack: [...state.undoStack, currentSnap].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function resetMiniCrossword(puzzle: MiniCrosswordData): MiniCrosswordState {
  return createInitialMiniCrosswordState(puzzle);
}

export function isMiniCrosswordSolved(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): boolean {
  let whiteCount = 0;
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isBlackSquare(puzzle, r, c)) continue;
      whiteCount++;
      if (state.entries[r][c] !== getSolutionChar(puzzle, r, c)) {
        return false;
      }
    }
  }
  return whiteCount > 0;
}

export function isMiniCrosswordGridFull(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): boolean {
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isBlackSquare(puzzle, r, c)) continue;
      if (state.entries[r][c] === '') return false;
    }
  }
  return true;
}

export function computeMiniCrosswordProgress(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): { filled: number; total: number; percent: number } {
  let filled = 0;
  let total = 0;
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isBlackSquare(puzzle, r, c)) continue;
      total++;
      if (state.entries[r][c] !== '') filled++;
    }
  }
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  return { filled, total, percent };
}

export function isClueFilled(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
  clue: CrosswordClue,
): boolean {
  const cells = getWordCells(puzzle, clue.row, clue.col, clue.direction);
  return cells.length > 0 && cells.every((cell) => state.entries[cell.row][cell.col] !== '');
}

export function formatCrosswordContextStrip(
  state: MiniCrosswordState,
  puzzle: MiniCrosswordData,
): { label: string; text: string; counter: string } {
  const clue = getActiveClue(puzzle, state.activeRow, state.activeCol, state.direction);
  const { filled, total } = computeMiniCrosswordProgress(state, puzzle);
  if (!clue) {
    return {
      label: state.direction === 'across' ? 'ACROSS' : 'DOWN',
      text: puzzle.title,
      counter: `${filled}/${total}`,
    };
  }
  const dirCode = clue.direction === 'across' ? 'A' : 'D';
  return {
    label: `${clue.number}${dirCode}`,
    text: clue.clue,
    counter: `${filled}/${total}`,
  };
}
