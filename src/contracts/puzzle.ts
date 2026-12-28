/**
 * Canonical Puzzle & Book Shell Runtime Contracts for FOLDED BACK.
 * Resolves Red-Team GX-01, GX-02, GX-03, GX-04, GX-05, GX-08, GX-10.
 */

import type { FoleyCueId, FoleyPlayOptions } from './audio';

export type PuzzleKind =
  | 'mini-crossword'
  | 'classic-crossword'
  | 'wordle'
  | 'word-search'
  | 'hangman'
  | 'whats-wrong'
  | 'dot-to-dot'
  | 'coloring'
  | 'nonogram'
  | 'connections'
  | 'rebus'
  | 'murdle'
  | 'spot-the-difference'
  | 'hidden-pictures'
  | 'sudoku'
  | 'queens'
  | 'cryptogram'
  | 'codeword'
  | 'word-ladder'
  | 'maze-zip'
  | 'letter-wheel'
  | 'clockwork-bridges'
  | 'gilded-calcudoku'
  | 'lantern-gallery'
  | 'cross-wordle'
  | 'clockwork-jumble'
  | 'brass-filigree'
  | 'golden-thread'
  | 'brass-kakuro'
  | 'lantern-tents'
  | 'clockwork-skyscrapers'
  | 'starlight-battle'
  | 'clockwork-tectonic'
  | 'brass-hitori'
  | 'brass-nurikabe'
  | 'leap-spell'
  | 'ortho-twins'
  | 'bit-cascade'
  | 'brass-tension'
  | 'stride-sort'
  | 'self-count'
  | 'twin-press'
  | 'sum-twin';

export type ViewportMode = 'portrait-tight' | 'portrait' | 'landscape' | 'desktop';

/** GX-03 unified trigger policy */
export type KeyboardTriggerPolicy =
  | 'pointerup-rollover' // Narrow 10-col QWERTY letter keys
  | 'pointerdown' // Wide 2x5 logic pad keys & Backspace
  | 'pointerup-strict'; // Commit/destructive keys (ENTER, SUBMIT, RESET)

export type LetterKeyState = 'default' | 'correct' | 'present' | 'absent' | 'used';

export interface ShellKeyboardSpec {
  kind: 'none' | 'qwerty' | 'logic-pad' | 'pencil-tray';
  /** Optional key states (for Wordle/Hangman/Cryptogram) */
  keyStates?: Record<string, LetterKeyState>;
  /** Extra action key in QWERTY bottom row (e.g., 'ENTER' for Wordle or '⇄' for Crossword) */
  primaryActionLabel?: string;
  primaryActionId?: 'ENTER' | 'TOGGLE_DIR' | 'NEXT_CLUE' | 'PREV_CLUE' | 'CHECK';
  /** Logic pad mode (e.g., Nonogram fill/cross or Sudoku 1-9) */
  logicMode?: 'nonogram' | 'sudoku-6' | 'sudoku-9' | 'queens' | 'murdle';
  /** Optional exact maximum digit for PaperLogicPad (e.g., 5 for a 5×5 Calcudoku so no dead '6' renders) */
  maxDigit?: number;
  activeLogicTool?: 'fill' | 'mark' | 'pencil' | 'erase';
  /** Coloring palette for pencil-tray mode */
  palette?: ColoringSwatch[];
  activeColorIndex?: number;
  coloringMode?: 'by-number' | 'free';
  colorProgress?: Record<number, { filled: number; total: number }>;
}

export type KeyboardEventPayload =
  | { type: 'char'; value: string }
  | { type: 'backspace'; clearWord?: boolean }
  | { type: 'action'; id: 'ENTER' | 'TOGGLE_DIR' | 'NEXT_CLUE' | 'PREV_CLUE' | 'CHECK' }
  | { type: 'logic-digit'; value: number }
  | { type: 'logic-tool'; tool: 'fill' | 'mark' | 'pencil' | 'erase' }
  | { type: 'color-select'; colorIndex: number }
  | { type: 'coloring-mode'; mode: 'by-number' | 'free' }
  | { type: 'find-remaining' };

export type KeyboardListener = (event: KeyboardEventPayload) => void;

export interface KeyboardInputChannel {
  subscribe(listener: KeyboardListener): () => void;
  emit(event: KeyboardEventPayload): void;
}

