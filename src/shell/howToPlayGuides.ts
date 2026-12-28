/**
 * Visual How-to-Play Field Guide Loader covering all 20 PuzzleKinds.
 * Consumes content/shared/how-to-play-copy.json as single source of truth,
 * resolving typeAliases cleanly to official steps, proTips, and menu subtitles.
 */

import rawHowToPlay from '../../content/shared/how-to-play-copy.json';
import type { PuzzleKind } from '../contracts/puzzle';
import type { ShellPuzzleKind, Sprint3PuzzleKind } from './genreTheme';

interface RawGuideEntry {
  type: string;
  aliases: string[];
  displayName: string;
  steps: [string, string, string];
  proTip: string;
}

interface RawMenuSubtitleEntry {
  pageId: string;
  pageNumber: number;
  type: string;
  shortTitle: string;
  menuSubtitle: string;
  isMetaVault?: boolean;
}

interface RawHowToPlayFile {
  typeAliases: Record<string, string>;
  puzzleGuides: RawGuideEntry[];
  issue1MenuSubtitles: RawMenuSubtitleEntry[];
}

export interface HowToPlayGuide {
  kind: ShellPuzzleKind;
  title: string;
  steps: [string, string, string];
  proTip: string;
  touchTip: string;
  desktopTip: string;
}

const DATA = rawHowToPlay as unknown as RawHowToPlayFile;

const CONTROLS_BY_KIND: Record<PuzzleKind, { touchTip: string; desktopTip: string }> = {
  'mini-crossword': {
    touchTip: 'Tap cells directly or tap ⇄ on the paper keyboard to switch direction.',
    desktopTip: 'Type A–Z directly, Space flips direction, Tab jumps to the next clue.',
  },
  'classic-crossword': {
    touchTip: 'Tap squares to focus; tap ⇄ to swap Across and Down anytime.',
    desktopTip: 'Type A–Z, press Space to pivot direction, Tab for next clue.',
  },
  'whats-wrong': {
    touchTip: 'Pinch to zoom, hold gently for the loupe, tap absurdities cleanly.',
    desktopTip: 'Scroll wheel zooms in, drag pans the plate, click absurdities to circle.',
  },
  'dot-to-dot': {
    touchTip: 'Tap dots in order or glide your finger along the numbered trail.',
    desktopTip: 'Click numbered pins sequentially; scroll to zoom, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  coloring: {
    touchTip: 'Pinch to zoom into small glass facets, then tap or brush to shade with color.',
    desktopTip: 'Paint with studio brushes or tap panels, scroll to zoom, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  nonogram: {
    touchTip: 'Drag across rows or columns with ■ Fill or × Mark selected.',
    desktopTip: 'Click or drag cells; press F for Fill, X for Mark ×, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  wordle: {
    touchTip: 'Tap letters on the paper keyboard, then tap ENTER to stamp.',
    desktopTip: 'Type A–Z on your keyboard, Enter submits, Backspace erases.',
  },
  'word-search': {
    touchTip: 'Touch and glide straight across letters in any of 8 directions.',
    desktopTip: 'Click and drag straight across letters from start to finish.',
  },
  hangman: {
    touchTip: 'Tap letters on the bottom keyboard; used letters dim automatically.',
    desktopTip: 'Type A–Z directly to test letters at full speed.',
  },
  connections: {
    touchTip: 'Tap four tiles to group them; use Shuffle to spot fresh connections.',
    desktopTip: 'Click four tiles to group them, then click Submit.',
  },
  rebus: {
    touchTip: 'Type letters on the bottom keyboard and tap ENTER to verify.',
    desktopTip: 'Type letters directly and hit Enter to verify your answer.',
  },
  murdle: {
    touchTip: 'Tap grid boxes to cycle blank → × → ✓ effortlessly.',
    desktopTip: 'Click boxes to mark × or ✓; Ctrl+Z/Ctrl+Y undoes or redoes marks.',
  },
  'spot-the-difference': {
    touchTip: 'Pinch-zoom and pan both scenes together; tap differences on either.',
    desktopTip: 'Scroll to zoom synchronized twin plates and click differences.',
  },
  'hidden-pictures': {
    touchTip: 'Pinch-zoom into fine artwork and tap camouflaged objects.',
    desktopTip: 'Scroll to zoom, drag to explore, and click each hidden item.',
  },
  sudoku: {
    touchTip: 'Tap a square, then tap digits 1–9 or Pencil Notes below.',
    desktopTip: 'Click a cell and press 1–9; Backspace erases, Ctrl+Z/Ctrl+Y for Undo/Redo.',
  },
  queens: {
    touchTip: 'Tap cells to cycle blank → × → ♛; drag to mark multiple × quickly.',
    desktopTip: 'Click cells to place × or ♛; Ctrl+Z/Ctrl+Y steps backward or forward.',
  },
  cryptogram: {
    touchTip: 'Tap any cipher tile, then tap its decoded letter on the keyboard.',
    desktopTip: 'Click a cipher letter and type A–Z; Backspace clears the mapping.',
  },
  codeword: {
    touchTip: 'Tap a numbered square and assign its letter on the bottom keyboard.',
    desktopTip: 'Click a numbered square and press A–Z to decode all matches.',
  },
  'word-ladder': {
    touchTip: 'Tap a rung and type its five-letter word below.',
    desktopTip: 'Click any rung, type letters A–Z, and press Enter.',
  },
  'maze-zip': {
    touchTip: 'Press Start and glide through cells; drag backward to unwind.',
    desktopTip: 'Click and drag from Start through waypoints; Ctrl+Z undoes.',
  },
};

