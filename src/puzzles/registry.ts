import type React from 'react';
import type { PuzzleKind, PuzzlePageProps } from '../contracts';
import { ClockworkBridgesView } from './clockwork-bridges/ClockworkBridgesView';
import { ClockworkJumbleView } from './clockwork-jumble/ClockworkJumbleView';
import { CodewordView } from './codeword/CodewordView';
import { ColoringView } from './coloring/ColoringView';
import { ConnectionsView } from './connections/ConnectionsView';
import { CrossWordleView } from './cross-wordle/CrossWordleView';
import { CryptogramView } from './cryptogram/CryptogramView';
import { DotToDotView } from './dot-to-dot/DotToDotView';
import { GildedCalcudokuView } from './gilded-calcudoku/GildedCalcudokuView';
import { HangmanView } from './hangman/HangmanView';
import { HiddenPicturesView } from './hidden-pictures/HiddenPicturesView';
import { LanternGalleryView } from './lantern-gallery/LanternGalleryView';
import { LetterWheelView } from './letter-wheel/LetterWheelView';
import { MazeZipView } from './maze-zip/MazeZipView';
import { MiniCrosswordView } from './mini-crossword/MiniCrosswordView';
import { MurdleView } from './murdle/MurdleView';
import { NonogramView } from './nonogram/NonogramView';
import { QueensView } from './queens/QueensView';
import { RebusView } from './rebus/RebusView';
import { SpotDiffView } from './spot-the-difference/SpotDiffView';
import { SudokuView } from './sudoku/SudokuView';
import { WhatsWrongView } from './whats-wrong/WhatsWrongView';
import { WordLadderView } from './word-ladder/WordLadderView';
import { WordSearchView } from './word-search/WordSearchView';
import { WordleView } from './wordle/WordleView';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyPuzzlePageComponent = React.ComponentType<PuzzlePageProps<any, any>>;

/**
 * Canonical 26/26 COMPLETE Master Puzzle Registry for FOLDED BACK!
 * Every single PuzzleKind in src/contracts/puzzle.ts is live and registered.
 */
export const PUZZLE_REGISTRY: Record<PuzzleKind, AnyPuzzlePageComponent> = {
  'mini-crossword': MiniCrosswordView,
  'classic-crossword': MiniCrosswordView,
  'whats-wrong': WhatsWrongView,
  'dot-to-dot': DotToDotView,
  coloring: ColoringView,
  nonogram: NonogramView,
  wordle: WordleView,
  'word-search': WordSearchView,
  hangman: HangmanView,
  connections: ConnectionsView,
  rebus: RebusView,
  murdle: MurdleView,
  'spot-the-difference': SpotDiffView,
  sudoku: SudokuView,
  queens: QueensView,
  cryptogram: CryptogramView,
  'hidden-pictures': HiddenPicturesView,
  'word-ladder': WordLadderView,
  'maze-zip': MazeZipView,
  codeword: CodewordView,
  'letter-wheel': LetterWheelView,
  'clockwork-bridges': ClockworkBridgesView,
  'gilded-calcudoku': GildedCalcudokuView,
  'lantern-gallery': LanternGalleryView,
  'cross-wordle': CrossWordleView,
  'clockwork-jumble': ClockworkJumbleView,
};

export function getPuzzleComponent(kind: PuzzleKind): AnyPuzzlePageComponent | null {
  return PUZZLE_REGISTRY[kind] ?? null;
}