export interface PuzzleCapabilities {
  canUndo: boolean;
  canRedo: boolean;
  canHint: boolean;
  isZoomed: boolean;
  hasAlternateMode?: boolean;
  alternateModeLabel?: string;
}

export interface PuzzleSolvedPayload {
  puzzleId: string;
  elapsedMs: number;
  hintsUsed: number;
  summaryLine: string;
  /** Optional solved sub-board ID for multi-board books & Trophy Cabinet credit */
  boardId?: string;
  /** Optional board difficulty bucket ('easy' | 'medium' | 'spicy') */
  difficulty?: string;
  /** Optional Par Gold Seal flag for Par-tracked books (Stride-Sort, Ortho-Twins) */
  parMet?: boolean;
  /** Optional spoiler-free share string for 1-tap CompletionRibbon Share Result */
  shareText?: string;
  /** Optional in-place follow-up (e.g., Dot-to-Dot -> Coloring on same page) */
  followUpAction?: {
    id: 'handoff-coloring';
    label: string;
  };
}

export type PuzzleCompletionSummary = PuzzleSolvedPayload;

export interface OriginalBookStubData {
  id: string;
  kind:
    | 'leap-spell'
    | 'ortho-twins'
    | 'bit-cascade'
    | 'brass-tension'
    | 'stride-sort'
    | 'self-count'
    | 'twin-press'
    | 'sum-twin';
  title: string;
  subtitle: string;
  packSize?: number;
}

export interface SavedPuzzleEnvelope<TState = unknown> {
  stateVersion: number;
  puzzleId: string;
  kind: PuzzleKind;
  solved: boolean;
  solvedAtIso?: string;
  bookmarked: boolean;
  elapsedMs: number;
  hintsUsed: number;
  progressPercent: number;
  data: TState;
}

export interface PuzzleEngineHandle {
  requestHint(): void;
  undo(): void;
  redo(): void;
  reset(): void;
  zoomReset(): void;
  triggerFollowUp?(actionId: string): void;
}

export interface PuzzlePageProps<TData = unknown, TState = unknown> {
  puzzle: TData;
  savedState: TState | null;
  solved: boolean;
  viewportMode: ViewportMode;
  keyboardChannel: KeyboardInputChannel;
  onStateChange(nextState: TState, progressPercent: number): void;
  onKeyboardSpecChange(spec: ShellKeyboardSpec): void;
  onCapabilitiesChange(caps: PuzzleCapabilities): void;
  onContextStripChange(content: { label: string; text: string; counter?: string } | null): void;
  onPlayFoley(cue: FoleyCueId, options?: FoleyPlayOptions): void;
  onSolved(payload: PuzzleSolvedPayload): void;
  registerHandle(handle: PuzzleEngineHandle | null): void;
}

// ---------------------------------------------------------------------------
// Volume & Puzzle Data Schemas (Validated by schemas/puzzle_pack.schema.json)
// ---------------------------------------------------------------------------

export interface VolumePageRef {
  pageNumber: number;
  puzzleId: string;
  kind: PuzzleKind;
  title: string;
  /** Short title guaranteed <= 20 chars for 360px folio bar (GX-12) */
  shortTitle: string;
  subtitle: string;
  estimatedMinutes: number;
  difficulty: 'easy' | 'medium' | 'spicy';
  /** Relative path to JSON data file (e.g. ./puzzles/vol1/p01-mini-crossword.json) */
  dataUrl: string;
}

export interface VolumeManifest {
  schemaVersion: number;
  volumeId: string;
  issueNumber: number;
  title: string;
  subtitle: string;
  editionLabel: string;
  coverArtUrl: string;
  pages: VolumePageRef[];
}

export interface CrosswordClue {
  number: number;
  direction: 'across' | 'down';
  row: number;
  col: number;
  answer: string;
  /** Strictly <= 72 chars so 2-line mobile strip never truncates (GX-15) */
  clue: string;
}

export interface MiniCrosswordData {
  id: string;
  kind: 'mini-crossword' | 'classic-crossword';
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  /** '#' denotes black square, 'A'-'Z' denotes solution letter */
  solutionGrid: string[];
  clues: CrosswordClue[];
}

export interface WhatsWrongTarget {
  id: string;
  /** Normalized 0..1 coordinates relative to illustration dimensions */
  x: number;
  y: number;
  /** Normalized radius (min effective 44px screen-space guaranteed at runtime) */
  radius: number;
  label: string;
  caption: string;
}