function findRawGuideOrNull(kind: string): RawGuideEntry | null {
  const canonicalType = DATA.typeAliases[kind] ?? kind;
  return (
    DATA.puzzleGuides.find((g) => g.type === canonicalType || g.type === kind) ??
    DATA.puzzleGuides.find((g) => g.aliases.includes(kind)) ??
    null
  );
}

function resolveRawGuide(kind: PuzzleKind): RawGuideEntry {
  return findRawGuideOrNull(kind) ?? DATA.puzzleGuides[0]!;
}

const ALL_KINDS: PuzzleKind[] = [
  'mini-crossword',
  'classic-crossword',
  'wordle',
  'word-search',
  'hangman',
  'whats-wrong',
  'dot-to-dot',
  'coloring',
  'nonogram',
  'connections',
  'rebus',
  'murdle',
  'spot-the-difference',
  'hidden-pictures',
  'sudoku',
  'queens',
  'cryptogram',
  'codeword',
  'word-ladder',
  'maze-zip',
];

export const HOW_TO_PLAY_GUIDES: Record<PuzzleKind, HowToPlayGuide> = ALL_KINDS.reduce(
  (acc, kind) => {
    const raw = resolveRawGuide(kind);
    const controls = CONTROLS_BY_KIND[kind];
    acc[kind] = {
      kind,
      title: raw.displayName,
      steps: raw.steps,
      proTip: raw.proTip,
      touchTip: controls.touchTip,
      desktopTip: controls.desktopTip,
    };
    return acc;
  },
  {} as Record<PuzzleKind, HowToPlayGuide>,
);

const SPRINT3_FALLBACK_GUIDES: Record<
  Sprint3PuzzleKind,
  Omit<HowToPlayGuide, 'kind'>