export interface WhatsWrongData {
  id: string;
  kind: 'whats-wrong';
  title: string;
  prompt: string;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  targets: WhatsWrongTarget[];
}

export interface ColoringSwatch {
  index: number;
  name: string;
  hex: string;
}

export interface ColoringRegion {
  /** Positive 24-bit integer ID encoded into regionMapUrl RGB pixels */
  id: number;
  /** Normalized 0..1 coordinates computed via distance_transform_edt argmax (GX-05) */
  labelX: number;
  labelY: number;
  /** Palette index for Color-by-Number mode (GX-05) */
  targetColorIndex: number;
  areaPx: number;
  maxInscribedRadiusPx: number;
}

export interface ColoringPlateData {
  id: string;
  kind: 'coloring';
  title: string;
  subtitle: string;
  width: number;
  height: number;
  /** Lossless RGB PNG where pixel (R<<16)|(G<<8)|B === region.id; 1-2px dilated under ink */
  regionMapUrl: string;
  /** Crisp RGBA ink linework composited with multiply blend */
  inkOverlayUrl: string;
  palette: ColoringSwatch[];
  regions: ColoringRegion[];
}

export interface CubicBezierSegment {
  /** Normalized 0..1 control points for segment from dot[i] to dot[i+1] (GX-08) */
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
}

export interface DotPoint {
  number: number;
  /** Normalized 0..1 coordinates */
  x: number;
  y: number;
  /** Pre-computed label offset angle in degrees to avoid overlapping strokes */
  labelAngleDeg: number;
  /** Cubic Bézier control points from this dot to the next dot (omitted on final dot unless closed) */
  curveToNext?: CubicBezierSegment;
}

export interface DotToDotData {
  id: string;
  kind: 'dot-to-dot';
  title: string;
  subtitle: string;
  revealTitle: string;
  width: number;
  height: number;
  /** Subtle background paper guide or faint pre-printed scenery */
  underlayUrl?: string;
  /** Interior ink detail revealed upon finishing the final dot */
  completedInkUrl: string;
  closedLoop: boolean;
  dots: DotPoint[];
  /** Seamless in-place Coloring / Color-by-Number handoff plate (GX-08 & GX-17) */
  coloringPlate: ColoringPlateData;
}

export interface NonogramData {
  id: string;
  kind: 'nonogram';
  title: string;
  revealTitle: string;
  rows: number;
  cols: number;
  rowClues: number[][];
  colClues: number[][];
  /** 1 = filled, 0 = empty; verified unique solutionCount === 1 by Python solver */
  solution: number[][];
  /** Optional color palette reveal once solved (hex per filled cell or single ink hex) */
  revealPalette?: string[];
  revealColorGrid?: number[][];
  flavorNote: string;
}

export interface WordleEntry {
  word: string;
  /** 1-line witty editorial reveal shown post-solve (<= 95 chars) */
  definition: string;
}

export interface WordleData {
  id: string;
  kind: 'wordle';
  title: string;
  subtitle: string;
  maxGuesses: number;
  wordLength: number;
  /** Curated puzzle words (index 0 is primary page word; additional allow "New Word" replay) */
  entries: WordleEntry[];
  /** Validated uppercase 5-letter English guess dictionary (always includes all entries) */
  allowedGuesses: string[];
}

export interface WordSearchWord {
  word: string;
  /** Optional inline handcrafted adult clue (used in Adult Clues mode on Vol. 4–10 & bonus boards) */
  clue?: string;
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  /** Vintage colored-pencil highlight hex */
  highlightHex: string;
}

export interface WordSearchData {
  id: string;
  kind: 'word-search';
  title: string;
  theme: string;
  editorialIntro: string;
  revealToast: string;
  rows: number;
  cols: number;
  /** Uppercase letter matrix [row][col] */
  grid: string[];
  words: WordSearchWord[];
}

export interface HangmanEntry {
  id: string;
  phrase: string;
  category: string;
  hint: string;
  flavorNote: string;
}

export interface HangmanData {
  id: string;
  kind: 'hangman';
  title: string;
  subtitle: string;
  maxWrongGuesses: number;
  /** 7 sequential editorial art plates for wrongGuesses 0..6 (./assets/art/...) */
  stageImageUrls: string[];
  entries: HangmanEntry[];
}

export interface ConnectionsGroup {
  id: string;
  difficulty: 1 | 2 | 3 | 4;
  category: string;
  explanation: string;
  /** Distinct WCAG-AA print band hex */
  bandHex: string;
  /** Text hex guaranteeing >= 4.5:1 contrast on bandHex */
  textHex: string;
  words: [string, string, string, string];
}

export interface ConnectionsData {
  id: string;
  kind: 'connections';
  title: string;
  subtitle: string;
  maxMistakes: number;
  groups: [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup];
  /** Deterministic initial shuffled order of the 16 words */
  initialOrder: string[];
}

export interface RebusItem {
  id: string;
  /** Structured layout cue rendered typographically on print paper (zero AI text raster) */
  layoutType:
    | 'stack'
    | 'split'
    | 'inside'
    | 'crossed'
    | 'color-word'
    | 'repeat'
    | 'upside-down'
    | 'circular-ring'
    | 'intersected-cross';
  primaryText: string;
  secondaryText?: string;
  accentHex?: string;
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

export interface RebusData {
  id: string;
  kind: 'rebus';
  title: string;
  subtitle: string;
  items: RebusItem[];
}

export interface MurdleEntity {
  id: string;
  name: string;
  shortLabel: string;
  blurb: string;
}

export interface MurdleData {
  id: string;
  kind: 'murdle';
  title: string;
  caseNumber: string;
  intro: string;
  suspects: MurdleEntity[];
  items: MurdleEntity[];
  locations: MurdleEntity[];
  /** Concise mobile-friendly clue cards (<= 95 chars each) */
  clues: string[];
  /** Verified unique solution mapping each suspect id -> { itemId, locationId } */
  solution: Record<string, { itemId: string; locationId: string }>;
  culpritSuspectId: string;
  epilogue: string;
}

export interface SpotDiffTarget {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  caption: string;
}

export interface SpotDiffData {
  id: string;
  kind: 'spot-the-difference';
  title: string;
  prompt: string;
  imageAUrl: string;
  imageBUrl: string;
  imageWidth: number;
  imageHeight: number;
  targets: SpotDiffTarget[];
}

export interface SudokuData {
  id: string;
  kind: 'sudoku';
  title: string;
  subtitle: string;
  size: 6 | 9;
  boxRows: number;
  boxCols: number;
  /** 0 = blank, 1..size = given clue */
  givens: number[][];
  /** Verified unique solutionCount === 1 */
  solution: number[][];
  flavorNote: string;
}

export interface QueensData {
  id: string;
  kind: 'queens';
  title: string;
  subtitle: string;
  size: number;
  /** Region ID 0..(size-1) for every cell */
  regions: number[][];
  /** Distinct pastel gouache hex per region (guaranteed >=7:1 contrast under #1C1B19 crown) */
  regionHexes: string[];
  /** Verified unique solution: column index of queen in each row */
  solutionCols: number[];
  flavorNote: string;
}

export interface CryptogramData {
  id: string;
  kind: 'cryptogram';
  title: string;
  subtitle: string;
  entries: Array<{
    id: string;
    author: string;
    plaintext: string;
    /** Exact bijective 0-fixed-point cipher text */
    ciphertext: string;
    /** 1-2 starter letter mappings revealed at start */
    starterLetters: string[];
    hint: string;
  }>;
}

export interface HiddenPictureObject {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  /** Optional silhouette icon URL or crisp hint */
  clue: string;
}

export interface HiddenPicturesData {
  id: string;
  kind: 'hidden-pictures';
  title: string;
  prompt: string;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  objects: HiddenPictureObject[];
}

export interface WordLadderRung {
  word: string;
  clue: string;
}

export interface WordLadderData {
  id: string;
  kind: 'word-ladder';
  title: string;
  subtitle: string;
  startWord: string;
  endWord: string;
  /** Intermediate + end rungs verified 1-letter-change per step */
  rungs: WordLadderRung[];
  allowedWords: string[];
}

export interface MazeZipData {
  id: string;
  kind: 'maze-zip';
  title: string;
  subtitle: string;
  mode: 'zip' | 'maze';
  rows: number;
  cols: number;
  /** Ordered numbered waypoints (1..N) at [row, col] */
  waypoints: Array<{ number: number; row: number; col: number }>;
  /** Optional wall bitmasks for maze mode (1=N, 2=E, 4=S, 8=W) */
  walls?: number[][];
  /** Verified unique solution path as [row, col][] */
  solutionPath: Array<[number, number]>;
  flavorNote: string;
}

export interface CodewordData {
  id: string;
  kind: 'codeword';
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  /** '#' for black square, 'A'-'Z' for solution letter */
  solutionGrid: string[];
  /** Bijective mapping 'A'..'Z' -> integer 1..26 */
  letterToCode: Record<string, number>;
  /** 2-3 starter letters revealed across the whole grid at start */
  starterLetters: string[];
  flavorNote: string;
  /** Optional multi-board replay pack for Codeword */
  boards?: Array<Omit<CodewordData, 'boards'>>;
}

export interface LetterWheelRankDef {
  id: string;
  label: string;
  /** Fraction of max hive score required (0..1) */
  thresholdRatio: number;
}

export interface LetterWheelHive {
  id: string;
  order?: number;
  title: string;
  center: string;
  outer: string[];
  featuredPangrams: string[];
  flavorNote?: string;
  /** Validated word list; optional in raw manifest JSON when hydrated from engine word bank */
  validWords?: string[];
}

export interface LetterWheelData {
  id: string;
  kind: 'letter-wheel';
  title: string;
  subtitle?: string;
  ranks?: Array<{ id: string; label: string; thresholdRatio?: number }>;
  pangramToast?: string;
  hives: LetterWheelHive[];
}

export interface ClockworkIsland {
  id: number;
  r: number;
  c: number;
  /** Required brass strut count (1..8) */
  target: number;
}

export interface ClockworkSolutionBridge {
  from: number;
  to: number;
  count: 1 | 2;
}

export interface ClockworkBridgesData {
  id: string;
  kind: 'clockwork-bridges';
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  islands: ClockworkIsland[];
  solutionBridges: ClockworkSolutionBridge[];
  revealToast?: string;
  /** Optional multi-board seed pack (e.g. all 8 Brass Arcade boards) */
  boards?: Array<Omit<ClockworkBridgesData, 'boards'>>;
}

export interface CalcudokuCage {
  id: string;
  op: string;
  target: number;
  cells: [number, number][];
}

export interface GildedCalcudokuData {
  id: string;
  kind: 'gilded-calcudoku';
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  /** 5 (5x5) or 6 (6x6) */
  size: number;
  cages: CalcudokuCage[];
  solution: number[][];
  revealToast?: string;
  /** Optional multi-board seed pack (e.g. all 8 Brass Arcade boards) */
  boards?: Array<Omit<GildedCalcudokuData, 'boards'>>;
}

export interface LanternGalleryData {
  id: string;
  kind: 'lantern-gallery';
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  /** '.' = open floor, '#' = unnumbered stone pillar, '0'..'4' = numbered pillar */
  grid: string[];
  /** Canonical unique solution coordinates: [row, col] */
  solutionLanterns: [number, number][];
  revealToast?: string;
  /** Optional multi-board seed pack (e.g. all 8 Brass Arcade boards) */
  boards?: Array<Omit<LanternGalleryData, 'boards'>>;
}

export interface CrossWordleClueEntry {
  row?: number;
  col?: number;
  word: string;
  clue: string;
}

export interface CrossWordleData {
  id: string;
  kind: 'cross-wordle';
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  screwCells: [number, number][];
  lockedAnchorCells?: [number, number][];
  parSwaps: number;
  minSwaps: number;
  startGrid: string[];
  initialFeedback?: string[];
  solutionGrid: string[];
  words: {
    across: CrossWordleClueEntry[];
    down: CrossWordleClueEntry[];
  };
  revealToast?: string;
  /** Optional multi-board seed pack (e.g. all 8 Brass Arcade boards) */
  boards?: Array<Omit<CrossWordleData, 'boards'>>;
}

export interface JumbleWordItem {
  word: string;
  scrambled: string;
  circledIndices: number[];
}

export interface ClockworkJumbleData {
  id: string;
  kind: 'clockwork-jumble';
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: JumbleWordItem[];
  circledLetterBank: string;
  revealToast?: string;
  /** Optional multi-board seed pack (e.g. all 8 Brass Arcade boards) */
  boards?: Array<Omit<ClockworkJumbleData, 'boards'>>;
}

/** Subpath-safe URL resolver (fixes GX-01 root-relative /assets bug for GitHub Pages) */
export function resolveAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath) || relativePath.startsWith('data:')) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\.?\//, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}