> = {
  'clockwork-bridges': {
    title: 'Clockwork Bridges',
    steps: [
      'Link numbered brass islands straight across or down with one or two bridges.',
      'Each island number shows the exact total of bridges attached to it.',
      'Bridges never cross, and every island must join into one single network.',
    ],
    proTip: 'Corner 4s and edge 6s lock double bridges immediately.',
    touchTip: 'Drag between two islands (or tap a bridge lane) to cycle 1 → 2 → clear.',
    desktopTip: 'Click or drag between brass islands; Ctrl+Z/Ctrl+Y undoes or redoes spans.',
  },
  'gilded-calcudoku': {
    title: 'Gilded Calcudoku',
    steps: [
      'Place each digit once per row and column—just like a mini Sudoku.',
      'Each bold brass cage shows a target number and math operation (+, −, ×, ÷).',
      'Digits inside a cage must combine using that operation to hit the target.',
    ],
    proTip: 'Fill single-cell freebie cages first, then crack multiplication cages.',
    touchTip: 'Tap a square, then enter digits or toggle Pencil Notes on the pad.',
    desktopTip: 'Click a cell and press 1–9; Backspace erases, Ctrl+Z/Ctrl+Y undoes.',
  },
  'lantern-gallery': {
    title: 'Lantern Gallery',
    steps: [
      'Place brass lanterns in open corridors to light every floor tile.',
      'Lanterns shine horizontally and vertically until blocked—never let two glare directly.',
      'Numbered wall blocks tell how many lanterns must sit orthogonally beside them.',
    ],
    proTip: 'Mark × around 0 walls first, then satisfy 4 and corner 2 walls.',
    touchTip: 'Tap a floor tile to cycle blank → lantern → × mark.',
    desktopTip: 'Click tiles to place lanterns or × marks; Ctrl+Z/Ctrl+Y steps history.',
  },
  'cross-wordle': {
    title: 'Cross-Wordle',
    steps: [
      'Crack intersecting five-letter words sharing crossed junction letters.',
      'Read stamp colors on each row and column: ✓ exact, ◆ moved, × absent.',
      'Use confirmed junction letters to solve crossing words twice as fast.',
    ],
    proTip: 'Lock the shared intersection letter early to eliminate half your guesses.',
    touchTip: 'Tap a row or column to focus, type on the keyboard, and tap ENTER.',
    desktopTip: 'Click a crossing line, type A–Z directly, and press Enter to stamp.',
  },
  'letter-wheel': {
    title: 'Letter Wheel',
    steps: [
      'Tap wheel letters to spell everyday words of four or more letters.',
      'Every valid word must include the central brass letter at least once.',
      'Letters may repeat—hit Shuffle to spark fresh combos and chase the pangram.',
    ],
    proTip: 'Hunt the pangram using all seven letters—it scores a huge bonus.',
    touchTip: 'Tap brass wheel petals to spell, Shuffle to spin, and Enter to bank.',
    desktopTip: 'Type wheel letters directly on your keyboard, Space shuffles, Enter banks.',
  },
  'clockwork-jumble': {
    title: 'Clockwork Jumble',
    steps: [
      'Unscramble each row of jumbled brass letter tiles into an everyday word.',
      'Every solved word drops its circled brass-gear letters into the bonus tray.',
      'Arrange those bonus letters to crack the illustrated workshop punchline.',
    ],
    proTip: 'Tap Shuffle on a stubborn word—fresh letter orders make answers pop.',
    touchTip: 'Tap scrambled tiles (or type below) to place letters; tap a slot to lift.',
    desktopTip: 'Type A–Z directly to fill the active row; Space shuffles, Backspace lifts.',
  },
};

export const SPRINT3_HOW_TO_PLAY_GUIDES: Record<Sprint3PuzzleKind, HowToPlayGuide> = (
  Object.keys(SPRINT3_FALLBACK_GUIDES) as Sprint3PuzzleKind[]
).reduce(
  (acc, kind) => {
    const raw = findRawGuideOrNull(kind);
    const fb = SPRINT3_FALLBACK_GUIDES[kind];
    acc[kind] = {
      kind,
      title: raw?.displayName ?? fb.title,
      steps: raw?.steps ?? fb.steps,
      proTip: raw?.proTip ?? fb.proTip,
      touchTip: fb.touchTip,
      desktopTip: fb.desktopTip,
    };
    return acc;
  },
  {} as Record<Sprint3PuzzleKind, HowToPlayGuide>,
);

export function getHowToPlayGuide(kind: ShellPuzzleKind | string): HowToPlayGuide {
  if (kind in HOW_TO_PLAY_GUIDES) {
    return HOW_TO_PLAY_GUIDES[kind as PuzzleKind];
  }
  if (kind in SPRINT3_HOW_TO_PLAY_GUIDES) {
    return SPRINT3_HOW_TO_PLAY_GUIDES[kind as Sprint3PuzzleKind];
  }
  return HOW_TO_PLAY_GUIDES['mini-crossword'];
}

/** Look up concise <=38-char Exhibition Menu subtitle for an Issue 1 page */
export function findMenuSubtitle(pageId: string, pageNumber?: number): string | null {
  const exact = DATA.issue1MenuSubtitles.find((m) => m.pageId === pageId);
  if (exact) return exact.menuSubtitle;
  if (typeof pageNumber === 'number') {
    const byNum = DATA.issue1MenuSubtitles.find(
      (m) => !m.isMetaVault && m.pageNumber === pageNumber,
    );
    if (byNum) return byNum.menuSubtitle;
  }
  return null;
}
